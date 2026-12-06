// A local llm adapter, not a mock headless executable. It refuses to answer if
// the actually assembled request lacks the packaged policy or bundled skill.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
export const inject = ['llm']
export function apply(ctx) {
  const info = { provider: 'offline', id: 'local', name: 'Local fixture', reasoning: { efforts: [{ id: 'low', name: 'Low' }], defaultEffort: 'low' } }
  ctx.llm.registerAdapter(['offline'], {
    providerInfo: id => ({ id, name: id }), providerRetryPolicy: () => undefined,
    listModels: () => [info], resolveModel: () => info,
    prepareCall: () => ({ model: info, stream: async function* (opts) {
      const messages = JSON.stringify(opts.messages)
      if (!messages.includes('You are in Pstack mode.') || !messages.includes('Pick a playbook') ||
        !messages.includes('Running pstack in DSH') || opts.tools.some(t => ['bash', 'subagent', 'write', 'working_directory', 'web_fetch'].includes(t.name))) throw Error('Unexpected composition')
      const isCandidate = messages.includes('Local edit scenario'), isReview = messages.includes('Independently review the complete supplied diff')
      const call = (name, args) => ({ type: 'block-end', index: 0, block: { type: 'tool-call', id: name + opts.messages.length, name, arguments: JSON.stringify(args) } })
      const results = opts.messages.filter(m => m.role === 'tool')
      if (isCandidate && !isReview && results.length < 4) {
        const steps = [['solver_read', { path: 'main.txt' }], ['solver_check', { id: 'content' }], ['solver_write', { path: 'main.txt', text: 'revised\n' }], ['solver_check', { id: 'content' }]]
        yield call(...steps[results.length]); yield { type: 'finish', reason: { kind: 'tool-calls' } }; return
      }
      if (isCandidate && !isReview && (!JSON.stringify(results[1]).includes('exit 1') || !JSON.stringify(results[3]).includes('exit 0'))) throw Error('No observed red/green check')
      if (isReview && (opts.tools.some(t => t.name === 'solver_write') || !messages.includes('+revised'))) throw Error('Invalid review scope')
      const answer = isReview ? { status: 'passed', detail: 'Checked the revised line against the requested content.' }
        : isCandidate ? { status: 'candidate_ready', summary: 'Revised the line.', classification: 'bug', reproduction: { status: 'reproduced', detail: 'Content check failed at the original revision.' }, acceptanceEvidence: ['Content check observes revised.'], publicApiChanged: false }
        : { status: 'no_change', reason: 'answered', summary: 'Answered locally.', evidence: 'Observed the bundled instructions.' }
      if (messages.includes('Delayed adapter scenario')) {
        writeFileSync(join(dirname(process.env.DSH_HOME), 'dispatched'), 'started')
        await new Promise(resolve => setTimeout(resolve, 60000))
      }
      if (isReview && messages.includes('unresolved review')) { answer.status = 'blocked'; answer.detail = 'Unresolved edge case.' }
      if (messages.includes('Extra result field scenario')) answer.approved = true
      const reply = messages.includes('Clarification scenario') ? { status: 'needs_input', summary: 'There are two valid behaviors.', question: 'Which should be the default?' } : answer
      yield { type: 'text-delta', index: 0, text: JSON.stringify(reply) }
      yield { type: 'finish', reason: { kind: 'stop' } }
    } }),
  })
}
