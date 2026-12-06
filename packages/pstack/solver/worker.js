// Detached *control* process. The unprivileged model/check processes are owned by
// runner.js. Only resolution of its Promise attests all of those writers stopped.
import { atomic, configFromEnv, openLedger } from './ledger.js'
import { bind, claim, enforceDeadline, failure, finish, run, session, stop } from './lifecycle.js'
import { verifyTarget } from './git-target.js'

function verifyResult(db, row, result) {
  const { task, snapshot:{execution} } = row
  if (result.status === 'failed') {
    if (result.code === 'check_failed' && !task.checks.some(c => c.id === result.checkId)) throw new Error('Wrong check')
    return
  }
  if (!execution) throw new Error('Missing execution')
  if (result.status !== 'candidate_ready') return
  const { checks, review, headSha, acceptanceEvidence } = result
  if (acceptanceEvidence.length !== task.acceptance.length || checks.length !== task.checks.length ||
      !task.checks.every(c => checks.some(e => e.id === c.id && e.headSha === headSha))) throw new Error('Wrong evidence')
  if (task.review === 'downstream' ? review.status !== 'not_run' : review.status !== 'passed' ||
      review.baseSha !== task.target.baseSha || review.headSha !== headSha || review.reviewerRef === execution.sessionRef ||
      db.prepare("SELECT ref FROM sessions WHERE id=? AND role='reviewer'").get(row.id)?.ref !== review.reviewerRef) throw new Error('Wrong review')
}
async function work(cfg, db, id) {
  const claimed = claim(db,id)
  if (!claimed) return
  const {task, physical} = claimed
  const change = fn => atomic(db, () => {
    const row = run(db,id)
    if (row.owner !== process.pid || !row.active) throw new Error('Lost ownership')
    return fn(row)
  })
  const close = result => change(row => finish(db,row,result))
  const sameTarget = options => {
    if (verifyTarget(task,cfg,options) !== physical) throw new Error('Worktree identity changed')
  }
  try { sameTarget({phase:'start'}) } catch { close(failure('target_changed')); return }
  let executeTask
  try { ({executeTask} = await import('./runner.js')); if (typeof executeTask !== 'function') throw new Error() }
  catch { close(failure('internal')); return }

  const controller = new AbortController()
  let badBinding = false
  const poll = () => {
    try { if (change(row => { enforceDeadline(db,row); return row.stop })) controller.abort() }
    catch { controller.abort() } // Loss of the control ledger is not permission to continue.
  }
  poll()
  if (controller.signal.aborted) { close(failure('internal')); return }
  const timer = setInterval(poll,100)
  const onBinding = fn => async value => {
    try { change(row => fn(row,value)) }
    catch { badBinding = true; controller.abort(); throw new Error('Execution binding rejected') }
  }
  const {controlKey: _private, ...runtimeConfig} = cfg
  let result
  try {
    const parentSnapshot = task.followUp ? run(db,task.followUp.parentRunId).snapshot : null
    result = await executeTask(task, { runId:id, signal:controller.signal, config:runtimeConfig, parentSnapshot,
      onSession:onBinding((row,value) => session(db,row.id,value)), onExecution:onBinding((row,value) => bind(db,row,value)) })
  } catch {
    // Unknown stop proof. No SIGKILL-by-PID guesses and no new writer. Operator
    // must isolate/verify the old execution before retiring this reservation.
    change(row => { enforceDeadline(db,row); stop(db,row,'worker_lost') })
    return
  } finally { clearInterval(timer) }
  if (badBinding) result = failure('model_unavailable')
  change(row => {
    enforceDeadline(db,row)
    if (!row.stop) {
      try { verifyResult(db,row,result) } catch { result = failure('internal') }
      if (result.status !== 'failed') {
        try { sameTarget({phase:'finish',result}) } catch { result = failure('target_changed') }
      }
    }
    try { finish(db,row,result) } catch (e) {
      if (!(e instanceof TypeError)) throw e
      finish(db,row,failure('internal')) // A malformed/oversized result after confirmed stop.
    }
  })
}

process.umask(0o077)
let db
try {
  const cfg = configFromEnv()
  db = openLedger(cfg)
  await work(cfg,db,process.argv[2])
} catch { process.exitCode = 1 } finally { db?.close() }
