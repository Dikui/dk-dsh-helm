import { runBoost } from './src/protocol.js';
import { armReveal } from './src/reveal.js';
import { parseRequest, usage } from './src/request.js';
import { runChild } from './src/child.js';
import { collectEvidence } from './src/evidence.js';

export const name = 'dk-boost-command';
export const inject = ['commands', 'subagents', 'workingDirectory', 'fs', 'tools'];

function summarizeCheck(check) {
  if (!check) return 'Acceptance command: none specified (codebase & blind-review verification)';
  const { command, exitCode, stdout, stderr, truncated } = check;
  return [`Acceptance command ${exitCode === 0 ? 'passed (review separately below)' : 'FAILED'} (exit ${exitCode}): ${command}`,
    ...(exitCode !== 0 ? [stdout && `stdout:\n${stdout}`, stderr && `stderr:\n${stderr}`, truncated && '[check output truncated]'].filter(Boolean) : [])].join('\n');
}

function summarizeSampled(evidence, requestedFiles) {
  const names = (evidence?.files ?? []).map(f => f.file);
  if (names.length > 0) return `Files sampled: ${names.join(', ')}`;
  if (requestedFiles.length > 0) return `Files sampled: ${requestedFiles.join(', ')}`;
  if (evidence?.git?.diff) return 'Files sampled: git diff HEAD (reviewer also has read/glob/grep)';
  return 'Files sampled: workspace read-only exploration (read/glob/grep)';
}

function needsImprovementRound(evidence, finalVerdict) {
  if (evidence?.check && evidence.check.exitCode !== 0) return true;
  return /\bVERDICT\s*:\s*(?:REVISE|FAIL)\b/iu.test(finalVerdict);
}

function buildImprovementAddendum(round1, evidence1) {
  const parts = [
    '',
    '---',
    'Phase 2 Improvement Pass (address the concrete failures below directly in the workspace, re-verify, and report what changed):',
  ];
  if (evidence1?.check && evidence1.check.exitCode !== 0) {
    parts.push(`Acceptance check failed (exit ${evidence1.check.exitCode}): ${evidence1.check.command}`);
    if (evidence1.check.stderr) parts.push(`stderr:\n${evidence1.check.stderr.slice(-2000)}`);
    if (evidence1.check.stdout) parts.push(`stdout:\n${evidence1.check.stdout.slice(-2000)}`);
  }
  parts.push(`Independent blind verdict:\n${round1.initialVerdict.slice(0, 2500)}`);
  parts.push(`Independent reviewer comparison:\n${round1.finalVerdict.slice(0, 3500)}`);
  return parts.join('\n\n');
}

