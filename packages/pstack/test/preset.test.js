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

test('the Pstack command subpath has no skill/systemPrompt dependency and keeps its artwork and metadata', async () => {
  assert.deepEqual(pstackSkill.inject, ['commands'])
  assert.equal(pstackSkill.PSTACK_SKILL_NAMES.size, 61)
  assert.equal(pstackSkill.PSTACK_TARGET_NAMES.length, 60)
  assert.equal(pstackSkill.PSTACK_TARGET_NAMES.includes('pstack'), false)
  assert.equal(pstackSkill.PSTACK_TARGET_NAMES.includes('poteto-mode'), true)
  assert.equal(pstackSkill.PSTACK_PLAYBOOK_NAMES.length, 22)
  assert.deepEqual(pstackSkill.parsePstackCommand('auto diagnose the latency'), { usage: false, skill: 'auto', task: 'diagnose the latency' })
  assert.deepEqual(pstackSkill.parsePstackCommand('arena compare options'), { usage: false, skill: 'arena', task: 'compare options' })
  assert.deepEqual(pstackSkill.parsePstackCommand(''), { usage: true })
  const read = subpath => readFile(localRequire.resolve(`${pluginName}/${subpath}`), 'utf8')
  assert.match(await read('icon'), /viewBox="0 0 36 36"/)
  for (const lang of ['en', 'zh']) {
    const { meta } = JSON.parse(await read(`locale/${lang}.json`))
    assert.ok(meta.title && meta.description.includes('/pstack'))
  }
})

