// Mounted in an isolated rc.5 headless composition, not in a GUI preset. fd 3
// is private supervisor IPC. No repository tool can launch a process or use it.
import { readSync, realpathSync, writeSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { registerWorkspaceTools } from './workspace-tools.js'

export const inject = ['llm', 'tools', 'skills', 'agentDefaultModel', 'headlessStartup', 'appReady']
const route = ({ provider, model, reasoningEffort }) => ({ provider, model, ...(reasoningEffort === undefined ? {} : { reasoningEffort }) })
const same = (a, b) => a?.provider === b.provider && a.model === b.model && a.reasoningEffort === b.reasoningEffort
const report = value => writeSync(3, JSON.stringify(value) + '\n')
const refuse = () => { report({ error: true }); throw new Error('Solver runtime binding refused') }

export function apply(ctx, { selection, cwd, role, checks }) {
  const require = createRequire(ctx.baseUrl)
  const version = require('@deepseek-ai/dsh/package.json').version
  let owner, effective, released = false
  const allow = registerWorkspaceTools(ctx, { role, cwd, checks, onWrite: path => report({ wrote: path }) })
  ctx.tools.guard(exec => !released || exec.agent !== owner || !allow.includes(exec.name) ? 'Outside the solver grant.' : undefined)
  ctx.appReady.onReady(async () => {
    try {
      if (version !== '0.2.2-rc.5' || process.cwd() !== cwd || ctx.headlessStartup.sessionId !== undefined ||
        !same(ctx.agentDefaultModel.currentSelection(), selection)) return refuse()
      const skill = await ctx.skills.get('pstack-mode', { cwd })
      const entry = fileURLToPath(new URL('../skills/pstack-mode', import.meta.url))
      if (realpathSync(skill.resourceBase.path) !== realpathSync(entry) || !skill.content?.trim()) return refuse()
      const configured = (await ctx.llm.prepareCall(selection)).config
      if (configured.provider !== selection.provider || configured.model !== selection.model ||
        (selection.reasoningEffort !== undefined && !same(configured, selection))) return refuse()
      effective = route(configured); report({ ready: true })
    } catch { report({ error: true }) }
  })
  ctx.on('agent/created', ({ agent }) => {
    if (owner || !effective || agent.session.header.cwd !== cwd || !same(agent.model.current(), selection)) return refuse()
    owner = agent
    agent.ctx.tools.restrict({ allow })
    report({ sessionRef: agent.id, cwd })
  })
  ctx.on('llm/stream', (opts, next) => {
    if (!owner || owner.id !== opts.sessionId || opts.purpose !== undefined || !same(opts, effective) ||
      (opts.tools ?? []).some(t => !allow.includes(t.name))) return refuse()
    if (!released) {
      report({ sessionRef: owner.id, confirmedModel: effective })
      // Do not let even the first provider call start until persistence succeeds.
      const ack = Buffer.alloc(1)
      if (readSync(3, ack, 0, 1) !== 1 || ack[0] !== 1) return refuse()
      released = true
    }
    return next()
  }, { prepend: true })
}
