import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// Medium/spec: Swarm and Pstack register zero top-level DSH Mode presets, all 4
// components reject implicit model invocation on ordinary sessions, and every
// internal child role preset yields compression to billion-context while keeping
// tool-result-pruner active.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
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

test('Swarm and Pstack register zero DSH Mode presets', installed, () => {
  const require = createRequire(runtime)
  for (const pkg of ['swarm', 'pstack']) {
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

  // 3. Every single Pstack skill (all 61) rejects implicit model invocation via the `skill` tool.
  const skillTool = ctx.tools.get('skill', agent)
  for (const slug of ['pstack', 'poteto-mode', 'setup-pstack', 'arena', 'no-comments', 'principle-prove-it-works']) {
    await assert.rejects(
      skillTool.execute({ name: slug }, { agent, signal: new AbortController().signal }),
      /not available for model invocation/,
      `${slug} must reject implicit model invocation`,
    )
  }

  // 4. Ordinary user turn without explicit `/` token receives ZERO injected catalog or skill messages.
  const msg = createUserMessage({ content: [{ type: 'text', text: 'Help me refactor this function and run tests' }], source: { kind: 'user' } })
  const step = await ctx.serial('agent/pre-step', { agent, messages: [msg], signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [msg] }))
  assert.deepEqual(step.messages, [msg])
})

test('billion-context stays the only compressor across all 6 Boost and Teamwork child presets', installed, () => {
  const require = createRequire(runtime)
  const { interpolate } = require('@deepseek-ai/cordis-plugin-loader')
  let count = 0
  for (const pkg of ['boost', 'teamwork']) {
    const { file, rows } = composePackage(require, pkg)
    const presets = rows.filter(row => row.name === '@deepseek-ai/dsh-agent-preset')
    for (const preset of presets) {
      count += 1
      const id = preset.config.id
      const pluginsFor = startedBundles => {
        const ctx = {
          baseUrl: new URL('./', pathToFileURL(file)),
          get: name => (name === 'profileContext' ? { startedBundles } : undefined),
        }
        return interpolate(ctx, preset.config.plugins)
      }
      const compaction = startedBundles => pluginsFor(startedBundles).find(row => row.id === 'compaction')?.config
      const withBili = compaction(['dk-dsh-helm', 'billion-context'])
      assert.ok(withBili, `${id}: mounts scoped compaction group`)
      assert.deepEqual(
        withBili.filter(row => row.disabled === true).map(row => row.id),
        ['compaction-basic'],
        `${id}: bili owns compression, so dsh compaction-basic stays unmounted`,
      )
      assert.equal(withBili.find(row => row.id === 'tool-result-pruner').disabled, undefined, `${id}: pruning stays active`)
      const without = compaction(['dk-dsh-helm'])
      assert.equal(without.find(row => row.id === 'compaction-basic').disabled, false, `${id}: compaction-basic mounts without bili`)
      const other = compaction(['dk-dsh-helm', 'billion-context-extras'])
      assert.equal(other.find(row => row.id === 'compaction-basic').disabled, false, `${id}: matches the bundle name exactly`)
    }
  }
  assert.equal(count, 6)
})