const runtime = process.env.DSH_TEST_RUNTIME
const installed = { skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed DSH resolver manifest' }

test('cordis.patch.yml mounts the pstack command plugin and zero DSH Mode presets', installed, () => {
  const require = createRequire(runtime)
  const { loadOverlayPatches, composeEntries } = require('@deepseek-ai/dsh-app-boot')
  const file = fileURLToPath(new URL('cordis.patch.yml', pstackRoot))
  const patches = loadOverlayPatches('dsh', file)
  const standard = { id: 'preset-standard', name: '@deepseek-ai/dsh-agent-preset', config: { id: 'standard', plugins: [] } }
  const rows = composeEntries([[{ insert: [standard] }], patches], assert.fail)
  assert.deepEqual(rows, [standard, { id: 'dk-pstack-skill', name: pluginName }])
  assert.equal(rows.filter(r => r.name === '@deepseek-ai/dsh-agent-preset').length, 1, 'no extra Mode preset added')
})

test('Standard sessions expose no Pstack skill, inject nothing on ordinary turns, and route only through /pstack', installed, async t => {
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
  await ctx.plugin(require('@deepseek-ai/dsh-commands').CommandRuntime)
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

  const queued = []
  const agent = {
    id: 'pstack-agent',
    session: { header: {}, seq: 0, surface: { nodes: [] }, eventAt: () => undefined, append() {} },
    options: {},
    followup(message) { queued.push(message) },
  }
  bindScopeParent(agent, key)

  // 1. Zero permanent systemPrompt sections added.
  const { sections } = await ctx.systemPrompt.assemble({ agent, scope: agent })
  assert.deepEqual(sections.filter(s => s.name.includes('pstack')), [])

  // 2. Pstack registers no skill at all, and no standalone Pstack skill/command resolves.
  const catalog = await ctx.skills.list({ cwd, scope: agent })
  assert.deepEqual(catalog.filter(s => s.name === 'pstack' || pstackSkill.PSTACK_SKILL_NAMES.has(s.name)), [])
  for (const name of ['pstack', ...pstackSkill.PSTACK_TARGET_NAMES]) {
    assert.equal(await ctx.skills.get(name, { cwd, scope: agent }), undefined, `${name} is not a registered skill`)
  }
  const commands = ctx.commands.list(agent).map(c => c.name)
  assert.deepEqual(commands.filter(name => ['pstack', 'poteto-mode', 'arena', 'no-comments', 'setup-pstack', 'principle-prove-it-works'].includes(name)), ['pstack'])

  const skillTool = ctx.tools.get('skill', agent)
  await assert.rejects(
    skillTool.execute({ name: 'pstack' }, { agent, signal: new AbortController().signal }),
    /unknown or no longer available|not available for model invocation/,
  )

  // 3. Ordinary chat and bare /name mentions inject nothing.
  for (const text of [
    'Explain how array.map works',
    'Please mention /pstack and /arena in prose only',
    '/pstack run this workflow',
    '/arena run this workflow',
    '/poteto-mode run this workflow',
    '/no-comments check this file',
    '/principle-prove-it-works explain this rule',
  ]) {
    const ordinary = createUserMessage({ content: [{ type: 'text', text }], source: { kind: 'user' } })
    const ordinaryStep = await ctx.serial(
      'agent/pre-step',
      { agent, messages: [ordinary], signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [ordinary] }),
    )
    assert.deepEqual(ordinaryStep.messages, [ordinary], text)
  }

  // 4. /pstack with no arguments prints usage without queueing model work.
  const usage = await ctx.commands.execute(agent, '/pstack', [], new AbortController().signal)
  assert.equal(usage?.result.kind, 'success')
  assert.match(usage.result.text, /Usage: \/pstack <skill> <task>/)
  assert.match(usage.result.text, /auto/)
  assert.equal(queued.length, 0)

  // 5. /pstack <skill> <task> and /pstack auto <task> queue model-facing skill messages.
  const ran = await ctx.commands.execute(agent, '/pstack arena compare these two candidates', [], new AbortController().signal)
  assert.equal(ran?.result.kind, 'success')
  assert.equal(queued.length, 1)
  assert.deepEqual(queued[0].source, { kind: 'skill-invocation', name: 'pstack', form: 'instructions' })
  assert.match(queued[0].content[0].text, /<skill_content name="arena">/)
  assert.match(queued[0].content[0].text, /\.\.\/pstack\/adapter\.md/)
  assert.match(queued[0].content[0].text, /compare these two candidates/)

  const auto = await ctx.commands.execute(agent, '/pstack auto diagnose why this API is slow', [], new AbortController().signal)
  assert.equal(auto?.result.kind, 'success')
  assert.equal(queued.length, 2)
  assert.match(queued[1].content[0].text, /<skill_content name="pstack">/)
  assert.match(queued[1].content[0].text, /## Pick a playbook/)
  for (const name of pstackSkill.PSTACK_PLAYBOOK_NAMES) {
    assert.match(queued[1].content[0].text, new RegExp(`references/playbooks/${name}\\.md`), name)
  }
  assert.match(queued[1].content[0].text, /diagnose why this API is slow/)

  const routed = await ctx.commands.execute(agent, '/pstack poteto-help how do I start', [], new AbortController().signal)
  assert.equal(routed?.result.kind, 'success')
  assert.equal(queued.length, 3)
  assert.match(queued[2].content[0].text, /<skill_content name="poteto-help">/)

  // 6. Invalid routes fail loudly without queueing anything.
  const unknown = await ctx.commands.execute(agent, '/pstack not-a-skill do the task', [], new AbortController().signal)
  assert.equal(unknown?.result.kind, 'error')
  assert.match(unknown.result.text, /Unknown skill "not-a-skill"/)
  const missingTask = await ctx.commands.execute(agent, '/pstack arena', [], new AbortController().signal)
  assert.equal(missingTask?.result.kind, 'error')
  assert.match(missingTask.result.text, /Missing task/)
  const routerAsTarget = await ctx.commands.execute(agent, '/pstack pstack do the task', [], new AbortController().signal)
  assert.equal(routerAsTarget?.result.kind, 'error')
  assert.match(routerAsTarget.result.text, /Unknown skill "pstack"/)
  assert.equal(queued.length, 3)

  // 7. Other workspace skills in .dsh/skills continue loading normally alongside Pstack.
  const cwd2 = join(tmp, 'project2')
  const otherDir = join(cwd2, '.dsh', 'skills', 'project-helper')
  await mkdir(otherDir, { recursive: true })
  await writeFile(join(cwd2, '.git'), 'gitdir: /tmp/not-a-real-worktree\n')
  await writeFile(join(otherDir, 'SKILL.md'), '---\nname: project-helper\ndescription: Local helper\n---\nlocal helper body\n')
  const rootCtx2 = new Context()
  rootCtx2.baseUrl = runtime
  t.after(() => rootCtx2.fiber.dispose())
  rootCtx2.provide('agents', {})
  rootCtx2.provide('workingDirectory', { ensure: async () => cwd2, host: () => undefined })
  await rootCtx2.plugin(require('@deepseek-ai/dsh-session-data').SessionDataService)
  await rootCtx2.plugin(require('@deepseek-ai/dsh-session-projection').SessionProjectionRegistry)
  await rootCtx2.plugin(require('@deepseek-ai/dsh-system-prompt').default)
  await rootCtx2.plugin(require('@deepseek-ai/dsh-commands').CommandRuntime)
  await rootCtx2.plugin(require('@deepseek-ai/dsh-skill').default)
  await rootCtx2.plugin(require('@deepseek-ai/dsh-tools').default)
  await rootCtx2.plugin(require('@deepseek-ai/dsh-tool-registry-native'))
  await rootCtx2.plugin(pstackSkill)
  await rootCtx2.plugin(require('@deepseek-ai/dsh-skill-filesystem'), {
    dshHome, agentsHome: join(tmp, 'agents'), bundledSkillDir: join(tmp, 'bundled'), watch: false,
  })
  await rootCtx2.plugin(require('@deepseek-ai/dsh-tool-skill'))
  const secondAgent = {
    id: 'project-helper-agent',
    session: { header: { cwd: cwd2 }, seq: 0, surface: { nodes: [] }, eventAt: () => undefined, append() {} },
    options: {},
    followup() {},
  }
  const mixed = await rootCtx2.skills.list({ cwd: cwd2, scope: secondAgent })
  assert.deepEqual(mixed.map(s => s.name).sort(), ['project-helper'])
  assert.equal((await rootCtx2.skills.get('project-helper', { cwd: cwd2, scope: secondAgent })).content, 'local helper body')
})
