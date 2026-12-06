// issue-solver/v1 §4–7 (medium/spec). Set PSTACK_TEST_DSH_CLI to the real
// rc.5 executable. The only model provider is an offline deterministic adapter.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeFile } from 'node:fs/promises'
import test from 'node:test'
import { executeTask } from '../solver/runner.js'

const command = process.env.PSTACK_TEST_DSH_CLI
const installed = (name, fn) => test(name, { skip: !command && 'set PSTACK_TEST_DSH_CLI' }, fn)
function fixture(t) {
  const parent = realpathSync(tmpdir()), root = mkdtempSync(join(parent, 'pstack-contract-'))
  t.after(() => { assert.equal(dirname(realpathSync(root)), parent); rmSync(root, { recursive: true }) })
  const checkout = join(root, 'repo'), worktree = join(root, 'fix'), stateDir = join(root, 'state')
  mkdirSync(checkout); mkdirSync(stateDir, { mode: 0o700 })
  const git = (...args) => execFileSync('git', args, { cwd: checkout, env: { PATH: '/usr/bin:/bin', HOME: root, GIT_CONFIG_NOSYSTEM: '1' }, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' }).trim()
  git('init', '-b', 'main'); writeFileSync(join(checkout, 'main.txt'), 'original\n'); git('add', '.')
  git('-c', 'user.name=Test', '-c', 'user.email=test@localhost', 'commit', '-m', 'base'); git('worktree', 'add', '-b', 'fix', worktree)
  const sha = git('rev-parse', 'HEAD')
  const task = { target: { checkout, worktree, branch: 'fix', baseBranch: 'main', startHeadSha: sha, baseSha: sha }, issue: { repo: 'local/repo', number: 1, title: 'Answer', body: '' },
    plan: 'Inspect the current behavior.', acceptance: ['Report evidence.'], checks: [], modelSelection: { provider: 'offline', model: 'local' }, review: 'downstream', deadlineMs: Date.now() + 20000 }
  const config = { stateDir, runner: { dshCommand: command, adapterModule: fileURLToPath(new URL('./fixtures/solver-adapter.mjs', import.meta.url)) } }
  const sessions = [], execution = [], controller = new AbortController()
  const run = (extra = {}) => executeTask(task, { runId: 'test-run', config, signal: controller.signal, onSession: value => sessions.push(value), onExecution: async value => { execution.push(value) }, ...extra })
  return { root, task, config, git, sessions, execution, run, controller }
}
installed('installed rc.5 runs a fresh bounded Pstack author on the requested effective route', async t => {
  const { task, sessions, execution, run } = fixture(t)
  const result = await run()
  assert.equal(result?.status, 'no_change', JSON.stringify(result)); assert.equal(result.reason, 'answered')
  assert.deepEqual(execution[0].confirmedModel, { ...task.modelSelection, reasoningEffort: 'low' })
  assert.match(execution[0].sessionRef, /^session-/); assert.deepEqual(sessions, [{ sessionRef: execution[0].sessionRef, role: 'writer' }])
})
installed('local edit gets an actual clean commit, final check and independent read-only review of that pair', async t => {
  const { task, sessions, execution, git, run } = fixture(t)
  task.issue.title = 'Local edit scenario'; task.checks = [{ id: 'content', argv: ['/usr/bin/grep', '-qx', 'revised', 'main.txt'] }]; task.review = 'solver'
  const result = await run()
  assert.equal(result.status, 'candidate_ready', JSON.stringify(result))
  assert.equal(git('rev-parse', 'fix'), result.headSha); assert.notEqual(result.headSha, task.target.baseSha)
  assert.equal(git('rev-parse', 'main'), task.target.baseSha); assert.equal(git('-C', task.target.worktree, 'status', '--porcelain'), '')
  assert.deepEqual(result.checks.map(c => [c.id, c.headSha, c.exitCode]), [['content', result.headSha, 0]])
  assert.equal(result.review.baseSha, task.target.baseSha); assert.equal(result.review.headSha, result.headSha)
  assert.equal(result.review.status, 'passed'); assert.notEqual(result.review.reviewerRef, execution[0].sessionRef)
  assert.deepEqual(sessions.map(s => s.role), ['writer', 'reviewer']); assert.equal(sessions[1].sessionRef, result.review.reviewerRef)
})

installed('a failed frozen check reports its own exit code without starting review', async t => {
  const { task, sessions, run } = fixture(t)
  task.issue.title = 'Local edit scenario'; task.review = 'solver'
  task.checks = [{ id: 'content', argv: ['/usr/bin/grep', '-qx', 'revised', 'main.txt'] }, { id: 'gate', argv: ['/usr/bin/false'] }]
  const result = await run()
  assert.equal(result.code, 'check_failed'); assert.equal(result.exitCode, 1); assert.equal(result.checkId, 'gate')
  assert.deepEqual(sessions.map(s => s.role), ['writer'])
})
installed('unknown model provider never binds a fallback session', async t => {
  const { task, sessions, run } = fixture(t); task.modelSelection.provider = 'absent'
  assert.equal((await run()).code, 'model_unavailable'); assert.equal(sessions.length, 0)
})
installed('a checkout environment file cannot become launch credentials', async t => {
  const { task, git, sessions, run } = fixture(t)
  await writeFile(join(task.target.worktree, '.env'), 'EXAMPLE=fixture\n')
  git('-C', task.target.worktree, 'add', '.env'); git('-C', task.target.worktree, '-c', 'user.name=Test', '-c', 'user.email=test@localhost', 'commit', '-m', 'fixture env')
  task.target.startHeadSha = git('rev-parse', 'fix')
  assert.equal((await run()).code, 'model_unavailable'); assert.equal(sessions.length, 0)
})
installed('cancel during durable binding does not release the model dispatch', async t => {
  const { task, git, controller, run } = fixture(t)
  task.issue.title = 'Local edit scenario'
  const result = await run({ onExecution: async () => { controller.abort(); await new Promise(resolve => setImmediate(resolve)) } })
  assert.equal(result.code, 'cancelled'); assert.equal(git('rev-parse', 'fix'), task.target.startHeadSha)
  assert.equal(git('-C', task.target.worktree, 'status', '--porcelain'), '')
})
installed('a completed session with model-supplied approval or check facts is not a result', async t => {
  const { task, run } = fixture(t); task.issue.title = 'Extra result field scenario'
  assert.equal((await run()).status, 'failed')
})
installed('needs_input preserves the question rather than manufacturing an empty candidate', async t => {
  const { task, run } = fixture(t); task.issue.title = 'Clarification scenario'
  assert.deepEqual(await run(), { status: 'needs_input', summary: 'There are two valid behaviors.', question: 'Which should be the default?' })
})

installed('checks cannot write the worktree or read the control directory or model env', async t => {
  const { task, config, run } = fixture(t); task.issue.title = 'Local edit scenario'
  // Harmless sentinels, never real credentials. Force the OS to enforce the
  // boundary even though the check runs as the provider account.
  config.runner.modelEnv = { DEEPSEEK_API_KEY: ['only', 'a', 'fixture'].join('-') }
  const marker = join(config.stateDir, 'marker'); writeFileSync(marker, 'control\n')
  task.checks = [{ id: 'content', argv: ['/usr/bin/grep', '-qx', 'revised', 'main.txt'] },
    { id: 'boundary', argv: ['/bin/bash', '-c', 'test -z "$DEEPSEEK_API_KEY" || exit 8; if read x < "$1"; then exit 9; fi; if printf x > check-created; then exit 10; fi; exit 0', 'check', marker] }]
  const result = await run(); assert.equal(result.status, 'candidate_ready', JSON.stringify(result))
  assert.equal(result.review.status, 'not_run'); assert.equal(existsSync(join(task.target.worktree, 'check-created')), false)
})
installed('a blocking review cannot yield a candidate despite green final checks', async t => {
  const { task, run } = fixture(t); task.issue.title = 'Local edit scenario; unresolved review'; task.review = 'solver'
  task.checks = [{ id: 'content', argv: ['/usr/bin/grep', '-qx', 'revised', 'main.txt'] }]
  const result = await run(); assert.equal(result.code, 'review_blocked'); assert.match(result.summary, /edge case/)
})
installed('absolute deadline kills an in-flight model and leaves the clean start intact', async t => {
  const { task, git, config, run } = fixture(t); task.issue.title = 'Delayed adapter scenario'; task.deadlineMs = Date.now() + 1800
  const marker = join(config.stateDir, 'dispatched')
  const result = await run(); assert.equal(result.code, 'deadline'); assert.ok(existsSync(marker), 'fixture really entered adapter')
  assert.equal(git('rev-parse', 'fix'), task.target.startHeadSha)
})