export function apply(ctx) {
  const lifecycle = new AbortController(), busy = new Set(), pending = new Set();
  ctx.effect(() => async () => {
    lifecycle.abort(new Error('Boost unloaded'));
    await Promise.allSettled([...pending]);
  });
  ctx.commands.register({ definitionId: '@local/dk-dsh-boost', name: 'boost',
    description: 'Deep execution + independent blind codebase review + automatic improvement pass (/boost <task>).',
    input: { hint: '<task> [↵ @file <source>] [↵ @check <command>]' },
    handler(invocation) {
      const op = execute(invocation);
      pending.add(op);
      return op.finally(() => pending.delete(op));
    } });

  async function execute({ agent, rawInput, signal: requestSignal }) {
    if (['', '--help', '-h', 'help'].includes(rawInput.trim())) return { kind: 'success', text: usage };
    const signal = AbortSignal.any([lifecycle.signal, requestSignal]);
    let key, evidence;
    const phases = new Set();
    const track = promise => { phases.add(promise); return promise; };
    try {
      const spec = parseRequest(rawInput);
      signal.throwIfAborted();
      if (ctx.subagents.rootOf(agent) !== agent) throw new Error('Start /boost from a root session.');
      const cwd = await ctx.workingDirectory.ensure(agent, signal);
      const target = await ctx.fs.resolve(cwd, { signal });
      if (busy.has(target.targetKey)) throw new Error('Another Boost run owns this workspace.');
      key = target.targetKey; busy.add(key);
      const child = (role, prompt, arm) => track(runChild(ctx, { role, parent: agent, cwd, prompt, signal, arm }));
      const shellTool = parentToolAvailable(ctx, 'bash', agent) ? 'bash' : parentToolAvailable(ctx, 'pwsh', agent) ? 'pwsh' : undefined;
      if (spec.command && !shellTool) throw new Error('Parent preset must allow the native bash or pwsh tool to run @check.');
      if (!parentToolAvailable(ctx, 'read', agent)) throw new Error('Parent preset must allow the native read tool.');

      const workerGuidance = [
        'Work in the shared workspace. Use your allowed local tools to carry out the requested task (implementing and testing code changes, or staying read-only if the user asked purely for root-cause investigation).',
        spec.files.length > 0 ? `The review will sample: ${JSON.stringify(spec.files)} (and can inspect any workspace file read-only).` : 'The reviewer can inspect your workspace diff and read any workspace file.',
        spec.command ? `The human's acceptance check is: ${JSON.stringify(spec.command)}.` : 'Run relevant local checks if available and cite exact outputs.',
      ].join(' ');

      const runPass = (workerExtra = '') => runBoost({
        task: spec.task,
        signal,
        runWorker: prompt => child('worker', `${prompt}\n${workerGuidance}${workerExtra}`),
        getEvidence: () => track(collectEvidence(ctx, agent, { ...spec, cwd, shellTool }, signal).then(result => { evidence = result; return JSON.stringify(result); })),
        runReviewer: (prompt, reveal) => child('reviewer', prompt, id => armReveal(id, reveal)),
      });

      let res = await runPass();
      let roundsRun = 1;
      let round1Summary = null;

      if (spec.maxRounds > 1 && needsImprovementRound(evidence, res.finalVerdict)) {
        const evidence1 = evidence;
        const round1 = res;
        round1Summary = [
          `Round 1 triggered Phase-2 improvement pass (${evidence1?.check && evidence1.check.exitCode !== 0 ? `@check exited ${evidence1.check.exitCode}` : 'reviewer requested revision'}).`,
          `Round 1 blind verdict: ${round1.initialVerdict}`,
        ].join('\n');
        res = await runPass(buildImprovementAddendum(round1, evidence1));
        roundsRun = 2;
      }

      const checkFailed = Boolean(evidence?.check && evidence.check.exitCode !== 0);
      const reviewerFailed = /\bVERDICT\s*:\s*(?:REVISE|FAIL)\b/iu.test(res.finalVerdict);
      return {
        kind: !checkFailed && !reviewerFailed ? 'success' : 'error',
        text: [
          roundsRun > 1 && `Boost completed ${roundsRun} rounds (initial execution -> blind review -> improvement pass -> final verification).`,
          round1Summary,
          summarizeCheck(evidence?.check),
          summarizeSampled(evidence, spec.files),
          `Initial verdict (before worker report was revealed)\n${res.initialVerdict}`,
          `Final comparison\n${res.finalVerdict}`,
          `Worker report (disclosed only after initial verdict)\n${res.workerReport}`,
        ].filter(Boolean).join('\n\n'),
      };
    } catch (error) {
      const lockedInitialVerdict = typeof error?.initialVerdict === 'string' && error.initialVerdict.length > 0
        ? error.initialVerdict : undefined;
      const lockedHeading = error?.deliveryConfirmed === true
        ? 'Initial verdict (locked; the run failed before producing a final comparison)'
        : 'Initial verdict (locked; delivery of the worker report was not confirmed)';
      return { kind: 'error', text: [`Boost ${signal.aborted ? 'cancelled' : 'did not complete'}: ${error instanceof Error ? error.message : String(error)}`,
        lockedInitialVerdict && `${lockedHeading}\n${lockedInitialVerdict}`,
        lockedInitialVerdict && 'The comparison is incomplete. No final comparison was produced.',
        evidence?.check && summarizeCheck(evidence.check), 'No automatic rollback. Check the workspace diff before retrying.'].filter(Boolean).join('\n\n') };
    } finally {
      await Promise.allSettled([...phases]);
      if (key !== undefined) busy.delete(key);
    }
  }
}

function parentToolAvailable(ctx, name, agent) {
  try {
    return ctx.tools.get(name, agent) !== undefined;
  } catch {
    return false;
  }
}
