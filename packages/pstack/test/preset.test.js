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

function composePreset(require) {
  const { loadOverlayPatches, composeEntries } = require('@deepseek-ai/dsh-app-boot')
  const { interpolate } = require('@deepseek-ai/cordis-plugin-loader')
  const file = fileURLToPath(new URL('cordis.patch.yml', packageRoot))
  const patches = loadOverlayPatches('dsh', file)
  const standard = { id: 'preset-standard', name: '@deepseek-ai/dsh-agent-preset', config: { id: 'standard', plugins: [] } }
  const [unchanged, row, ...other] = composeEntries([[{ insert: [standard] }], patches], assert.fail)
  assert.deepEqual(unchanged, standard)
  assert.deepEqual(other, [], 'no global prompt, tool or skill registrations')
  assert.equal(row.name, standard.name)
  return { row, plugins: interpolate({ baseUrl: new URL('index.js', packageRoot) }, row.config.plugins) }
}

test('DSH composes one mode, with a local skill root and native user and delegation tools', installed, () => {
  const require = createRequire(runtime)
  const { entryListProblem } = require('@deepseek-ai/dsh-agent-preset-registry')
  const { row, plugins } = composePreset(require)
  assert.equal(row.config.id, 'pstack')
  assert.equal(row.config.name, 'Pstack mode')
  assert.equal(entryListProblem(row.config.plugins), undefined)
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
  assert.equal(providers.length, 1)
  assert.equal(providers[0].config, undefined, 'keep native project and user skill roots unchanged')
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
  ctx.baseUrl = runtime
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
      assert.deepEqual(skills.map(s => s.name).sort(), expected ? ['project-example', 'pstack-mode', 'user-example'] : [])
    }
  } finally {
    await ctx.fiber.dispose()
  }
})

for (const modelInvocable of [true, false]) {
  test(`native skill resolves the packaged entry only in Pstack (project modelInvocable=${modelInvocable})`, installed, async t => {
    const require = createRequire(runtime)
    const { Context } = require('@deepseek-ai/cordis')
    const { createScope } = require('@deepseek-ai/dsh-scope')
    const cwd = await mkdtemp(join(tmpdir(), 'pstack-collision-'))
    t.after(() => rm(cwd, { recursive: true, force: true }))
    for (const name of ['pstack-mode', 'unrelated']) {
      const dir = join(cwd, '.dsh', 'skills', name)
      await mkdir(dir, { recursive: true })
      await writeFile(join(dir, 'SKILL.md'), `---\nname: ${name}\ndescription: Project fixture\ndisable-model-invocation: ${name === 'pstack-mode' && !modelInvocable}\n---\nproject ${name}\n`)
    }
    const ctx = new Context()
    t.after(() => ctx.fiber.dispose())
    ctx.baseUrl = runtime
    // No model or live session: the native tool needs only its caller's cwd for this lookup.
    ctx.provide('agents', {})
    ctx.provide('workingDirectory', { ensure: () => cwd })
    await ctx.plugin(require('@deepseek-ai/dsh-system-prompt').default)
    await ctx.plugin(require('@deepseek-ai/dsh-skill').default)
    await ctx.plugin(require('@deepseek-ai/dsh-tools').default)
    await ctx.plugin(require('@deepseek-ai/dsh-tool-skill'))
    const filesystem = require('@deepseek-ai/dsh-skill-filesystem')
    const defaults = { dshHome: join(cwd, 'home'), agentsHome: join(cwd, 'agents'), bundledSkillDir: join(cwd, 'bundled'), watch: false }
    const standard = {}, pstack = {}
    await createScope(ctx, standard).ctx.plugin(filesystem, defaults)
    const preset = createScope(ctx, pstack)
    for (const row of composePreset(require).plugins) {
      if (row.name === '@local/dk-dsh-pstack') await preset.ctx.plugin(policy, row.config)
      if (row.name === '@deepseek-ai/dsh-skill-filesystem') await preset.ctx.plugin(filesystem, row.config ?? defaults)
    }
    for (const agent of [standard, pstack]) {
      const catalog = await ctx.skills.list({ cwd, scope: agent })
      assert.deepEqual(catalog.map(s => s.name), ['pstack-mode', 'unrelated'])
      const tool = ctx.tools.get('skill', agent)
      const load = name => tool.execute({ name }, { agent, signal: new AbortController().signal })
      assert.equal((await load('unrelated')).content, 'project unrelated')
      if (agent === standard) {
        if (modelInvocable) assert.equal((await load('pstack-mode')).content, 'project pstack-mode')
        else await assert.rejects(load('pstack-mode'), /not available for model invocation/)
      } else {
        const skill = await load('pstack-mode')
        assert.equal(skill.provider, 'pstack-bundled')
        assert.equal(skill.resourceBase.path, fileURLToPath(new URL('skills/pstack-mode', packageRoot)))
        assert.match(skill.content, /\(adapter\.md\)/)
        assert.equal(catalog.find(s => s.name === 'pstack-mode').invocation.userInvocable, false)
      }
    }
  })
}

function promptFor(agent) {
  let section
  policy.apply({ skills: { registerProvider() {} }, systemPrompt: { section(value) { section = value } } })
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
