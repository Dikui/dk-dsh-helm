import { randomUUID } from 'node:crypto'

// Keep UUID syntax. Reserved namespaces let a cold restore fail closed without
// trusting prompts, labels, or campaign data to recover an authorization.
const namespaces = { boost: 'b0057ace-d4e1-', teamwork: '7ea3cafe-d4e1-' }
const hosts = new WeakMap()
export function roleId(workflow) {
  if (!Object.hasOwn(namespaces, workflow)) throw new Error('Unknown Helm workflow')
  return namespaces[workflow] + randomUUID().slice(namespaces[workflow].length)
}

export function installRoles(ctx, workflow, roles) {
  const active = new Map()
  const prefix = namespaces[workflow]
  if (!prefix || hosts.has(ctx)) throw new Error('Invalid or duplicate Helm role installation')
  const definitions = new Map(Object.entries(roles).map(([key, role]) => [key, { ...role, allowed: new Set(role.tools) }]))
  // A host guard also covers the interval before the scoped plugin finishes
  // mounting, delayed tool calls after completion and stale continuations.
  ctx.tools.guard(exec => {
    const id = exec.agent?.id
    if (typeof id !== 'string' || !id.startsWith(prefix)) return
    const entry = active.get(id)
    if (!entry?.ready || entry.agent !== exec.agent || !entry.definition.allowed.has(exec.name)) return 'Inactive or unauthorized Helm role'
  })
  ctx.on('agent/created', async ({ agent }) => {
    if (!agent.id.startsWith(prefix)) return
    const entry = active.get(agent.id)
    if (!entry || entry.agent) throw new Error('Expired Helm child; restart the workflow from its root command')
    entry.agent = agent
    const { allowed, setup } = entry.definition
    let mounted = false
    await agent.ctx.plugin({ inject: ['tools'], apply(local) {
      const names = local.tools.getAll(agent).map(tool => tool.name)
      if (names.includes('run_code') || !names.includes('read')) throw new Error('Helm role requires native workspace tools; use Standard mode')
      local.tools.restrict({ allow: names.filter(name => allowed.has(name)) })
      local.tools.guard(exec => entry.ready && exec.agent === agent && allowed.has(exec.name) ? undefined : 'Denied by Helm role')
      setup?.(local)
      mounted = true
    } })
    if (!mounted || active.get(agent.id) !== entry) throw new Error('Helm role boundary did not mount')
    entry.ready = true
  })
  hosts.set(ctx, { workflow, definitions, active })
}

// DSH owns the atomic capacity reservation. Never retry an unauthorized route
// with a different model or a more permissive preset.
export async function startChild(ctx, { parent, signal, childId, cwd, label, prompt, modelRoute }) {
  signal.throwIfAborted()
  const pool = ctx.subagents
  const capacity = pool.capacityOf?.(parent)
  if (capacity && capacity.running >= capacity.limit) throw new Error('Subagent capacity exhausted')
  if (modelRoute && (!modelRoute.provider || !modelRoute.model)) throw new Error('Incomplete model route')
  const handle = await pool.startActivation({ provider: 'spawn', delivery: 'caller', parent, signal, childId, label,
    prompt: [{ type: 'text', text: prompt }], ...(cwd ? { cwd } : {}),
    ...(modelRoute ? { agentOptions: { provider: modelRoute.provider, model: modelRoute.model } } : {}),
    ...(pool.resolveMaxDepth ? { maxDepth: pool.resolveMaxDepth() } : {}) })
  handle?.result?.catch?.(() => {})
  if (!handle || handle.childId !== childId) {
    await handle?.dispose?.()
    throw new Error('subagent returned an unexpected child id')
  }
  return handle
}

export async function runRole(ctx, { workflow, role, parent, cwd, prompt, signal, arm, childId = roleId(workflow), modelRoute, timeoutMs }) {
  if (timeoutMs != null) signal = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
  signal.throwIfAborted()
  const host = hosts.get(ctx)
  const definition = host?.definitions.get(role)
  if (!definition || host.workflow !== workflow || !childId.startsWith(namespaces[workflow]) || host.active.has(childId)) {
    throw new Error(`Invalid Helm role or child identity: ${workflow}/${role}`)
  }
  const entry = { definition, ready: false }
  host.active.set(childId, entry)
  let disarm, handle, disposal, rejectAbort
  const stop = () => {
    entry.ready = false
    disposal ??= Promise.resolve().then(() => handle.dispose())
    disposal.catch(() => {})
    rejectAbort?.(signal.reason)
  }
  try {
    disarm = arm?.(childId)
    handle = await startChild(ctx, { parent, cwd, signal, childId, modelRoute,
      label: `${workflow === 'boost' ? 'Boost' : 'Teamwork'} ${role}`, prompt: `${definition.persona}\n\n${prompt}` })
    if (!entry.ready) throw new Error('Helm child started without its role boundary')
    signal.throwIfAborted()
    const aborted = new Promise((_, reject) => { rejectAbort = reject })
    signal.addEventListener('abort', stop, { once: true })
    const result = await Promise.race([handle.result, aborted])
    signal.throwIfAborted()
    if (result.stopReason !== 'completed') throw new Error(`${role} stopped (${result.stopReason})${result.diagnostic ? `: ${result.diagnostic}` : ''}`)
    return result.output.filter(block => block.type === 'text').map(block => block.text).join('\n')
  } finally {
    signal.removeEventListener('abort', stop)
    entry.ready = false
    host.active.delete(childId)
    try { disarm?.() } finally { if (handle) { stop(); await disposal } }
  }
}
