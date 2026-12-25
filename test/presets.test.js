import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import * as boostPlugin from '../packages/boost/index.js'
import * as pstackPlugin from '../packages/pstack/index.js'
import * as swarmPlugin from '../packages/swarm/index.js'
import * as teamworkPlugin from '../packages/teamwork/index.js'

const runtime = process.env.DSH_TEST_RUNTIME
const installed = { skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed DSH resolver manifest' }

function composePackage(require, pkg) {
  const { loadOverlayPatches, composeEntries } = require('@deepseek-ai/dsh-app-boot')
  const file = fileURLToPath(new URL(`../packages/${pkg}/cordis.patch.yml`, import.meta.url))
  return { file, rows: composeEntries([loadOverlayPatches('dsh', file)], assert.fail) }
}

test('All workflows register zero DSH Mode presets', installed, () => {
  const require = createRequire(runtime)
  for (const pkg of ['boost','teamwork','swarm','pstack']) {
    const { rows } = composePackage(require, pkg)
    assert.deepEqual(
      rows.filter(row => row.name === '@deepseek-ai/dsh-agent-preset'),
      [],
      `${pkg} must not add a top-level DSH Mode`,
    )
  }
})

test('all 4 components enforce explicit / user invocation and reject implicit model invocation on ordinary sessions', installed, async t => {
  const require = createRequire(runtime)
  const { Context } = require('@deepseek-ai/cordis')
  const { createUserMessage } = require('@deepseek-ai/dsh-llm')
  const ctx = new Context()
  ctx.baseUrl = runtime
  t.after(() => ctx.fiber.dispose())

  const provide = (k, v) => { ctx.provide(k); ctx.set(k, v) }
  provide('agents', {})
  provide('workingDirectory', { ensure: async () => process.cwd(), host: () => undefined })
  provide('fs', { resolve: async p => ({ targetKey: p }), contains: () => true, processPath: p => p.targetKey })
  provide('subagents', { rootOf: a => a, resolveMaxDepth: () => 2 })

  await ctx.plugin(require('@deepseek-ai/dsh-session-data').SessionDataService)
  await ctx.plugin(require('@deepseek-ai/dsh-session-projection').SessionProjectionRegistry)
  await ctx.plugin(require('@deepseek-ai/dsh-system-prompt').default)
  await ctx.plugin(require('@deepseek-ai/dsh-commands').CommandRuntime)
  await ctx.plugin(require('@deepseek-ai/dsh-skill').default)
  await ctx.plugin(require('@deepseek-ai/dsh-tools').default)
  await ctx.plugin(require('@deepseek-ai/dsh-tool-registry-native'))
  await ctx.plugin(require('@deepseek-ai/dsh-tool-skill'))
  await ctx.plugin(require('@deepseek-ai/dsh-storage').default)
  const storeDir = await mkdtemp(join(tmpdir(), 'helm-explicit-'))
  t.after(() => rm(storeDir, { recursive: true, force: true }))
  await ctx.plugin(require('@deepseek-ai/dsh-storage-json'), { root: storeDir })
  await ctx.plugin(require('@deepseek-ai/dsh-storage-domain'), { backend: 'json' })

  await ctx.plugin(boostPlugin)
  await ctx.plugin(swarmPlugin)
  await ctx.plugin(pstackPlugin)
  await ctx.plugin(teamworkPlugin)

  const agent = {
    id: 'ordinary-root',
    session: { header: {}, seq: 0, surface: { nodes: [] }, eventAt: () => undefined, append() {} },
    options: {},
  }

  // 1. Ordinary session sees ZERO Boost/Swarm/Teamwork/Pstack model-callable tools (only DSH's native `skill` tool).
  const visibleTools = ctx.tools.getAll(agent).map(d => d.name)
  assert.deepEqual(visibleTools, ['skill'])

  // 2. Ordinary session gets ZERO injected systemPrompt sections from Boost, Swarm, Teamwork, or Pstack.
  const { sections } = await ctx.systemPrompt.assemble({ agent, scope: agent })
  const helmSections = sections.filter(s => (s.text ?? s.content ?? '').trim() !== '' && /(boost|swarm|pstack|teamwork)/i.test(`${s.name} ${s.text ?? s.content ?? ''}`))
  assert.deepEqual(helmSections, [])

  assert.deepEqual(ctx.commands.list(agent).map(c => c.name).sort(), ['boost', 'pstack', 'swarm', 'teamwork'])
  const skillTool = ctx.tools.get('skill', agent)
  for (const slug of ['pstack', 'poteto-mode', 'setup-pstack', 'arena', 'no-comments', 'principle-prove-it-works']) {
    await assert.rejects(
      skillTool.execute({ name: slug }, { agent, signal: new AbortController().signal }),
      /unknown or no longer available/,
      `${slug} must reject implicit model invocation`,
    )
  }

  // 4. Ordinary user turn without explicit `/` token receives ZERO injected catalog or skill messages.
  const msg = createUserMessage({ content: [{ type: 'text', text: 'Help me refactor this function and run tests' }], source: { kind: 'user' } })
  const step = await ctx.serial('agent/pre-step', { agent, messages: [msg], signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [msg] }))
  assert.deepEqual(step.messages, [msg])
})
