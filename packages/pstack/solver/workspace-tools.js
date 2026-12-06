// No shell, Git, arbitrary filesystem, networking, delegation or profile tools.
// This trusted process is the only writer in the granted worktree. Checks do
// not overlap tool calls and cannot modify the tree or create children.
import { constants, closeSync, fstatSync, ftruncateSync, lstatSync, openSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { runCheck } from './checks.js'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const skillRoot = fileURLToPath(new URL('../skills/pstack-mode', import.meta.url))
const hidden = name => name.startsWith('.') || /(?:\.(?:pem|key|p12|pfx)|~)$/i.test(name)
const invalid = () => { throw new Error('Unavailable in the restricted workspace') }
function resolveFile(root, rel) {
  if (typeof rel !== 'string' || rel.length > 1024 || /[\\:\x00-\x1f]/.test(rel)) return invalid()
  const parts = rel.split('/')
  if (parts.some(s => !s || hidden(s))) return invalid()
  const path = join(root, ...parts)
  if (realpathSync(dirname(path)) !== dirname(path)) return invalid()
  return path
}
function accessFile(path, text) {
  const writing = text !== undefined
  if (writing && Buffer.byteLength(text) > 128 * 1024) return invalid()
  const fd = openSync(path, (writing ? constants.O_CREAT | constants.O_WRONLY : constants.O_RDONLY) | constants.O_NOFOLLOW | constants.O_NONBLOCK, 0o644)
  try {
    const info = fstatSync(fd)
    if (!info.isFile() || info.nlink !== 1 || info.size > 128 * 1024) return invalid()
    if (!writing) return new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(fd))
    ftruncateSync(fd, 0); writeFileSync(fd, text); return 'Written.'
  } finally { closeSync(fd) }
}

export function registerWorkspaceTools(ctx, { cwd, role, checks, onWrite }) {
  const { defineTool } = createRequire(ctx.baseUrl)('@deepseek-ai/dsh-tools')
  const names = []
  const string = { type: 'string', required: true }
  function tool(name, description, parameters, run) {
    ctx.tools.register(defineTool({ name, description, parameters,
      output: { schema: { type: 'string' }, render: (_, text) => [{ type: 'text', text }] },
      async execute(args, exec) { exec.signal.throwIfAborted(); try { return await run(args, exec) } catch { return invalid() } },
    })); names.push(name)
  }
  tool('solver_list', 'List the ordinary entries in one worktree directory; omit path for its root.', { path: { type: 'string' } }, ({ path }) => {
    const dir = path ? resolveFile(cwd, path) : cwd
    if (!lstatSync(dir).isDirectory()) return invalid()
    return readdirSync(dir, { withFileTypes: true }).filter(d => !hidden(d.name) && (d.isDirectory() || d.isFile())).slice(0, 1000).map(d => d.name + (d.isDirectory() ? '/' : '')).join('\n')
  })
  tool('solver_read', 'Read a relative UTF-8 worktree file (128 KiB maximum).', { path: string }, ({ path }) => accessFile(resolveFile(cwd, path)))
  tool('solver_guide', 'Read a bundled Pstack reference relative to its skill directory.', { path: string }, ({ path }) => accessFile(resolveFile(skillRoot, path)))
  if (role === 'writer') tool('solver_write', 'Create or replace an ordinary UTF-8 worktree file in an existing directory.', { path: string, text: string }, ({ path, text }) => {
    const result = accessFile(resolveFile(cwd, path), text); onWrite(path); return result
  })
  if (role === 'writer' && checks.length) tool('solver_check', 'Run a frozen check by its delegated ID on the current files; reports exit code only.', { id: string }, async ({ id }, { signal }) => {
    const check = checks.find(c => c.id === id)
    if (!check) return invalid()
    const code = await runCheck(check, cwd, signal)
    return code === null ? 'Check could not run.' : `exit ${code}`
  })
  return names
}
