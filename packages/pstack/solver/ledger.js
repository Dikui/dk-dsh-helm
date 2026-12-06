import { createHash, timingSafeEqual } from 'node:crypto'
import { lstatSync, mkdirSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const protocol = 'issue-solver/v1'
export class Rejected extends Error {
  constructor(code) { super(code); this.code = code }
}
export function contains(parent, path) {
  const r = relative(parent, path)
  return r !== '..' && !r.startsWith('..' + sep) && !isAbsolute(r)
}
export function configFromEnv() {
  let cfg
  try { cfg = JSON.parse(process.env.PSTACK_ISSUE_SOLVER_CONFIG) } catch { throw new Rejected('forbidden') }
  if (!cfg || typeof cfg.providerId !== 'string' || !/^[A-Za-z0-9][\w.:-]{0,127}$/u.test(cfg.providerId) ||
      typeof cfg.controlKey !== 'string' || !/^[0-9a-f]{64}$/u.test(cfg.controlKey) ||
      ![cfg.stateDir, cfg.checkout, cfg.worktreeRoot].every(p => typeof p === 'string' && isAbsolute(p))) throw new Rejected('forbidden')
  // None of the worker-controlled directories may contain the control plane.
  for (const p of [cfg.checkout, cfg.worktreeRoot]) {
    if (contains(p, cfg.stateDir) || contains(cfg.stateDir, p)) throw new Rejected('forbidden')
  }
  return cfg
}
const keyDigest = cfg => createHash('sha256').update(cfg.controlKey).digest()
const filename = dir => join(dir, 'ledger.sqlite')
function privateEntry(path, directory) {
  const st = lstatSync(path)
  if (realpathSync(path) !== path || (directory ? !st.isDirectory() : !st.isFile() || st.nlink !== 1) ||
      st.uid !== process.getuid?.() || (st.mode & 0o077)) throw new Rejected('unavailable')
}
export function initialize(cfg) {
  if (realpathSync(dirname(cfg.stateDir)) !== dirname(cfg.stateDir) ||
      [cfg.checkout, cfg.worktreeRoot].some(p => realpathSync(p) !== p)) throw new Rejected('forbidden')
  const parent = lstatSync(dirname(cfg.stateDir))
  if (parent.uid !== process.getuid?.() || !parent.isDirectory() || (parent.mode & 0o022)) throw new Rejected('forbidden')
  // An existing directory, even an empty one, is never treated as a new deployment.
  mkdirSync(cfg.stateDir, { mode: 0o700 })
  const db = new DatabaseSync(filename(cfg.stateDir))
  try {
    db.exec(`BEGIN IMMEDIATE;
      CREATE TABLE identity (singleton INTEGER PRIMARY KEY CHECK(singleton=1), version INTEGER NOT NULL, provider TEXT NOT NULL, digest BLOB NOT NULL) STRICT;
      CREATE TABLE runs (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, issue TEXT NOT NULL, tree TEXT NOT NULL, physical TEXT NOT NULL,
        task TEXT NOT NULL, snapshot TEXT NOT NULL, active INTEGER NOT NULL, owner INTEGER, boot TEXT, stop TEXT) STRICT;
      CREATE UNIQUE INDEX active_tree ON runs(tree) WHERE active=1;
      CREATE UNIQUE INDEX active_physical_tree ON runs(physical) WHERE active=1;
      CREATE INDEX lineage ON runs(issue, tree, seq);
      CREATE TABLE sessions (ref TEXT PRIMARY KEY, id TEXT NOT NULL REFERENCES runs(id), role TEXT NOT NULL, UNIQUE(id,role)) STRICT;`)
    db.prepare('INSERT INTO identity VALUES (1,1,?,?)').run(cfg.providerId, keyDigest(cfg))
    db.exec('COMMIT')
  } finally { db.close() }
}
export function openLedger(cfg) {
  privateEntry(cfg.stateDir, true)
  const path = filename(cfg.stateDir)
  privateEntry(path, false)
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout=4000; PRAGMA synchronous=FULL; PRAGMA fullfsync=ON; PRAGMA trusted_schema=OFF;')
    const identity = db.prepare('SELECT * FROM identity WHERE singleton=1').get()
    if (identity?.version !== 1) throw new Rejected('unavailable')
    if (identity.provider !== cfg.providerId || !timingSafeEqual(keyDigest(cfg), identity.digest)) throw new Rejected('forbidden')
    return db
  } catch (e) { db.close(); throw e }
}
export function atomic(db, fn) {
  db.exec('BEGIN IMMEDIATE')
  try { const result = fn(); db.exec('COMMIT'); return result } catch (e) { db.exec('ROLLBACK'); throw e }
}
