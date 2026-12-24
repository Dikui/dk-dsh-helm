import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

// Call the *parent's* tools, not a Host shell/file reader. Guards, sandbox and
// user approvals still apply. Missing/conditional/PTC-only tools fail closed.
async function call(ctx, agent, signal, name, args) {
  signal.throwIfAborted();
  const id = randomUUID();
  const batch = await ctx.tools.execute({ agent, signal, calls: [
    { id, type: 'tool-call', name, arguments: JSON.stringify(args) },
  ] });
  const item = batch.results.find(x => x.callId === id)?.result;
  if (!item || item.isError) throw new Error(`${name}: ${item?.content?.find(b => b.type === 'text')?.text ?? 'tool unavailable'}`);
  return item;
}

function resolveShellTool(ctx, agent, explicit) {
  if (explicit === 'bash' || explicit === 'pwsh') return explicit;
  try {
    if (typeof ctx.tools?.get === 'function') {
      if (ctx.tools.get('bash', agent) !== undefined) return 'bash';
      if (ctx.tools.get('pwsh', agent) !== undefined) return 'pwsh';
    }
  } catch {
    // Fall back to the platform default when no lookup helper is stubbed.
  }
  return process.platform === 'win32' ? 'pwsh' : 'bash';
}

async function captureGitSnapshot(cwd, signal) {
  try {
    const opts = { cwd, encoding: 'utf8', timeout: 5000, maxBuffer: 512 * 1024, signal };
    const prefix = (await execFileAsync('git', ['--no-optional-locks', 'rev-parse', '--show-prefix'], opts)).stdout.trim();
    const statusOut = (await execFileAsync('git', ['--no-optional-locks', 'status', '--porcelain=v1', '-uall', '--', '.'], opts)).stdout;
    const changedFiles = [];
    const relativeLines = [];
    for (const rawLine of statusOut.split(/\r?\n/u)) {
      if (rawLine.length < 4) continue;
      const status = rawLine.slice(0, 2);
      let rel = rawLine.slice(3).trim();
      if (rel.includes(' -> ')) rel = rel.split(' -> ').at(-1).trim();
      if (rel.startsWith('"') && rel.endsWith('"')) rel = rel.slice(1, -1);
      if (prefix && rel.startsWith(prefix)) rel = rel.slice(prefix.length);
      else if (prefix) continue;
      if (!rel || path.isAbsolute(rel) || rel.split(/[\\/]/u).includes('..')) continue;
      relativeLines.push(`${status} ${rel}`);
      if (!status.includes('D') && !changedFiles.includes(rel) && changedFiles.length < 4) {
        changedFiles.push(rel);
      }
    }
    let diffText = '';
    try {
      diffText = (await execFileAsync('git', ['--no-optional-locks', 'diff', 'HEAD', '--relative', '--unified=3', '--', '.'], opts)).stdout;
    } catch {
      diffText = (await execFileAsync('git', ['--no-optional-locks', 'diff', '--relative', '--unified=3', '--', '.'], opts)).stdout;
    }
    return {
      status: relativeLines.join('\n').slice(0, 2000),
      diff: diffText.slice(0, 12000),
      diffClipped: diffText.length > 12000,
      changedFiles,
    };
  } catch {
    return null;
  }
}

export async function collectEvidence(ctx, agent, { cwd, files = [], command = '', shellTool }, signal) {
  const root = await ctx.fs.resolve(cwd, { signal });
  let check = null;
  if (command) {
    const shell = resolveShellTool(ctx, agent, shellTool);
    const checkResult = await call(ctx, agent, signal, shell, { description: 'Run the user-specified Boost acceptance check', command, workdir: cwd, timeoutMs: 120000 });
    const value = checkResult.value;
    if (value?.kind !== 'foreground') {
      const job = value?.jobId;
      if (job) {
        // A deployment may promote slow foreground calls. Do not orphan ongoing checks silently.
        await call(ctx, agent, AbortSignal.timeout(10000), 'job_kill', { job_id: job, reason: 'Boost requires a completed foreground check' })
          .catch(e => { throw new Error(`Check incomplete; inspect job ${job}: ${e.message}`); });
      }
      throw new Error(`Check did not finish in the foreground${job ? `; stop requested for job ${job}` : ''}`);
    }
    if (!Number.isInteger(value.exitCode) || value.signal || value.aborted || value.stopped !== undefined || value.timedOut || value.sandbox?.denied || value.sandbox?.runnerFailed) {
      throw new Error('Check did not produce a usable exit status (interrupted, timed out, or sandbox denied)');
    }
    const tail = (s = '') => s.slice(-4000);
    check = {
      command,
      exitCode: value.exitCode,
      stdout: tail(value.stdout.text),
      stderr: tail(value.stderr.text),
      truncated: Boolean(value.stdout.truncated || value.stderr.truncated || value.stdout.text.length > 4000 || value.stderr.text.length > 4000),
    };
  }

  const git = files.length === 0 ? await captureGitSnapshot(cwd, signal) : null;
  const candidateFiles = files.length > 0 ? files : (git?.changedFiles ?? []);
  const explicitFiles = files.length > 0;
  const snapshots = [];

  for (const file of candidateFiles) {
    try {
      const target = await ctx.fs.resolve(file, { cwd, signal });
      if (!ctx.fs.contains(root, target) || path.isAbsolute(file) || file.split(/[\\/]/u).includes('..')) {
        if (explicitFiles) throw new Error(`Evidence outside workspace: ${file}`);
        continue;
      }
      const result = await call(ctx, agent, signal, 'read', { file_path: ctx.fs.processPath(target), limit: 400 });
      const text = result.content.filter(b => b.type === 'text').map(b => b.text).join('\n');
      if (!text.trim()) {
        if (explicitFiles) throw new Error(`No readable evidence from ${file}`);
        continue;
      }
      snapshots.push({ file, text: text.slice(0, 12000), clipped: text.length > 12000 });
    } catch (err) {
      if (explicitFiles) throw err;
    }
  }

  return {
    check,
    files: snapshots,
    ...(git && (git.status || git.diff) ? { git: { status: git.status, diff: git.diff, clipped: git.diffClipped } } : {}),
  };
}
