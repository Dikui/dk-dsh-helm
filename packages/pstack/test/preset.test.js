import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import * as policy from '../index.js'

const packageRoot = new URL('../', import.meta.url)
const read = path => readFile(new URL(path, packageRoot), 'utf8')

test('installable bundle exports local artwork, locale and patch and ships private skill resources', async () => {
  const pkg = JSON.parse(await read('package.json'))
  assert.equal(pkg.name, '@local/dk-dsh-pstack')
  assert.equal(pkg.engines.dsh, '0.2.2-rc.5')
  assert.deepEqual(pkg.dependencies ?? {}, {})
  assert.deepEqual(pkg.dsh, { bundle: { patch: './cordis.patch.yml' } })
  for (const path of ['skills', 'README.md', 'LICENSE.upstream', 'UPSTREAM.md', 'locale', 'icon.svg', 'cordis.patch.yml', 'index.js']) {
    assert.ok(pkg.files.map(value => value.replace(/\/$/, '')).includes(path), `missing package resource ${path}`)
  }
  assert.equal(pkg.exports['./icon'], pkg.icon)
  assert.match(await read(pkg.icon), /viewBox="0 0 36 36"/)
  for (const lang of ['en', 'zh']) {
    const { meta } = JSON.parse(await read(pkg.exports['./locale/*.json'].replace('*', lang)))
    assert.ok(meta.title && meta.description.includes('Pstack mode'))
  }
})

