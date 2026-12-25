import { installRoles, runRole, roleId, startChild } from '../packages/runtime/src/index.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(process.env.DSH_TEST_RUNTIME || import.meta.url)
const { Context } = require('@deepseek-ai/cordis')
const { createScope } = require('@deepseek-ai/dsh-scope')

test('agent creation: read-only child rejects inherited and late local writes without limiting parent', async t => {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  ctx.provide('systemPrompt'); ctx.set('systemPrompt', { tools() {}, section() {} })
  await ctx.plugin(require('@deepseek-ai/dsh-tools').default)
  if (process.env.DSH_TEST_RUNTIME) await ctx.plugin(require('@deepseek-ai/dsh-tool-registry-native'))
  else {
    let source
    ctx.tools.setRoot({ include(s) { source = s; return () => {} }, get: (n, a) => source.get(n, a), getAll: a => source.getAll(a) })
  }
  const ran = []
  const add = (target, name) => target.tools.register({ name, description: name,
    parameters: { type: 'object', additionalProperties: true }, output: { schema: { type: 'string' }, render: (_, text) => [{ type: 'text', text }] },
    execute: async () => { ran.push(name); return name } })
  for (const name of ['read','write','bash','subagent']) add(ctx, name)
  const parent = { id: 'parent' }, child = { id: roleId('teamwork') }
  const scope = createScope(ctx, child)
  t.after(() => scope.dispose())
  child.ctx = scope.ctx
  const signal = new AbortController().signal
  const call = async (agent, name) => (await ctx.tools.execute({ agent, signal,
    calls: [{type:'tool-call',id:'test',name,arguments:'{}'}] })).results[0].result
  let disposed = 0
  ctx.provide('subagents')
  ctx.set('subagents', { async startActivation(spec) {
    assert.equal(spec.childId, child.id)
    assert.equal(spec.agentPreset, undefined)
    assert.equal(spec.prompt[0].text, 'read only\n\naudit')
    assert.equal((await call(child,'read')).isError, true)
    await ctx.serial('agent/created', { agent: child })
    await child.ctx.plugin({ inject: ['tools'], apply(local) { add(local, 'late_write') } })
    for (const name of ['write','bash','subagent','late_write']) assert.equal((await call(child,name)).isError, true)
    assert.equal((await call(child,'read')).isError,false)
    assert.equal((await call(parent,'write')).isError,false)
    return { childId: child.id, dispose() { disposed++ }, result: Promise.resolve({ stopReason:'completed', output:[{type:'text',text:'ok'}] }) }
  } })
  installRoles(ctx, 'teamwork', { reviewer: { persona:'read only', tools:['read'] } })
  assert.equal(await runRole(ctx, { workflow:'teamwork', role:'reviewer', childId:child.id, parent, signal, prompt:'audit' }), 'ok')
  assert.equal(disposed, 1)
  assert.equal((await call(child,'read')).isError,true)
  await assert.rejects(ctx.serial('agent/created', {agent:child}), /Expired Helm child/)
  assert.deepEqual(ran,['read','write'])
})

test('cancellation revokes the role even if the provider never resolves its result', async () => {
  const controller = new AbortController()
  let announce, disposed = 0, disarmed = 0
  const ctx = {
    tools: { guard() {} }, on(_, fn) { announce = fn },
    subagents: { async startActivation({ childId }) {
      const tools = { getAll: () => [{name:'read'}], restrict() {}, guard() {} }
      await announce({ agent: { id:childId, ctx:{ plugin: p => p.apply({tools}) } } })
      setImmediate(() => controller.abort(new Error('cancelled')))
      return { childId, result:new Promise(() => {}), dispose() { disposed++ } }
    } },
  }
  installRoles(ctx, 'boost', { reviewer:{tools:['read'], persona:'review'} })
  await assert.rejects(runRole(ctx, { workflow:'boost', role:'reviewer', signal:controller.signal, arm:()=>()=>disarmed++ }), /cancelled/)
  assert.deepEqual([disposed,disarmed],[1,1])
})

test('capacity and invalid model routes fail before dispatch', async () => {
  const options = { signal: new AbortController().signal, parent:{} }
  const ctx = { subagents: { capacityOf: () => ({ running:1, limit:1 }), startActivation:assert.fail } }
  await assert.rejects(startChild(ctx, options), /capacity/)
  delete ctx.subagents.capacityOf
  await assert.rejects(startChild(ctx, { ...options, modelRoute:{ model:'unknown' } }), /Incomplete model/)
})
