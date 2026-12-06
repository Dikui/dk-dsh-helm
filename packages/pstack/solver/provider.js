import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { enforceDeadline, failure, finish, run, stop } from './lifecycle.js'
import { atomic, configFromEnv, openLedger, protocol, Rejected } from './ledger.js'
import { verifyTarget } from './git-target.js'
import { parseMessage, validateMessage } from './wire.js'

const publicError = (runId, code) => ({ protocol, kind: 'error', runId, code, message: code.replaceAll('_', ' ') })

function admit(db, cfg, { runId, task }) {
  if (db.prepare('SELECT 1 FROM runs WHERE id=?').get(runId)) {
    const row = run(db,runId)
    if (!isDeepStrictEqual(row.task, task)) throw new Rejected('id_conflict')
    return { snapshot:row.snapshot, fresh:false }
  }
  const { baseSha, startHeadSha, worktree } = task.target
  if (task.deadlineMs <= Date.now()) throw new Rejected('invalid_request')
  if (db.prepare('SELECT 1 FROM runs WHERE tree=? AND active=1').get(worktree)) throw new Rejected('worktree_busy')
  const issue = `${task.issue.repo}#${task.issue.number}`
  let physical
  try { physical = verifyTarget(task, cfg, { phase:'start' }) } catch { throw new Rejected('invalid_target') }
  if (db.prepare('SELECT 1 FROM runs WHERE physical=? AND active=1').get(physical)) throw new Rejected('worktree_busy')
  const parent = db.prepare('SELECT id,active,tree,physical FROM runs WHERE issue=? AND (tree=? OR physical=?) ORDER BY seq DESC LIMIT 1').get(issue,worktree,physical)
  if (task.followUp?.parentRunId !== parent?.id || parent && (parent.active || parent.tree !== worktree || parent.physical !== physical)) throw new Rejected('stale_parent')
  if (task.deadlineMs <= Date.now()) throw new Rejected('invalid_request')
  const snapshot = { protocol, kind:'snapshot', runId, revision:0, state:'accepted', baseSha, startHeadSha, execution:null }
  db.prepare('INSERT INTO runs(id,issue,tree,physical,task,snapshot,active) VALUES (?,?,?,?,?,?,1)')
    .run(runId, issue, worktree, physical, JSON.stringify(task), JSON.stringify(snapshot))
  return { snapshot, fresh:true }
}

async function launch(db,cfg,id) {
  try {
    const worker = spawn(process.execPath,[fileURLToPath(new URL('./worker.js',import.meta.url)),id], {
      detached:true, stdio:'ignore', cwd:cfg.stateDir,
      env:{ PATH:'/usr/bin:/bin', ...(process.versions.electron && { ELECTRON_RUN_AS_NODE:'1' }), PSTACK_ISSUE_SOLVER_CONFIG:JSON.stringify(cfg) },
    })
    await once(worker,'spawn'); worker.unref()
  } catch {
    // spawn definitely failed; even a delayed competing activation cannot claim
    // this row once our transaction fences it off.
    atomic(db, () => { const row = run(db,id); if (row.owner === null) finish(db,row,failure('worker_lost')) })
  }
}

// Receives untrusted bytes (CLI) or a decoded message (process-local adapter).
export async function invoke(input) {
  let db, runId = null
  try {
    const cfg = configFromEnv()
    db = openLedger(cfg)
    let req
    try {
      req = typeof input === 'string' || input instanceof Uint8Array ? parseMessage(input) : validateMessage(input)
    } catch (e) { return publicError(e.runId ?? null, e.code === 'unsupported_version' ? e.code : 'invalid_request') }
    runId = req.runId
    if (!req.op) throw new Rejected('invalid_request')
    if (req.op === 'start') {
      const {snapshot,fresh} = atomic(db, () => {
        // Admission relies on the unique indexes, not just an individual row.
        // Detect a corrupt B-tree/index before trusting a negative lookup.
        if (!db.prepare('PRAGMA integrity_check(1)').all().every(r => r.integrity_check === 'ok')) throw new Rejected('unavailable')
        return admit(db,cfg,req)
      })
      if (fresh) await launch(db,cfg,runId)
      return snapshot
    }
    if (req.op === 'cancel') return atomic(db, () => {
      const row = run(db,runId)
      enforceDeadline(db,row); stop(db,row,'cancelled')
      return row.snapshot
    })
    return run(db,runId).snapshot
  } catch (e) { return publicError(runId, e instanceof Rejected ? e.code : 'unavailable') }
  finally { db?.close() }
}
