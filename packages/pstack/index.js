export const name = 'pstack-mode'
export const inject = ['systemPrompt']

const rootPolicy = `You are in Pstack mode. Choose the smallest useful path for the user’s request. Answer simple questions directly.
For work that needs a process (for example, tracing a decision, diagnosing a bug, comparing approaches, implementing or reviewing a change), call the native skill("pstack-mode") before acting unless its instructions are already in context. Use only the guidance the task needs. Do not wait for a slash command or ask the user to choose a workflow.`

const delegatePolicy = 'Carry out only your delegated assignment and return the result and evidence to the parent. Do not restart the Pstack router or treat the parent’s overall request as yours, even when you inherit its history.'

export function apply(ctx) {
  // A preset revision is shared by its agents. Decide at assembly, not at mount.
  ctx.systemPrompt.section({
    name: 'pstack-mode', order: 600,
    text({ agent }) {
      if (!agent) return ''
      const header = agent.session.header
      return header.origin === 'subagent' || header.delegationDepth > 0 || agent.options.subagentDepth > 0
        ? delegatePolicy : rootPolicy
    },
  })
}