const runtime = process.env.DSH_TEST_RUNTIME
const installed = { skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed DSH resolver manifest' }

test('DSH composes one mode, with a local skill root and native user and delegation tools', installed, () => {
  const require = createRequire(runtime)
  const { loadOverlayPatches, composeEntries } = require('@deepseek-ai/dsh-app-boot')
  const { entryListProblem } = require('@deepseek-ai/dsh-agent-preset-registry')
  const { interpolate } = require('@deepseek-ai/cordis-plugin-loader')
  const file = fileURLToPath(new URL('cordis.patch.yml', packageRoot))
  const patches = loadOverlayPatches('dsh', file)
  const standard = { id: 'preset-standard', name: '@deepseek-ai/dsh-agent-preset', config: { id: 'standard', plugins: [] } }
  const [unchanged, row, ...other] = composeEntries([[{ insert: [standard] }], patches], assert.fail)
  assert.deepEqual(unchanged, standard)
  assert.deepEqual(other, [], 'no global prompt, tool or skill registrations')
  assert.equal(row.name, standard.name)
  assert.equal(row.config.id, 'pstack')
  assert.equal(row.config.name, 'Pstack mode')
  assert.equal(entryListProblem(row.config.plugins), undefined)
  const plugins = interpolate({ baseUrl: new URL('index.js', packageRoot) }, row.config.plugins)
  function checkImports(rows) {
    for (const plugin of rows) {
      if (plugin.group) checkImports(plugin.config)
      else (plugin.name === '@local/dk-dsh-pstack' ? createRequire(import.meta.url) : require).resolve(plugin.name)
    }
  }
  checkImports(plugins)
  assert.ok(plugins.some(p => p.name === '@local/dk-dsh-pstack'))
  const native = name => plugins.filter(p => p.name === `@deepseek-ai/dsh-${name}`)
  const providers = native('skill-filesystem')
  assert.equal(providers.length, 2)
  assert.ok(providers.some(p => p.config?.includeDefaultRoots !== false && !p.config?.bundledSkillDir))
  const bundled = providers.find(p => p.config?.bundledSkillDir)?.config
  assert.equal(bundled.bundledSkillDir, fileURLToPath(new URL('skills', packageRoot)))
  assert.equal(bundled.includeDefaultRoots, false)
  assert.ok(bundled.providerName && bundled.providerName !== 'filesystem')
  for (const name of ['tool-fs', 'tool-fs-search', 'tool-skill', 'tool-ask-user', 'tool-todo', 'tool-subagent-control', 'tool-web', 'tool-present']) {
    assert.equal(native(name).length, 1, `missing native ${name}`)
  }
  assert.equal(native(process.platform === 'win32' ? 'tool-pwsh' : 'tool-bash')[0].disabled, false)
  const delegates = native('tool-subagent').map(p => p.config)
  assert.deepEqual(delegates, [
    { provider: 'spawn', toolName: 'subagent', modelSelection: true, modelDiscovery: true },
    { provider: 'fork', toolName: 'subagent_fork' },
  ])
})

test('native scopes isolate Pstack prompts and preserve local project and user skills', installed, async t => {
  const require = createRequire(runtime)
  const { Context } = require('@deepseek-ai/cordis')
  const { createScope, bindScopeParent } = require('@deepseek-ai/dsh-scope')
  const tmp = await mkdtemp(join(tmpdir(), 'pstack-skills-'))
  t.after(() => rm(tmp, { force: true, recursive: true }))
  const cwd = join(tmp, 'project'), dshHome = join(tmp, 'home')
  for (const [root, name] of [[join(cwd, '.dsh'), 'project-example'], [dshHome, 'user-example']]) {
    const dir = join(root, 'skills', name)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'SKILL.md'), `---\nname: ${name}\ndescription: Local test fixture\n---\n${name} body\n`)
  }
  const ctx = new Context()
  try {
    await ctx.plugin(require('@deepseek-ai/dsh-system-prompt').default)
    await ctx.plugin(require('@deepseek-ai/dsh-skill').default)
    const key = {}, preset = createScope(ctx, key)
    await preset.ctx.plugin(policy)
    // Same native default-roots provider as the preset, with isolated fixtures instead of real homes.
    await preset.ctx.plugin(require('@deepseek-ai/dsh-skill-filesystem'), {
      dshHome, agentsHome: join(tmp, 'agents'), bundledSkillDir: join(tmp, 'bundled'), watch: false,
    })
    for (const [mode, header, expected] of [
      ['pstack', {}, /skill\("pstack-mode"\)/], ['pstack', { origin: 'subagent' }, /delegated assignment/], ['standard', {}, undefined],
    ]) {
      const agent = { session: { header }, options: {} }
      if (mode === 'pstack') bindScopeParent(agent, key)
      const { sections } = await ctx.systemPrompt.assemble({ agent, scope: agent })
      const section = sections.find(p => p.name === 'pstack-mode')
      if (expected) assert.match(section?.text ?? '', expected)
      else assert.equal(section, undefined)
      const skills = await ctx.skills.list({ cwd, scope: agent })
      assert.deepEqual(skills.map(s => s.name).sort(), expected ? ['project-example', 'user-example'] : [])
    }
  } finally {
    await ctx.fiber.dispose()
  }
})

function promptFor(agent) {
  let section
  policy.apply({ systemPrompt: { section(value) { section = value } } })
  assert.notEqual(section.complete, true, 'preserve native DSH instructions')
  return section.text({ agent, scope: agent })
}

test('the selected root routes natural-language work on demand; a human fork is still a root', () => {
  const root = promptFor({ session: { header: {} }, options: {} })
  assert.match(root, /skill\("pstack-mode"\)/)
  assert.match(root, /simple/i)
  assert.match(root, /slash/i)
  assert.equal(promptFor({ session: { header: { parentSession: 'human-fork' } }, options: {} }), root)
})

test('spawned, forked and resumed delegates see only their assignment, never root call guidance', () => {
  for (const [header, options] of [
    [{ origin: 'subagent' }, {}],
    [{ parentSession: 'lead', delegationDepth: 1 }, {}],
    [{}, { subagentDepth: 1 }],
  ]) {
    const child = promptFor({ session: { header }, options })
    assert.match(child, /delegated assignment/)
    assert.doesNotMatch(child, /skill\("pstack-mode"\)/)
  }
  assert.equal(promptFor(undefined), '', 'agent-less assembly is not a root session')
})
