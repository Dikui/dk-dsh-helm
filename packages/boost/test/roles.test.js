import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import * as host from '../index.js'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { armReveal, revealPredecessor, observeRevealResult, createRevealTool, setupReveal, BoostRevealError } from '../src/role-reveal.js'

const here = dirname(fileURLToPath(import.meta.url))
const patch = await readFile(join(here, '..', 'cordis.patch.yml'), 'utf8')

test('Boost loads when DSH retains the 0.0.28 preset reveal module', () => {
  // Use a fresh module graph: the host imported above is already cached.
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { registerHooks } from 'node:module'
    const legacy = new URL('./src/reveal.js', import.meta.url).href
    registerHooks({ resolve(specifier, context, next) {
      if (specifier.startsWith('.') && new URL(specifier, context.parentURL).href === legacy) {
        return { shortCircuit: true, url: 'data:text/javascript,export function armReveal(){}' }
      }
      return next(specifier, context)
    } })
    await import('./index.js')
  `], { cwd: join(here, '..') })
})

let sequence = 0
function agentKey(label) {
  sequence += 1
  return `boost-test-${label}-${sequence}`
}

function assertRevealError(code) {
  return error => error instanceof BoostRevealError && error.code === code
}

function localContext(overrides = {}) {
  const calls = { register: [], on: [] }
  const local = {
    tools: { register(definition) { calls.register.push(definition); return overrides.register ? overrides.register(definition) : () => {} } },
    on(name, handler) { calls.on.push({ name, handler }); return overrides.on ? overrides.on(name, handler) : () => {} },
  }
  return { local, calls }
}

function setupWith(overrides) {
  const { local, calls } = localContext(overrides)
  setupReveal(local)
  return calls
}

test('reveal: only the exact armed child can obtain the predecessor report', () => {
  const child = agentKey('armed')
  const other = agentKey('other')
  const seen = []
  const dispose = armReveal(child, verdict => {
    seen.push(verdict)
    return 'predecessor report'
  })

  assert.equal(revealPredecessor(child, 'my initial verdict'), 'predecessor report')
  assert.deepEqual(seen, ['my initial verdict'])

  assert.throws(() => revealPredecessor(other, 'my initial verdict'), assertRevealError('REVEAL_NOT_ARMED'))
  assert.deepEqual(seen, ['my initial verdict'])
  dispose()
})

test('reveal: rejects empty initial verdicts without calling the armed function', () => {
  const child = agentKey('empty')
  let calls = 0
  const dispose = armReveal(child, () => {
    calls += 1
    return 'report'
  })

  for (const value of ['', '   ', '\n\t', undefined, null, 0, {}]) {
    assert.throws(() => revealPredecessor(child, value), assertRevealError('EMPTY_INITIAL_VERDICT'))
  }
  assert.equal(calls, 0)
  dispose()
})

test('reveal: disposer is idempotent and does not remove a later arm', () => {
  const child = agentKey('dispose')
  const first = armReveal(child, () => 'first')
  first()
  first()

  const second = armReveal(child, () => 'second')
  first()
  assert.equal(revealPredecessor(child, 'verdict'), 'second')
  second()
  assert.throws(() => revealPredecessor(child, 'verdict'), assertRevealError('REVEAL_NOT_ARMED'))
})

test('reveal: refuses duplicate arms for a live child', () => {
  const child = agentKey('duplicate')
  const dispose = armReveal(child, () => 'report')
  assert.throws(() => armReveal(child, () => 'other'), assertRevealError('REVEAL_ALREADY_ARMED'))
  dispose()
})

test('reveal: preserves the armed function error and validates its result', () => {
  const closed = agentKey('closed')
  const boom = new Error('reveal after end')
  boom.code = 'REVEAL_AFTER_END'
  const disposeClosed = armReveal(closed, () => {
    throw boom
  })
  assert.throws(() => revealPredecessor(closed, 'verdict'), error => error === boom)
  disposeClosed()

  const invalid = agentKey('invalid')
  const disposeInvalid = armReveal(invalid, () => 42)
  assert.throws(() => revealPredecessor(invalid, 'verdict'), assertRevealError('INVALID_REVEAL_RESULT'))
  disposeInvalid()
})

test('reveal: keeps the callback armed after a successful reveal', () => {
  const child = agentKey('repeat')
  let calls = 0
  const dispose = armReveal(child, () => `report-${++calls}`)
  assert.equal(revealPredecessor(child, 'verdict'), 'report-1')
  assert.equal(revealPredecessor(child, 'verdict'), 'report-2')
  dispose()
})

test('reveal: a provided execution without a Host token fails closed', () => {
  const child = agentKey('token-required')
  let calls = 0
  const dispose = armReveal(child, () => {
    calls += 1
    return 'report'
  })
  const base = { name: 'boost_reveal', agent: { id: child } }

  for (const [label, execution] of [
    ['missing token', base],
    ['null token', { ...base, token: null }],
    ['string token', { ...base, token: 'not-a-symbol' }],
  ]) {
    assert.throws(
      () => revealPredecessor(child, 'verdict', execution),
      assertRevealError('REVEAL_EXECUTION_TOKEN_REQUIRED'),
      label,
    )
  }
  assert.throws(
    () => revealPredecessor(child, 'verdict', null),
    assertRevealError('INVALID_REVEAL_EXECUTION'),
  )
  assert.throws(
    () => revealPredecessor(child, 'verdict', 42),
    assertRevealError('INVALID_REVEAL_EXECUTION'),
  )
  assert.throws(
    () => revealPredecessor(child, 'verdict', undefined),
    assertRevealError('INVALID_REVEAL_EXECUTION'),
    'an explicitly absent execution argument is not a direct protocol call',
  )
  assert.equal(calls, 0)

  assert.equal(revealPredecessor(child, 'verdict'), 'report')
  assert.equal(calls, 1)
  dispose()
})

test('reveal: forwards the final isError unchanged so a missing flag is not success', () => {
  const child = agentKey('is-error-faithful')
  const observations = []
  const revealFn = () => 'report'
  revealFn.confirmDelivery = observation => {
    observations.push(observation)
    return observation.isError === false
  }
  const dispose = armReveal(child, revealFn)
  const exec = { name: 'boost_reveal', agent: { id: child }, token: Symbol('faithful') }

  assert.equal(revealPredecessor(child, 'verdict', exec), 'report')
  const content = [{ type: 'text', text: 'report' }]
  assert.equal(observeRevealResult(exec, { content }), false)
  assert.equal(observations.length, 1)
  assert.equal(observations[0].isError, undefined)
  assert.deepEqual(observations[0].content, content)
  dispose()
})

test('reveal: defers delivery for an exact execution and only that result confirms it', () => {
  const child = agentKey('delivery')
  const other = agentKey('delivery-other')
  const options = []
  const confirmations = []
  const revealFn = (verdict, received) => {
    options.push(received)
    return `predecessor:${verdict}`
  }
  revealFn.confirmDelivery = observation => {
    confirmations.push(observation)
    return observation.isError === false
      && observation.content?.[0]?.type === 'text'
      && observation.content[0].text === 'predecessor:locked'
  }
  const dispose = armReveal(child, revealFn)
  const token = Symbol('token')
  const exec = { name: 'boost_reveal', agent: { id: child }, token }

  assert.equal(revealPredecessor(child, 'locked', exec), 'predecessor:locked')
  assert.deepEqual(options, [{ deferDelivery: true }])

  const delivered = { isError: false, content: [{ type: 'text', text: 'predecessor:locked' }] }
  assert.equal(observeRevealResult({ ...exec, agent: { id: other } }, delivered), false)
  assert.equal(observeRevealResult({ ...exec, name: 'other' }, delivered), false)
  assert.equal(
    observeRevealResult({ name: 'boost_reveal', agent: { id: child }, token: Symbol('other') }, delivered),
    false,
  )
  assert.deepEqual(confirmations, [])

  assert.equal(observeRevealResult(exec, delivered), true)
  assert.equal(confirmations.length, 1)
  assert.equal(confirmations[0].agentId, child)
  assert.equal(confirmations[0].token, token)
  assert.equal(confirmations[0].isError, false)
  assert.deepEqual(confirmations[0].content, delivered.content)

  assert.equal(observeRevealResult(exec, delivered), false)
  assert.equal(confirmations.length, 1)
  dispose()
})

test('reveal: direct calls do not defer, and disposing clears a pending delivery', () => {
  const child = agentKey('delivery-dispose')
  const options = []
  const confirmations = []
  const revealFn = (verdict, received) => {
    options.push(received)
    return `predecessor:${verdict}`
  }
  revealFn.confirmDelivery = observation => {
    confirmations.push(observation)
    return true
  }
  const dispose = armReveal(child, revealFn)

  assert.equal(revealPredecessor(child, 'direct'), 'predecessor:direct')
  assert.deepEqual(options, [undefined])

  const token = Symbol('pending')
  const exec = { name: 'boost_reveal', agent: { id: child }, token }
  assert.equal(revealPredecessor(child, 'deferred', exec), 'predecessor:deferred')
  assert.deepEqual(options, [undefined, { deferDelivery: true }])

  dispose()
  assert.equal(observeRevealResult(exec, { isError: false, content: [{ type: 'text', text: 'predecessor:deferred' }] }), false)
  assert.deepEqual(confirmations, [])
})

test('reveal: refuses two pending deliveries for one execution token', () => {
  const child = agentKey('delivery-duplicate')
  let calls = 0
  const revealFn = () => {
    calls += 1
    return 'report'
  }
  revealFn.confirmDelivery = () => true
  const dispose = armReveal(child, revealFn)
  const token = Symbol('duplicate')
  const exec = { name: 'boost_reveal', agent: { id: child }, token }

  assert.equal(revealPredecessor(child, 'first', exec), 'report')
  assert.throws(() => revealPredecessor(child, 'second', exec), assertRevealError('REVEAL_ALREADY_RECORDED'))
  assert.equal(calls, 1)
  assert.equal(observeRevealResult(exec, { isError: false, content: [{ type: 'text', text: 'report' }] }), true)
  dispose()
})

test('reviewer setup: registers boost_reveal and observes tools/result', async () => {
  const child = agentKey('reviewer')
  const calls = setupWith()
  assert.deepEqual(calls.on.map(event => event.name), ['tools/result'])
  assert.equal(calls.register.length, 1)
  const definition = calls.register[0]
  assert.equal(definition.name, 'boost_reveal')
  assert.equal(definition.parameters.type, 'object')
  assert.equal(definition.parameters.additionalProperties, false)
  assert.deepEqual(definition.parameters.required, ['initialVerdict'])
  assert.equal(definition.parameters.properties.initialVerdict.type, 'string')
  assert.deepEqual(definition.output.schema, { type: 'string' })
  assert.equal(typeof definition.output.render, 'function')

  const dispose = armReveal(child, verdict => `predecessor:${verdict}`)
  const report = await definition.execute(
    { initialVerdict: 'looks good' },
    { name: 'boost_reveal', agent: { id: child }, token: Symbol('reviewer') },
  )
  assert.equal(report, 'predecessor:looks good')
  assert.deepEqual(definition.output.render(null, report), [{ type: 'text', text: 'predecessor:looks good' }])

  await assert.rejects(
    definition.execute({ initialVerdict: '   ' }, { agent: { id: child } }),
    assertRevealError('EMPTY_INITIAL_VERDICT'),
  )
  await assert.rejects(
    definition.execute({}, { agent: { id: child } }),
    assertRevealError('EMPTY_INITIAL_VERDICT'),
  )
  await assert.rejects(
    definition.execute({ initialVerdict: 'x' }, { agent: { id: agentKey('other') } }),
    assertRevealError('REVEAL_NOT_ARMED'),
  )
  await assert.rejects(
    definition.execute({ initialVerdict: 'x' }, {}),
    assertRevealError('REVEAL_CALLER_REQUIRED'),
  )
  dispose()
  assert.equal(createRevealTool().name, 'boost_reveal')
})

test('reviewer setup: confirms delivery through the tools/result observer for that execution', async () => {
  const child = agentKey('reviewer-delivery')
  const calls = setupWith()

  const confirmations = []
  const revealFn = (verdict, options) => {
    assert.deepEqual(options, { deferDelivery: true })
    return `predecessor:${verdict}`
  }
  revealFn.confirmDelivery = observation => {
    confirmations.push(observation)
    return observation.isError === false
  }
  const dispose = armReveal(child, revealFn)
  const token = Symbol('policy-token')
  const exec = { name: 'boost_reveal', agent: { id: child }, token }
  const definition = calls.register[0]

  assert.equal(await definition.execute({ initialVerdict: 'locked' }, exec), 'predecessor:locked')
  assert.deepEqual(confirmations, [])

  calls.on[0].handler(exec, { isError: false, content: [{ type: 'text', text: 'predecessor:locked' }] })
  assert.equal(confirmations.length, 1)
  assert.equal(confirmations[0].agentId, child)
  assert.equal(confirmations[0].token, token)
  assert.equal(confirmations[0].isError, false)
  assert.deepEqual(confirmations[0].content, [{ type: 'text', text: 'predecessor:locked' }])

  calls.on[0].handler(exec, { isError: false, content: [{ type: 'text', text: 'predecessor:locked' }] })
  assert.equal(confirmations.length, 1)
  dispose()
})

test('reviewer setup: a tool call without an execution token never claims delivery', async () => {
  const child = agentKey('reviewer-token')
  const calls = setupWith()
  let reveals = 0
  const dispose = armReveal(child, () => {
    reveals += 1
    return 'report'
  })

  await assert.rejects(
    calls.register[0].execute(
      { initialVerdict: 'locked' },
      { name: 'boost_reveal', agent: { id: child } },
    ),
    assertRevealError('REVEAL_EXECUTION_TOKEN_REQUIRED'),
  )
  await assert.rejects(
    calls.register[0].execute({ initialVerdict: 'locked' }, undefined),
    assertRevealError('REVEAL_CALLER_REQUIRED'),
    'a Host tool call without any execution context never claims delivery',
  )
  assert.equal(reveals, 0)
  dispose()
})

test('reviewer setup: refuses to start when registration or the tools/result observer is unavailable', () => {
  assert.throws(
    () => setupReveal({ tools: { register() { throw new Error('duplicate tool') } }, on() { return () => {} } }),
    /could not register boost_reveal \(duplicate tool\)/,
  )
  assert.throws(
    () => setupReveal({ tools: { register() {} }, on() { return () => {} } }),
    /did not retain the boost_reveal tool registration/,
  )
  assert.throws(
    () => setupReveal({ tools: { register() { return () => {} } }, on: undefined }),
    /tools\/result event required to confirm delivery/,
  )
  assert.throws(
    () => setupReveal({ tools: { register() { return () => {} } }, on() { throw new Error('no events') } }),
    /could not observe tools\/result.*no events/,
  )
  assert.throws(
    () => setupReveal({ tools: { register() { return () => {} } }, on() {} }),
    /did not retain the tools\/result delivery observer/,
  )
  assert.throws(() => setupReveal({}), /tools\.register\(\) is required/)
})

test('patch: declares only the host command, no agent presets or role policy plugin', () => {
  assert.match(patch, /^\s*-\s*id:\s*dk-boost-command\s*$/m)
  assert.match(patch, /name:\s*'dk-dsh-helm\/boost'\s*$/m)
  assert.doesNotMatch(patch, /@deepseek-ai\/dsh-agent-preset/)
  assert.doesNotMatch(patch, /preset-dk-boost/)
  assert.doesNotMatch(patch, /dk-dsh-helm\/boost\/policy/)
  assert.doesNotMatch(patch, /dsh-persona/)
})

test('host: worker and blind reviewer use distinct tool policies and personas', () => {
  assert.deepEqual(host.WORKER_TOOLS, ['read', 'glob', 'grep', 'edit', 'write', 'bash', 'pwsh'])
  assert.deepEqual(host.REVIEWER_TOOLS, ['read', 'glob', 'grep', 'boost_reveal'])
  assert.match(host.WORKER_PERSONA, /primary execution worker/)
  assert.match(host.REVIEWER_PERSONA, /independent blind reviewer/)
  assert.match(host.REVIEWER_PERSONA, /call boost_reveal exactly once/)
})
