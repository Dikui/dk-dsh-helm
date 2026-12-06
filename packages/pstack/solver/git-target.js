import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { contains } from './ledger.js'

function expect(value) { if (!value) throw new Error('Invalid Git target') }
function git(dir, ...args) {
  return execFileSync('git', ['--no-optional-locks', '--no-replace-objects', '-c', 'core.fsmonitor=false',
    '-c', 'core.hooksPath=/dev/null', '-c', 'core.untrackedCache=false', '-C', dir, ...args], {
    encoding:'utf8', timeout:3000, maxBuffer:2 * 1024 * 1024, stdio:['ignore','pipe','pipe'],
    env:{ PATH:'/usr/bin:/bin', GIT_CONFIG_NOSYSTEM:'1', GIT_CONFIG_GLOBAL:'/dev/null', GIT_TERMINAL_PROMPT:'0',
      GIT_NO_LAZY_FETCH:'1', GIT_ALLOW_PROTOCOL:'', GIT_ATTR_NOSYSTEM:'1', LC_ALL:'C' },
  }).replace(/\n$/, '')
}
function clean(dir) {
  // Refuse index flags which can hide changes, and gitlinks: checking nested
  // repositories' status would trust configuration outside the checked metadata.
  const entries = git(dir, 'ls-files', '-v', '--stage', '-z').split('\0')
  expect(!entries.some(e => e && (/^[a-zS] /u.test(e) || /^. 160000 /u.test(e))))
  expect(!git(dir, 'status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=none'))
}

// No checkout/reset/clean or repository scripts. The main checkout and its Git
// metadata are provisioned by the operator and must be unwritable to workers.
export function verifyTarget(task, config, { phase, result } = { phase:'start' }) {
  const { checkout, worktree, baseBranch, branch, baseSha, startHeadSha } = task.target
  const { worktreeRoot } = config
  expect(checkout === config.checkout && worktree !== worktreeRoot && contains(worktreeRoot, worktree))
  expect(!contains(checkout, worktree) && !contains(worktree, checkout) && branch !== baseBranch)
  for (const p of [checkout, worktreeRoot, worktree]) expect(realpathSync(p) === p && lstatSync(p).isDirectory())
  const common = join(checkout, '.git'), marker = join(worktree, '.git')
  expect(lstatSync(common).isDirectory() && lstatSync(marker).isFile())
  expect(git(checkout, 'rev-parse', '--show-toplevel') === checkout && git(checkout, 'rev-parse', '--absolute-git-dir') === common)
  expect(git(checkout, 'rev-parse', '--path-format=absolute', '--git-common-dir') === common)
  expect(git(worktree, 'rev-parse', '--show-toplevel') === worktree && git(worktree, 'rev-parse', '--path-format=absolute', '--git-common-dir') === common)
  const admin = git(worktree, 'rev-parse', '--absolute-git-dir')
  expect(realpathSync(admin) === admin && dirname(admin) === join(common, 'worktrees'))
  const back = join(admin, 'gitdir')
  expect(lstatSync(back).isFile() && realpathSync(readFileSync(back,'utf8').replace(/\n$/,'')) === marker)
  for (const b of [branch, baseBranch]) expect(git(worktree,'check-ref-format','--branch', b) === b)
  expect(git(worktree,'symbolic-ref','-q','HEAD') === `refs/heads/${branch}`)
  const registered = git(checkout,'worktree','list','--porcelain','-z').split('\0\0').some(record => {
    const fields = record.split('\0')
    return fields[0] === `worktree ${worktree}` && fields.includes(`branch refs/heads/${branch}`)
  })
  expect(registered)
  for (const sha of [baseSha,startHeadSha]) expect(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/u.test(sha) && git(worktree,'cat-file','-t',sha) === 'commit')
  // Repository-provided filters and includes can run helpers merely via git status.
  const names = git(checkout,'config','--local','--no-includes','--name-only','--null','--list').toLowerCase().split('\0')
  expect(!names.some(k => /^(filter\.|include(?:if)?\.|core\.(?:worktree|fsmonitor|hookspath)$|extensions\.worktreeconfig$|diff\..*\.(?:command|textconv)$)/u.test(k)))
  const head = git(worktree, 'rev-parse', 'HEAD')
  if (phase === 'start' || result?.status === 'no_change') {
    expect(head === startHeadSha); clean(worktree)
  } else if (result?.status === 'candidate_ready') {
    expect(head === result.headSha && head !== startHeadSha)
    git(worktree, 'merge-base', '--is-ancestor', startHeadSha, head)
    expect(git(worktree,'rev-parse',`${baseSha}^{tree}`) !== git(worktree,'rev-parse',`${head}^{tree}`))
    clean(worktree)
  }
  const {dev, ino} = lstatSync(worktree,{bigint:true})
  return `${dev}:${ino}`
}
