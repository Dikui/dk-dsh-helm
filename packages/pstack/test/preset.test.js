import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import * as pstackSkill from 'dk-dsh-helm/pstack'

const pluginName = 'dk-dsh-helm/pstack'
const pstackRoot = new URL('../', import.meta.url)
const localRequire = createRequire(import.meta.url)

test('the Pstack subpath exposes its own artwork, bilingual metadata and no systemPrompt dependency', async () => {
  assert.deepEqual(pstackSkill.inject, ['skills'])
  assert.equal(pstackSkill.PSTACK_SKILL_NAMES.size, 61)
  const read = subpath => readFile(localRequire.resolve(`${pluginName}/${subpath}`), 'utf8')
  assert.match(await read('icon'), /viewBox="0 0 36 36"/)
  for (const lang of ['en', 'zh']) {
    const { meta } = JSON.parse(await read(`locale/${lang}.json`))
    assert.ok(meta.title && meta.description.includes('/pstack'))
  }
})

const runtime = process.env.DSH_TEST_RUNTIME
const installed = { skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed DSH resolver manifest' }

test('cordis.patch.yml mounts one global skill provider and zero DSH Mode presets', installed, () => {
  const require = createRequire(runtime)
  const { loadOverlayPatches, composeEntries } = require('@deepseek-ai/dsh-app-boot')
  const file = fileURLToPath(new URL('cordis.patch.yml', pstackRoot))
  const patches = loadOverlayPatches('dsh', file)
  const standard = { id: 'preset-standard', name: '@deepseek-ai/dsh-agent-preset', config: { id: 'standard', plugins: [] } }
  const rows = composeEntries([[{ insert: [standard] }], patches], assert.fail)
  assert.deepEqual(rows, [standard, { id: 'dk-pstack-skill', name: pluginName }])
  assert.equal(rows.filter(r => r.name === '@deepseek-ai/dsh-agent-preset').length, 1, 'no extra Mode preset added')
})

test('Standard sessions stay completely clean on ordinary turns and inject /pstack or upstream /<skill> entries only when explicitly invoked', installed, async t => {
  const require = createRequire(runtime)
  const { Context } = require('@deepseek-ai/cordis')
  const { createScope, bindScopeParent } = require('@deepseek-ai/dsh-scope')
  const { createUserMessage } = require('@deepseek-ai/dsh-llm')
  const tmp = await mkdtemp(join(tmpdir(), 'pstack-skills-'))
  t.after(() => rm(tmp, { force: true, recursive: true }))
  const cwd = join(tmp, 'project'), dshHome = join(tmp, 'home')
  await mkdir(cwd, { recursive: true })

  const ctx = new Context()
  ctx.baseUrl = runtime
  t.after(() => ctx.fiber.dispose())
  ctx.provide('agents', {})
  ctx.provide('workingDirectory', { ensure: async () => cwd, host: () => undefined })
  await ctx.plugin(require('@deepseek-ai/dsh-session-data').SessionDataService)
  await ctx.plugin(require('@deepseek-ai/dsh-session-projection').SessionProjectionRegistry)
  await ctx.plugin(require('@deepseek-ai/dsh-system-prompt').default)
  await ctx.plugin(require('@deepseek-ai/dsh-skill').default)
  await ctx.plugin(require('@deepseek-ai/dsh-tools').default)
  await ctx.plugin(require('@deepseek-ai/dsh-tool-registry-native'))

  // Global host registration (how cordis.patch.yml mounts dk-dsh-helm/pstack).
  await ctx.plugin(pstackSkill)

  // Scoped Standard preset with native skill-filesystem + tool-skill.
  const key = {}, preset = createScope(ctx, key)
  await preset.ctx.plugin(require('@deepseek-ai/dsh-skill-filesystem'), {
    dshHome, agentsHome: join(tmp, 'agents'), bundledSkillDir: join(tmp, 'bundled'), watch: false,
  })
  await preset.ctx.plugin(require('@deepseek-ai/dsh-tool-skill'))

  const agent = { session: { header: {}, seq: 0, surface: { nodes: [] }, eventAt: () => undefined }, options: {} }
  bindScopeParent(agent, key)

  // 1. Zero permanent systemPrompt sections added.
  const { sections } = await ctx.systemPrompt.assemble({ agent, scope: agent })
  assert.deepEqual(sections.filter(s => s.name.includes('pstack')), [])

  // 2. All 61 bundled skills are user-invocable only (modelInvocable: false) -> zero prompt pollution.
  const catalog = await ctx.skills.list({ cwd, scope: agent })
  assert.equal(catalog.length, 61)
  for (const s of catalog) {
    assert.deepEqual(s.invocation, { modelInvocable: false, userInvocable: true }, s.name)
  }
  const skillTool = ctx.tools.get('skill', agent)
  await assert.rejects(
    skillTool.execute({ name: 'pstack' }, { agent, signal: new AbortController().signal }),
    /not available for model invocation/,
  )

  // 3. Ordinary chat turn injects neither <available_skills> nor <skill_content>.
  const ordinary = createUserMessage({ content: [{ type: 'text', text: 'Explain how array.map works' }], source: { kind: 'user' } })
  const ordinaryStep = await ctx.serial(
    'agent/pre-step',
    { agent, messages: [ordinary], signal: new AbortController().signal },
    async () => ({ kind: 'enter', messages: [ordinary] }),
  )
  assert.deepEqual(ordinaryStep.messages, [ordinary])

  // 4. Explicit /pstack, /poteto-mode, /arena, /no-comments, /setup-pstack, /principle-prove-it-works inject on demand.
  for (const slug of ['pstack', 'poteto-mode', 'arena', 'no-comments', 'setup-pstack', 'principle-prove-it-works']) {
    const explicit = createUserMessage({ content: [{ type: 'text', text: `/${slug} run this workflow` }], source: { kind: 'user' } })
    const explicitStep = await ctx.serial(
      'agent/pre-step',
      { agent, messages: [explicit], signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [explicit] }),
    )
    assert.equal(explicitStep.messages.length, 2, slug)
    assert.deepEqual(explicitStep.messages[1].source, { kind: 'skill-invocation', name: slug, form: 'instructions' })
    assert.match(explicitStep.messages[1].content[0].text, new RegExp(`<skill_content name="${slug}">`))
    assert.match(explicitStep.messages[1].content[0].text, /adapter\.md/)
  }

  // 5. Other workspace skills in .dsh/skills continue loading normally alongside bundled Pstack skills.
  const cwd2 = join(tmp, 'project2')
  const otherDir = join(cwd2, '.dsh', 'skills', 'project-helper')
  await mkdir(otherDir, { recursive: true })
  await writeFile(join(otherDir, 'SKILL.md'), '---\nname: project-helper\ndescription: Local helper\n---\nlocal helper body\n')
  const mixed = await ctx.skills.list({ cwd: cwd2, scope: agent })
  assert.equal(mixed.length, 62)
  assert.equal((await ctx.skills.get('project-helper', { cwd: cwd2, scope: agent })).content, 'local helper body')
})
