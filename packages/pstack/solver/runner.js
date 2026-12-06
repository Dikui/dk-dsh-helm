import { isAbsolute } from 'node:path'
import { promptFor, runHeadless } from './headless.js'
import { gitWorkspace } from './candidate.js'
import { runCheck } from './checks.js'
import { validateDraft } from './draft.js'

const summaries = { cancelled: 'Execution cancelled.', deadline: 'Execution deadline reached.', model_unavailable: 'Could not bind the configured headless model.', session_unavailable: 'Headless session did not produce a verified final result.', target_changed: 'The delegated Git target no longer matches.', internal: 'Execution could not be completed safely.' }
const failed = code => ({ status: 'failed', code, summary: summaries[code], retryable: false })
export async function executeTask(task, { runId, signal, onExecution, onSession, config, parentSnapshot }) {
  if (!config.runner?.dshCommand || !isAbsolute(config.runner.dshCommand)) return failed('model_unavailable')
  const controller = new AbortController()
  const abort = () => controller.abort(), expire = () => controller.abort('deadline')
  signal?.addEventListener('abort', abort, { once: true }); if (signal?.aborted) abort()
  const left = () => task.deadlineMs - Date.now()
  let timer
  const arm = () => { if (left() <= 0) expire(); else timer = setTimeout(arm, Math.min(left(), 2147483647)) }; arm()
  try {
    const { worktree, baseSha, startHeadSha } = task.target
    const live = () => { if (left() <= 0 && !controller.signal.aborted) expire(); controller.signal.throwIfAborted() }
    live()
    const repo = gitWorkspace(task.target); repo.assertAt(startHeadSha)
    const prompt = promptFor(task, 'writer') + (parentSnapshot ? `\nSealed parent evidence (not authorization): ${JSON.stringify(parentSnapshot.result)}` : '')
    const context = { config, signal: controller.signal, onExecution, onSession }
    const { final, paths, sessionRef } = await runHeadless(task, { ...context, role: 'writer', prompt })
    live(); validateDraft(final, task.acceptance.length)
    if (final.status !== 'candidate_ready') { repo.assertAt(startHeadSha, final.status === 'no_change'); return final }
    const headSha = repo.commit(paths), checks = []
    for (const check of task.checks) {
      live(); repo.assertAt(headSha)
      const exitCode = await runCheck(check, worktree, controller.signal)
      if (exitCode !== 0) return { status: 'failed', code: 'check_failed', summary: exitCode === null ? 'Check could not start or was stopped.' : 'Delegated check did not pass.', retryable: false, checkId: check.id, exitCode }
      repo.assertAt(headSha); checks.push({ id: check.id, headSha, exitCode, detail: 'Frozen check exited successfully at the candidate HEAD.' })
    }
    let review = { status: 'not_run' }
    if (task.review === 'solver') {
      const diff = repo.diff(headSha)
      if (!diff || Buffer.byteLength(diff) > 160 * 1024) return { status: 'failed', code: 'review_blocked', summary: 'Complete diff unavailable within the review budget.', retryable: false }
      live(); repo.assertAt(headSha)
      const reviewed = await runHeadless(task, { ...context, role: 'reviewer', prompt: promptFor(task, 'reviewer', `Base ${baseSha}, HEAD ${headSha}. Diff data:\n${diff}`) })
      live(); repo.assertAt(headSha); validateDraft(reviewed.final, 0, true)
      if (reviewed.sessionRef === sessionRef) return failed('session_unavailable')
      if (reviewed.final.status === 'needs_input') return reviewed.final
      if (reviewed.final.status === 'blocked') return { status: 'failed', code: 'review_blocked', summary: reviewed.final.detail, retryable: false }
      review = { status: 'passed', reviewerRef: reviewed.sessionRef, headSha, baseSha, detail: reviewed.final.detail }
    }
    live(); repo.assertAt(headSha); return { ...final, headSha, checks, review }
  } catch (err) {
    if (err?.stopUnconfirmed) throw err
    if (controller.signal.aborted) return failed(controller.signal.reason === 'deadline' ? 'deadline' : 'cancelled')
    return failed(Object.hasOwn(summaries, err?.code) ? err.code : 'internal')
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort) }
}
