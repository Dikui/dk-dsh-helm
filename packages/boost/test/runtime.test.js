// Installed-runtime check for /boost: single-pass blind-reveal security matrix
// (the reviewer role is created through the shared role runtime, exposing only
// read/glob/grep plus boost_reveal), natural /boost <task> investigation runs,
// and automatic Phase-2 improvement pass recovery.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as plugin from '../index.js';

const runtime = process.env.BOOST_TEST_RUNTIME || process.env.DSH_TEST_RUNTIME;
const repo = fileURLToPath(new URL('../', import.meta.url));
const tick = () => new Promise(resolve => setImmediate(resolve));

test('installed DSH runtime: read-only reviewer exploration, blind reveal delivery gates, natural /boost, and automatic improvement pass', { skip: !runtime && 'Set BOOST_TEST_RUNTIME or DSH_TEST_RUNTIME to the DSH package resolver manifest' }, async () => {
  const require = createRequire(runtime);
  const { Context } = require('@deepseek-ai/cordis');
  const ctx = new Context();
  function provide(key, value) { ctx.provide(key); ctx.set(key, value); }
  provide('systemPrompt', { tools() {}, section() {} });
  const logs = [], parent = {id:'root',session:{append(...args){logs.push(args);}}};
  const marker = 'impl-report: all boundary cases covered';
  const events = [];
  let mode = 'negative';
  let postExecute = 'pass';
  let reviewerFailure = false;
  let workerRound = 0;
  let checkShouldPassOnRound2 = false;
  const signal = new AbortController().signal;
  function invoke(agent, name, args) {
    return ctx.tools.execute({agent, signal, calls:[{type:'tool-call',id:'test',name,arguments:JSON.stringify(args)}]})
      .then(batch => batch.results[0].result);
  }
  const command = 'node fixtures/check-boundary.mjs';
  const { createScope } = require('@deepseek-ai/dsh-scope');
  const scopes = [];
  // Real DSH tools registry plus the shared role runtime (installed by the
  // plugin) create each child as a scoped agent with a real agent/created event.
  provide('subagents', { rootOf: a => a, resolveMaxDepth: () => 1, async startActivation(spec) {
    const handle = { dispose: async () => {} };
    assert.equal(spec.parent, parent); assert.equal(spec.provider, 'spawn'); assert.equal(spec.delivery, 'caller');
    assert.equal(spec.cwd, repo);
    assert.equal(spec.agentPreset, undefined, 'boost children are plain subagents, not agent presets');
    const role = spec.label.replace(/^Boost /u, '');
    assert.ok(role === 'worker' || role === 'reviewer', spec.label);
    const agent = { id: spec.childId };
    const scope = createScope(ctx, agent);
    scopes.push(scope);
    agent.ctx = scope.ctx;
    // DSH fires agent/created asynchronously; the role boundary must mount
    // before startActivation returns handle, but the prompt's first step can
    // run concurrently.
    let mounted = false;
    const ready = ctx.serial('agent/created', { agent }).then(() => {
      mounted = true;
      if (role === 'worker') assert.notEqual(ctx.tools.get('write', agent), undefined);
      if (role === 'reviewer') assert.equal(ctx.tools.get('write', agent), undefined);
    });
    const marker = 'impl-report: all boundary cases covered';
    const task = async () => {
      await ready;
      events.push(role);
      if (role === 'worker') {
        workerRound += 1;
        if (workerRound === 2) assert.match(spec.prompt[0].text, /Phase 2 Improvement Pass/);
        return workerRound === 2 ? 'impl-report-r2: fixed negative boundary' : marker;
      }
      const packet = spec.prompt[0].text;
      assert.doesNotMatch(packet, /impl-report:/);
      // Reviewer CAN inspect workspace files read-only via `read`, while `write` and `bash` remain strictly blocked!
      const readRes = await invoke(agent, 'read', { file_path: path.resolve(repo, 'fixtures/boundary.mjs') });
      assert.equal(readRes.isError, false, 'reviewer has read-only fs access');
      assert.equal((await invoke(agent, 'write', {})).isError, true, 'no reviewer write access');
      assert.equal((await invoke(agent, 'bash', {})).isError, true, 'no reviewer shell access');
      if (mode === 'no-reveal') return 'unsupported final answer';
      const passingNow = mode === 'investigate' || (checkShouldPassOnRound2 && workerRound >= 2);
      const res = await invoke(agent,'boost_reveal',{initialVerdict: passingNow ? 'Verified clean.' : 'Boundary fails at -1.'});
      if (postExecute === 'block') {
        assert.equal(res.isError, true, JSON.stringify(res));
        assert.match(res.content[0].text, /blocked by post-execute policy/);
        if (reviewerFailure) throw new Error('reviewer stopped after the blocked reveal');
        return 'The report was blocked; I cannot compare.';
      }
      if (postExecute === 'replace') {
        assert.equal(res.isError, false, JSON.stringify(res));
        assert.equal(res.value, marker, 'canonical value survives content replacement');
        assert.equal(res.content[0].text, 'policy summary instead of the worker report');
        return 'The report was replaced; I cannot compare.';
      }
      assert.equal(res.value, workerRound === 2 ? 'impl-report-r2: fixed negative boundary' : marker, JSON.stringify(res));
      assert.equal((await invoke(agent,'boost_reveal',{initialVerdict:'overwrite'})).isError, true);
      if (reviewerFailure) throw new Error('reviewer stopped after reading the report');
      return passingNow
        ? 'Confirmed fix across negative and positive boundaries.\nVERDICT: PASS'
        : 'Disagree: the real negative boundary test failed.\nVERDICT: REVISE';
    };
    handle.childId = spec.childId;
    let finish;
    handle.result = new Promise(resolve => { finish = resolve; });
    await ready;
    task().then(
      text => finish({ stopReason: 'completed', output: [{ type: 'text', text }] }),
      error => finish({ stopReason: 'error', diagnostic: error.message, output: [] }),
    );
    return handle;
  } });
  provide('workingDirectory',{ensure: async () => repo});
  provide('fs', { resolve: async (file,{cwd=repo}={}) => ({targetKey: await realpath(path.resolve(cwd,file))}), processPath:t=>t.targetKey,
    contains: (a,b)=>!path.relative(a.targetKey,b.targetKey).startsWith('..') });
  const fibers = [ctx.plugin(require('@deepseek-ai/dsh-commands').CommandRuntime),ctx.plugin(require('@deepseek-ai/dsh-tools').default)];
  try {
    await tick(); fibers.push(ctx.plugin(require('@deepseek-ai/dsh-tool-registry-native'))); await tick();
    function addTool(name, outputSchema, run) {
      ctx.tools.register({name, description:`Test ${name}`,parameters:{type:'object',additionalProperties:true},
        output:{schema:outputSchema,render:(_args,v)=>[{type:'text',text:typeof v==='string'? v : JSON.stringify(v)}]},execute:run});
    }
    addTool('bash',{type:'object',additionalProperties:true},async args=>{
      assert.equal(args.command, command); events.push('check');
      if (checkShouldPassOnRound2 && workerRound >= 2) {
        return {kind:'foreground',exitCode:0,stdout:{text:'all boundary tests passed'},stderr:{text:''}};
      }
      const proc=spawnSync(process.execPath,['fixtures/check-boundary.mjs'],{cwd:repo,encoding:'utf8',env:{...process.env,ELECTRON_RUN_AS_NODE:'1'}});
      assert.equal(proc.status,1,proc.stderr); assert.match(proc.stderr,/AssertionError/);
      return {kind:'foreground',exitCode:proc.status,stdout:{text:proc.stdout},stderr:{text:proc.stderr}};
    });
    addTool('read',{type:'string'},async args=>{
      assert.equal(args.file_path,path.resolve(repo,'fixtures/boundary.mjs'));return readFile(args.file_path,'utf8');
    });
    addTool('write',{type:'string'},async()=>'written');
    ctx.on('tools/post-execute', async (exec, result, next) => {
      if (exec.name !== 'boost_reveal' || postExecute === 'pass') return next();
      if (postExecute === 'block') return {kind:'block',feedback:[{type:'text',text:'blocked by post-execute policy'}]};
      if (postExecute === 'replace') return {kind:'accept',content:[{type:'text',text:'policy summary instead of the worker report'}]};
      return next();
    });
    fibers.push(ctx.plugin(plugin)); await tick();

    const help = await ctx.commands.execute(parent,'/boost help',[],signal);

    // 1. Single-pass failure & delivery gate matrix
    const singleLine=`/boost --single-pass Fix clamp\n@file fixtures/boundary.mjs\n@check ${command}`;
    async function runSingle() { workerRound=0; const {result}=await ctx.commands.execute(parent,singleLine,[],signal);return result; }
    const result=await runSingle();assert.deepEqual(events,['worker','check','reviewer'],result.text);
    assert.equal(result.kind,'error',result.text); assert.match(result.text,/exit 1/);assert.match(result.text,/Boundary fails at -1/);
    assert.match(result.text,/clamp\(-1, 9\) must be zero/);assert.match(result.text,/Disagree/);
    assert.match(result.text,/impl-report:/);assert.match(result.text,/Final comparison/);

    events.length=0;
    mode='no-reveal';assert.match((await runSingle()).text,/before a successful boost_reveal/);
    mode='negative';

    const incomplete = (outcome, deliveryFailure) => {
      assert.equal(outcome.kind,'error',outcome.text);
      assert.match(outcome.text, /worker report was not delivered/);
      assert.match(outcome.text, deliveryFailure);
      assert.match(outcome.text, /Initial verdict \(locked; delivery of the worker report was not confirmed\)/);
      assert.match(outcome.text, /Boundary fails at -1/);
      assert.match(outcome.text, /comparison is incomplete/i);
      assert.doesNotMatch(outcome.text, /Final comparison/);
      assert.doesNotMatch(outcome.text, /impl-report:/);
    };

    events.length=0; postExecute='block';
    incomplete(await runSingle(), /\(delivery: error-result\)/);
    assert.deepEqual(events,['worker','check','reviewer']);

    events.length=0; postExecute='replace';
    incomplete(await runSingle(), /\(delivery: content-mismatch\)/);
    assert.deepEqual(events,['worker','check','reviewer']);

    events.length=0; postExecute='block'; reviewerFailure=true;
    const crashed=await runSingle();
    assert.equal(crashed.kind,'error',crashed.text);
    assert.match(crashed.text,/reviewer stopped after the blocked reveal/);
    assert.match(crashed.text,/Initial verdict \(locked; delivery of the worker report was not confirmed\)/);
    assert.doesNotMatch(crashed.text,/Final comparison/);
    assert.deepEqual(events,['worker','check','reviewer']);
    reviewerFailure=false;

    events.length=0; postExecute='pass'; reviewerFailure=true;
    const deliveredCrash=await runSingle();
    assert.equal(deliveredCrash.kind,'error',deliveredCrash.text);
    assert.match(deliveredCrash.text,/reviewer stopped after reading the report/);
    assert.match(deliveredCrash.text,/Initial verdict \(locked; the run failed before producing a final comparison\)/);
    assert.doesNotMatch(deliveredCrash.text,/Final comparison/);
    assert.deepEqual(events,['worker','check','reviewer']);
    reviewerFailure=false;

    // 2. Default 2-round automatic Phase-2 improvement pass (Round 1 fails @check -> Improvement Worker fixes -> Round 2 passes!)
    events.length=0; workerRound=0; checkShouldPassOnRound2=true;
    const autoFixLine = `/boost Fix clamp\n@file fixtures/boundary.mjs\n@check ${command}`;
    const autoFixed = (await ctx.commands.execute(parent, autoFixLine, [], signal)).result;
    assert.equal(autoFixed.kind, 'success', autoFixed.text);
    assert.deepEqual(events, ['worker', 'check', 'reviewer', 'worker', 'check', 'reviewer']);
    assert.match(autoFixed.text, /Boost completed 2 rounds/);
    assert.match(autoFixed.text, /impl-report-r2: fixed negative boundary/);
    checkShouldPassOnRound2=false;

    // 3. Natural /boost <task> without @file or @check (DeepInvestigator mode) completes in 1 round when VERDICT: PASS
    events.length=0; workerRound=0; mode='investigate';
    const inv = (await ctx.commands.execute(parent, '/boost Investigate why negative values bypass clamp', [], signal)).result;
    assert.equal(inv.kind, 'success', inv.text);
    assert.deepEqual(events, ['worker', 'reviewer']);
    assert.match(inv.text, /Acceptance command: none specified/);
  } finally {
    for(const f of fibers.reverse()) await f.dispose();
    for(const s of scopes) await s.dispose();
  }
});
