import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { atomic, Rejected } from './ledger.js'
import { parseMessage, validateMessage } from './wire.js'

export const failure = code => ({ status:'failed', code, summary:code.replaceAll('_',' '), retryable:false })
export function bootIdentity() {
  try {
    const id = (process.platform === 'darwin' ? execFileSync('/usr/sbin/sysctl',['-n','kern.bootsessionuuid'], {
      encoding:'utf8', stdio:['ignore','pipe','ignore'], timeout:1000,
    }) : readFileSync('/proc/sys/kernel/random/boot_id','utf8')).trim().toLowerCase()
    return /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/u.test(id) ? id : null
  } catch { return null }
}
export function run(db, id) {
  const row = db.prepare('SELECT * FROM runs WHERE id=?').get(id)
  if (!row) throw new Rejected('not_found')
  const snapshot = parseMessage(row.snapshot), task = JSON.parse(row.task)
  validateMessage({protocol:'issue-solver/v1',op:'start',runId:id,task})
  if (snapshot.kind !== 'snapshot' || snapshot.runId !== row.id ||
      snapshot.baseSha !== task.target.baseSha || snapshot.startHeadSha !== task.target.startHeadSha ||
      row.tree !== task.target.worktree || row.issue !== `${task.issue.repo}#${task.issue.number}` ||
      row.active !== +(snapshot.state !== 'finished') || (snapshot.state === 'stopping' && !row.stop)) throw new Rejected('unavailable')
  return { ...row, snapshot, task }
}
function update(db, row, changes) {
  const snapshot = validateMessage({ ...row.snapshot, ...changes, revision:row.snapshot.revision + 1 })
  db.prepare('UPDATE runs SET snapshot=?,active=?,stop=? WHERE id=?').run(JSON.stringify(snapshot), +(snapshot.state !== 'finished'), row.stop, row.id)
  row.snapshot = snapshot
  row.active = +(snapshot.state !== 'finished')
}
// All mutations below occur in a BEGIN IMMEDIATE transaction. The private reason
// and the externally visible stopping snapshot share the same commit point.
export function stop(db, row, reason) {
  if (row.active && !row.stop) {
    row.stop = reason
    update(db, row, { state:'stopping' })
  }
}
export function enforceDeadline(db, row) {
  if (row.task.deadlineMs <= Date.now()) stop(db,row,'deadline')
}
export function finish(db, row, result) {
  enforceDeadline(db,row)
  if (row.active) update(db,row,{ state:'finished', result:row.stop ? failure(row.stop) : result })
}
export function claim(db, id) {
  return atomic(db, () => {
    const row = run(db,id)
    if (!row.active || row.owner !== null) return null
    enforceDeadline(db,row)
    if (row.stop) { finish(db,row,failure(row.stop)); return null }
    db.prepare('UPDATE runs SET owner=?,boot=? WHERE id=?').run(process.pid,bootIdentity(),id)
    update(db,row,{state:'running'})
    return row
  })
}
export function session(db, id, { sessionRef, role }) {
  if (!['writer','reviewer'].includes(role) || typeof sessionRef !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u.test(sessionRef)) throw new Error('Invalid session identity')
  const prev = db.prepare('SELECT ref FROM sessions WHERE id=? AND role=?').get(id,role)
  if (prev?.ref !== sessionRef) db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(sessionRef,id,role)
}
export function bind(db,row,execution) {
  enforceDeadline(db,row)
  if (row.stop || !row.active) throw new Error('Stopped')
  const { provider, model, reasoningEffort } = row.task.modelSelection
  const actual = execution?.confirmedModel
  if (actual?.provider !== provider || actual?.model !== model || (reasoningEffort !== undefined && reasoningEffort !== actual.reasoningEffort)) throw new Error('Model mismatch')
  if (row.snapshot.execution) {
    if (!isDeepStrictEqual(row.snapshot.execution, execution)) throw new Error('Session changed')
    return
  }
  session(db,row.id,{role:'writer',sessionRef:execution.sessionRef})
  update(db,row,{execution})
}
function deadOwner(pid) {
  try { process.kill(pid,0) } catch (e) { return e.code === 'ESRCH' }
  return false
}
export function recover(db) {
  const boot = bootIdentity()
  return atomic(db, () => {
    let sealed = 0, quarantined = 0
    for (const {id} of db.prepare('SELECT id FROM runs WHERE active=1').all()) {
      const row = run(db,id)
      enforceDeadline(db,row)
      if (row.owner === null || (boot && row.boot && boot !== row.boot)) {
        // Fencing an unclaimed reservation prevents even a delayed detached child
        // from claiming it. A different trusted boot rules out local descendants.
        finish(db,row,failure('worker_lost')); sealed++
      } else if (deadOwner(row.owner)) {
        // A PID disappearing does NOT prove its model/check children are dead.
        stop(db,row,'worker_lost'); quarantined++
      } else if (row.snapshot.state === 'stopping') quarantined++
    }
    return {sealed,quarantined}
  })
}
