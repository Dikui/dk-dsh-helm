// issue-solver/v1 §§2,4,5,7. Medium/spec: exercise the installed-process boundary.
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../solver/cli.js', import.meta.url))
const protocol = 'issue-solver/v1'
function fixture(t) {
  const parent = realpathSync(tmpdir()), temp = realpathSync(mkdtempSync(join(parent, 'solver-test-')))
  t.after(() => {
    assert.equal(dirname(temp), parent)
    assert.equal(realpathSync(temp), temp)
    rmSync(temp, { recursive: true })
  })
  const checkout = join(temp, 'checkout'), worktreeRoot = join(temp, 'trees'), stateDir = join(temp, 'state')
  mkdirSync(checkout); mkdirSync(worktreeRoot)
  const config = { providerId: 'local', checkout, worktreeRoot, stateDir, controlKey: randomBytes(32).toString('hex') }
  // Install the provider into a disposable package, with a controlled substitute for
  // the real model runtime. No test hooks or configurable runner imports in production.
  const installed = join(temp, 'installed'), testCli = join(installed, 'solver', 'cli.js')
  cpSync(dirname(cli), dirname(testCli), { recursive: true })
  writeFileSync(join(installed, 'package.json'), '{"type":"module"}')
  writeFileSync(join(dirname(testCli), 'runner.js'), `export async function executeTask(task, {signal, runId, onExecution}) {
    if (task.plan === 'unbound') return {status:'needs_input',summary:'Decision',question:'Which example?'}
    await onExecution({sessionRef:'author-' + runId, confirmedModel:task.modelSelection})
    if (task.plan === 'dirty') (await import('node:fs')).writeFileSync(task.target.worktree+'/progress','preserve')
    if (task.plan === 'lost') process.exit(17)
    if (task.plan === 'unconfirmed') throw new Error('stop is unconfirmed')
    if (task.plan === 'wait' && !signal.aborted) await new Promise(r => signal.addEventListener('abort', r, {once:true}))
    return {status:'no_change', reason:'answered', summary:'Answer supplied.', evidence:'Inspected the example.'}
  }`)
  function command(cmd, input = '', cfg = config) {
    return spawnSync(process.execPath, [testCli, cmd], { encoding: 'utf8', timeout: 10000, input,
      env: { PATH: process.env.PATH, PSTACK_ISSUE_SOLVER_CONFIG: JSON.stringify(cfg) } })
  }
  function invoke(request, cfg) {
    const p = command('invoke', Buffer.isBuffer(request) ? request : JSON.stringify(request), cfg)
    assert.equal(p.status, 0, p.stderr)
    return JSON.parse(p.stdout)
  }
  function task() {
    const git = (...args) => execFileSync('git', ['-C', checkout, ...args], { encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim()
    git('init', '-b', 'main'); writeFileSync(join(checkout, 'example'), 'Hello\n'); git('add', 'example')
    git('-c', 'user.name=Test', '-c', 'user.email=fixture@users.noreply.github.com','commit', '-m', 'base')
    const sha = git('rev-parse', 'HEAD'), worktree = join(worktreeRoot, 'issue-3'), branch = 'fix/issue-3'
    git('worktree', 'add', '-b', branch, worktree, sha)
    return { issue: { repo: 'example/local', number: 3, title: 'Missing example', body: '' },
      target: { checkout, worktree, branch, baseBranch:'main', baseSha:sha, startHeadSha:sha },
      plan:'wait', acceptance:['Example is readable'], modelSelection:{provider:'local',model:'sample'}, checks:[],
      review:'downstream', deadlineMs:Date.now() + 15000 }
  }
  async function concurrently(request) {
    const p = spawn(process.execPath,[testCli,'invoke'],{env:{PSTACK_ISSUE_SOLVER_CONFIG:JSON.stringify(config)}})
    const chunks = []; p.stdout.on('data',c => chunks.push(c)); p.stderr.resume()
    const exit = once(p,'close'); p.stdin.end(JSON.stringify(request))
    assert.equal((await exit)[0],0)
    return JSON.parse(Buffer.concat(chunks))
  }
  return { config, command, invoke, concurrently, task, temp, testCli }
}

test('a missing ledger is unavailable; only an authenticated caller can receive authoritative not_found', t => {
  const { command, config, invoke } = fixture(t), get = { protocol, op: 'get', runId: 'missing' }
  assert.equal(invoke(get).code, 'unavailable')
  assert.equal(command('init').status, 0)
  assert.notEqual(command('init').status, 0)
  assert.equal(invoke(get, { ...config, controlKey: randomBytes(32).toString('hex') }).code, 'forbidden')
  assert.equal(invoke(get).code, 'not_found')
})

test('only complete v1 request bytes enter the ledger; response envelopes have no request authority', t => {
  const f = fixture(t); assert.equal(f.command('init').status,0)
  const get = { protocol,op:'get',runId:'invalid' }
  const bad = [Buffer.from([0xff]), Buffer.alloc(256*1024+1,32), Buffer.from('{"protocol":"issue-solver/v1","runId":"invalid","op":"get","op":"cancel"}'),
    {...get,extra:true}, {protocol,kind:'error',runId:null,code:'not_found',message:'not found'}]
  for (const bytes of bad) assert.equal(f.invoke(bytes).code,'invalid_request')
  assert.equal(f.invoke({...get,protocol:'issue-solver/v2'}).code,'unsupported_version')
  assert.equal(f.invoke(get).code,'not_found')
})

test('recover fences a reservation orphaned before activation rather than starting another writer', t => {
  const f = fixture(t); assert.equal(f.command('init').status,0)
  // Fault injection between durable admission and worker claim in the disposable installation.
  writeFileSync(join(dirname(f.testCli),'worker.js'),'process.exit(17)\n')
  const req = {protocol,op:'start',runId:'orphan',task:f.task()}
  assert.equal(f.invoke(req).state,'accepted')
  assert.equal(f.command('recover').status,0)
  const terminal = f.invoke({protocol,op:'get',runId:req.runId})
  assert.equal(terminal.result.code,'worker_lost')
  assert.deepEqual(f.invoke(req),terminal)
})

test('admission rejects untrusted Git targets and never cleans, follows aliases, or executes checkout helpers', t => {
  const f = fixture(t); assert.equal(f.command('init').status,0)
  const task = f.task(), { checkout, worktree } = task.target
  const start = (target, cfg) => f.invoke({protocol,op:'start',runId:'reject',task:{...task,target:{...task.target,...target}}},cfg)
  const alias = join(f.config.worktreeRoot,'alias'); symlinkSync(worktree,alias)
  for (const target of [{checkout:worktree}, {worktree:alias}, {worktree:checkout}, {branch:'unrelated'}, {startHeadSha:'0'.repeat(40)}]) {
    assert.equal(start(target).code,'invalid_target')
  }
  assert.equal(start({},{...f.config,worktreeRoot:join(f.temp,'elsewhere')}).code,'invalid_target')
  execFileSync('git',['-C',checkout,'config','filter.sample.clean','false'])
  assert.equal(start({}).code,'invalid_target')
  execFileSync('git',['-C',checkout,'config','--unset','filter.sample.clean'])
  writeFileSync(join(worktree,'unknown'),'preserve'); assert.equal(start({}).code,'invalid_target')
  assert.equal(readFileSync(join(worktree,'unknown'),'utf8'),'preserve')
})

async function until(f, runId, predicate) {
  const end = Date.now() + 4000
  let snap
  do {
    snap = f.invoke({ protocol, op:'get', runId })
    if (predicate(snap)) return snap
    await new Promise(r => setTimeout(r, 50))
  } while (Date.now() < end)
  assert.fail(`Timed out: ${JSON.stringify(snap)}`)
}

test('start persists the task before acknowledgement; replay precedes current Git checks', async t => {
  const f = fixture(t); assert.equal(f.command('init').status, 0)
  const req = { protocol, op:'start', runId:'round-one', task:f.task() }
  const ack = f.invoke(req)
  assert.equal(ack.state, 'accepted'); assert.equal(ack.revision, 0)
  await until(f, req.runId, s => s.execution !== null && s.state === 'running')
  writeFileSync(join(req.task.target.worktree, 'untracked'), 'preserve')
  const reordered = Object.fromEntries(Object.entries(req.task).reverse())
  assert.equal(f.invoke({ ...req, task:reordered }).runId, ack.runId)
  assert.equal(f.invoke({ ...req, task:{ ...req.task, plan:'changed' } }).code, 'id_conflict')
  assert.equal(f.invoke({ ...req, runId:'competitor' }).code, 'worktree_busy')
  assert.equal(f.invoke({protocol,op:'cancel',runId:req.runId}).state,'stopping')
  const finished = await until(f,req.runId,s=>s.state === 'finished')
  assert.equal(finished.result.code,'cancelled')
  assert.deepEqual(f.invoke({protocol,op:'cancel',runId:req.runId}),finished)
  assert.equal(readFileSync(join(req.task.target.worktree, 'untracked'), 'utf8'), 'preserve')
})

test('relocating an active registered worktree cannot evade its physical writer lock', async t => {
  const f = fixture(t); assert.equal(f.command('init').status,0)
  const task = f.task(), req = {protocol,op:'start',runId:'original',task}
  assert.equal(f.invoke(req).state,'accepted')
  await until(f,req.runId,s => !!s.execution)
  const moved = join(f.config.worktreeRoot,'relocated')
  execFileSync('git',['-C',task.target.checkout,'worktree','move',task.target.worktree,moved])
  const contender = f.invoke({...req,runId:'relocated',task:{...task,target:{...task.target,worktree:moved}}})
  try { assert.equal(contender.code,'worktree_busy') } finally {
    for (const runId of [req.runId, ...(contender.kind==='snapshot' ? [contender.runId] : [])]) {
      f.invoke({protocol,op:'cancel',runId}); await until(f,runId,s=>s.state==='finished')
    }
  }
})

test('only one follow-up can replace the latest finished parent, even across concurrent CLI processes', async t => {
  const f = fixture(t); assert.equal(f.command('init').status,0)
  const task = { ...f.task(), plan:'answer' }, req = { protocol, op:'start', runId:'parent', task }
  assert.equal(f.invoke(req).state,'accepted')
  const parent = await until(f,'parent',s => s.state === 'finished')
  assert.equal(parent.result.status,'no_change')
  assert.equal(f.invoke({...req,runId:'missing-parent'}).code,'stale_parent')
  const feedback = { ...task, followUp:{parentRunId:'parent', source:'maintainer',note:'Clarify answer'} }
  const [a,b] = await Promise.all(['next-a','next-b'].map(runId => f.concurrently({...req,runId,task:feedback})))
  const children = [a,b].filter(s => s.kind === 'snapshot')
  assert.equal(children.length,1)
  assert.ok([a,b].some(s => ['stale_parent','worktree_busy'].includes(s.code)))
  const child = await until(f,children[0].runId,s => s.state === 'finished')
  assert.equal(child.result.status,'no_change')
  assert.notEqual(child.execution.sessionRef,parent.execution.sessionRef)
  assert.deepEqual(f.invoke(req),parent)
})

test('deadline stops the detached writer and permits only an immutable deadline result', async t => {
  const f = fixture(t); assert.equal(f.command('init').status,0)
  const task = f.task(); task.deadlineMs = Date.now()+1200
  const req = { protocol,op:'start',runId:'deadline',task }
  assert.equal(f.invoke(req).state,'accepted')
  const terminal = await until(f,req.runId,s=>s.state === 'finished')
  assert.equal(terminal.result.code,'deadline')
  assert.deepEqual(f.invoke(req),terminal)
  assert.equal(f.invoke({...req,runId:'too-late'}).code,'invalid_request')
})

for (const [plan,code] of [['dirty','target_changed'],['unbound','internal']]) test(`a ${plan} success cannot become a deliverable`, async t => {
  const f = fixture(t); assert.equal(f.command('init').status,0)
  const req = { protocol,op:'start',runId:'untrusted-result',task:{ ...f.task(), plan } }
  assert.equal(f.invoke(req).state,'accepted')
  assert.equal((await until(f,req.runId,s=>s.state==='finished')).result.code,code)
})

for (const plan of ['lost','unconfirmed']) test(`recovery quarantines ${plan} ownership; a dead process alone cannot release the worktree`, async t => {
  const f = fixture(t); assert.equal(f.command('init').status,0)
  const req = { protocol,op:'start',runId:'lost-writer',task:{ ...f.task(), plan } }
  assert.equal(f.invoke(req).state,'accepted')
  await until(f,req.runId,s=>!!s.execution)
  let report
  for (let i=0; i<20; i++) {
    report = f.command('recover')
    if (report.status === 2) break
    await new Promise(r=>setTimeout(r,50))
  }
  assert.equal(report.status,2,report.stderr)
  assert.equal(JSON.parse(report.stdout).quarantined,1)
  assert.equal(f.invoke(req).state,'stopping')
  assert.equal(f.invoke({...req,runId:'competitor'}).code,'worktree_busy')
})
