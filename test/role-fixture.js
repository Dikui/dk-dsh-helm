const fixtures = new WeakMap()

// Minimal ctx facade for tests that run without a full DSH composition:
// role agents are built from the host's registered agent/created listeners and
// the shared tools service (each child gets its own scoped tools view).
export function roleFixture(ctx) {
  if (fixtures.has(ctx)) return fixtures.get(ctx)
  ctx.tools.guard ??= () => () => {}
  const listeners = []
  const on = ctx.on?.bind(ctx)
  ctx.on = (name, fn) => {
    if (name === 'agent/created') { listeners.push(fn); return () => {} }
    return on?.(name, fn) ?? (() => {})
  }
  const created = async spec => {
    const agent = { id: spec.childId }
    const scopedTools = {
      getAll: () => ctx.tools?.getAll?.(agent) ?? [{ name: 'read' }],
      restrict: filter => (typeof ctx.tools?.restrict === 'function'
        ? ctx.tools.restrict(filter) : () => {}),
      guard: guard => (typeof ctx.tools?.guard === 'function'
        ? ctx.tools.guard(guard) : () => {}),
      register: definition => (typeof ctx.tools?.register === 'function'
        ? ctx.tools.register(definition) : () => {}),
      get: name => ctx.tools?.get?.(name, agent),
    }
    const localCtx = { tools: scopedTools, on: () => () => {} }
    agent.ctx = {
      on: () => () => {},
      tools: scopedTools,
      async plugin(descriptor) {
        const apply = typeof descriptor === 'function' ? descriptor : descriptor?.apply
        if (typeof apply === 'function') await apply(localCtx)
        return { dispose: async () => {} }
      },
    }
    for (const listener of listeners) await listener({ agent })
    return { agent, localCtx }
  }
  fixtures.set(ctx, created)
  return created
}
