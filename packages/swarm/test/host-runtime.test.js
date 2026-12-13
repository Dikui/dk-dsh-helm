// Installed-runtime integration for the Swarm Host: real Cordis command/tool
// registry, real JSON storage, a scripted native child, and one failed wake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { enqueueMailbox, readMailboxAck } from '../src/external-bridge.js';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as plugin from '../index.js';

const runtime = process.env.DSH_TEST_RUNTIME;
const tick = () => new Promise(resolve => setImmediate(resolve));
const postedSeq = result => Number(/seq (\d+)/.exec(result.text)[1]);

test('installed runtime: gated Swarm commands and tools, durable cursors and replay-safe external delivery', { skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed resolver manifest' }, async () => {
  const require = createRequire(runtime);
  const { Context } = require('@deepseek-ai/cordis');
  const temp = await mkdtemp(path.join(tmpdir(), 'dk-swarm-host-'));
  const signal = new AbortController().signal;
  let sends = [], childTask = null, releaseGate;
  const child = { read: null, reply: null };

  async function boot() {
    const ctx = new Context(), fibers = [], agents = new Map();
    // The installed CommandRuntime does not drive a model by itself. Record exactly
    // what the plugin hands the root inbox; the scripted worker uses the real tool registry below.
    // dsh-session-data's assembleContextFor() reads the session's view (header + event snapshot);
    // the minimal fake session therefore exposes a readonly view with no events.
    const sessionView = { header: { id: 'root-1' }, seq: 0, inheritedEventCount: 0,
      snapshotEvents: () => [], eventAt: () => undefined };
    const rootSession = { append() {}, readonlyView: () => sessionView };
    const root = { id: 'root-1', status: 'idle', session: rootSession, steers: [], turns: [],
      inbox: { hasPending: false, remove: () => false }, runMaintenance: fn => fn(signal),
      followup(message) { this.turns.push(message); }, steer(message) { this.steers.push(message); } };
    agents.set(root.id, root);
    const children = new Map();
    let resolveParked, resolveWoke;
    const parked = new Promise(resolve => { resolveParked = resolve; });
    const woke = new Promise(resolve => { resolveWoke = resolve; });
    let gate;
    const gateReady = new Promise(resolve => { gate = resolve; });
    releaseGate = gate;

    const subagents = {
      rootOf: agent => agent.id === root.id ? root : (children.get(agent.id)?.root ?? root),
      resolveMaxDepth: () => 1,
      async startActivation(spec) {
        const agent = { id: spec.childId };
        children.set(agent.id, { root });
        childTask = (async () => {
          await gateReady;
          assert.equal(await promptText(agent), await promptText({ id: 'unrelated-session' }), 'workers do not inherit the root coordinator policy');
          assert.deepEqual(await toolNames(agent), ['post_message', 'read_board', 'swarm_wait']);
          const denied = await invoke(agent, 'swarm', { action: 'status' });
          assert.equal(denied.isError, true);
          assert.equal(denied.error.info.code, 'UNKNOWN_TOOL');
          const park = await invoke(agent, 'swarm_wait', {});
          assert.equal(park.value.ok, true);
          assert.equal(park.value.waiting, true);
          resolveParked();
          await woke;
          child.read = (await invoke(agent, 'read_board', {})).value;
          child.reply = (await invoke(agent, 'post_message', { text: '@lead result ready' })).value;
        })();
        return { childId: spec.childId, dispose: async () => {}, result: childTask.then(() => ({ stopReason: 'completed', output: [] })) };
      },
      async sendMessage(_root, sessionId, content) {
        const text = content?.[0]?.text ?? '';
        if (sends.length === 0) {
          sends.push({ sessionId, text, error: 'scripted delivery lost' });
          throw new Error('scripted delivery lost');
        }
        sends.push({ sessionId, text, error: null });
        resolveWoke();
        return { delivered: true };
      },
      async interrupt() {},
    };
    const provide = (key, value) => { ctx.provide(key); ctx.set(key, value); };
    const { assembleContextFor } = require('@deepseek-ai/dsh-agent');
    // Synthetic agents in these assertions have no session of their own; borrow the root's view so the
    // request has the session cell the prompt assembler expects.
    const withSession = agent => agent.session === undefined ? { ...agent, session: rootSession } : agent
    const promptText = async agent => (await ctx.systemPrompt.assemble(assembleContextFor(withSession(agent), signal)))
      .sections.map(section => section.text).join('\n');
    provide('subagents', subagents);
    provide('agentPresets', { presetForSession: session => session === root.session ? 'swarm' : 'standard' });
    provide('workingDirectory', { ensure: async () => process.cwd(), get: () => process.cwd() });
    provide('agents', { get: id => agents.get(id), list: () => [...agents.values()] });
    try {
      fibers.push(ctx.plugin(require('@deepseek-ai/dsh-storage').default)); await tick();
      fibers.push(ctx.plugin(require('@deepseek-ai/dsh-storage-json'), { root: temp })); await tick();
      fibers.push(ctx.plugin(require('@deepseek-ai/dsh-storage-domain'), { backend: 'json' })); await tick();
      fibers.push(ctx.plugin(require('@deepseek-ai/dsh-session-data').SessionDataService)); await tick();
      fibers.push(ctx.plugin(require('@deepseek-ai/dsh-session-projection').SessionProjectionRegistry)); await tick();
      fibers.push(ctx.plugin(require('@deepseek-ai/dsh-system-prompt').SystemPrompt)); await tick();
      fibers.push(ctx.plugin(require('@deepseek-ai/dsh-commands').CommandRuntime));
      fibers.push(ctx.plugin(require('@deepseek-ai/dsh-tools').default)); await tick();
      fibers.push(ctx.plugin(require('@deepseek-ai/dsh-tool-registry-native'))); await tick();
      fibers.push(await ctx.plugin(plugin));
    } catch (error) {
      for (const fiber of fibers.reverse()) await fiber.dispose().catch(() => {});
      throw error;
    }
    const toolNames = async agent => ctx.tools.getAll(agent).map(definition => definition.name).sort();
    const invoke = async (agent, name, args = {}) => {
      const batch = await ctx.tools.execute({ agent, signal, calls: [{ type: 'tool-call', id: 'test', name, arguments: JSON.stringify(args) }] });
      return batch.results[0].result;
    };
    const command = async (agent, line) => {
      const settled = await ctx.commands.execute(agent, line, [], signal);
      assert.ok(settled, `command resolved: ${line}`);
      return settled.result;
    };
    return {
      ctx, root, command, invoke, toolNames, promptText, parked,
      async close() { for (const fiber of fibers.reverse()) await fiber.dispose(); },
    };
  }

  let runtimeCtx = null;
  try {
    runtimeCtx = await boot();
    let { root, command, invoke, toolNames, parked, close } = runtimeCtx;
    assert.deepEqual(await toolNames(root), []);
    assert.deepEqual(await toolNames({ id: 'stranger' }), []);
    const denied = await invoke({ id: 'stranger' }, 'post_message', { text: 'nope' });
    assert.equal(denied.isError, true);
    assert.equal(denied.error.info.code, 'UNKNOWN_TOOL');

    const objective = '核对库存 SKU-XyZ，分别检查输入与输出';
    const ordinaryPrompt = await runtimeCtx.promptText(root);
    assert.equal((await command(root, `/swarm ${objective}`)).kind, 'error', 'slash input is not a task launcher');
    const { agentEvents } = require('@deepseek-ai/dsh-agent');
    const events = agentEvents(runtimeCtx.ctx, root);
    const message = { id: randomUUID(), role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: objective }] };
    const messages = [message];
    // Match the loop: claim before tool assembly, accept input in pre-step, then execute through the real registry.
    events.emit('agent/inbox/claimed', { message, turn: 1 });
    assert.deepEqual(await toolNames(root), ['swarm']);
    const routingPrompt = await runtimeCtx.promptText(root);
    assert.notEqual(routingPrompt, ordinaryPrompt);
    assert.match(routingPrompt, /(?:yourself|directly)[^.]*by default|by default[^.]*(?:yourself|directly)/i);
    assert.match(routingPrompt, /action\s+start/i, 'offer an explicit way to start when teamwork is appropriate');
    assert.ok(!routingPrompt.includes(objective), 'the claimed brief stays in user input');
    const decision = await events.waterfall('agent/pre-step',
      { messages, turn: 1, step: 1, signal }, async () => ({ kind: 'enter', messages }));
    assert.deepEqual(decision.messages, messages);
    assert.equal((await command(root, '/swarm view')).kind, 'error', 'accepted input alone does not create a board');
    const started = await invoke(root, 'swarm', { action: 'start' });
    assert.equal(started.value?.ok, true, JSON.stringify(started));
    assert.deepEqual(root.turns, [], 'a model start uses the accepted input, not a synthetic kickoff');
    const leadPrompt = await runtimeCtx.promptText(root);
    assert.notEqual(leadPrompt, routingPrompt, 'starting the run replaces the optional routing policy with coordination');
    assert.notEqual(leadPrompt, ordinaryPrompt, 'the root receives a distinct coordinator role');
    assert.match(leadPrompt, /coordinat|orchestrat/i);
    assert.match(leadPrompt, /board post.*(?:sequence|number)/i, 'text-only evidence has a review path that does not require writing files');
    assert.ok(!leadPrompt.includes(objective), 'the user task is not a system instruction');
    assert.equal(await runtimeCtx.promptText({ id: 'stranger' }), ordinaryPrompt);
    const taskView = JSON.parse((await command(root, '/swarm view')).text);
    assert.equal(taskView.currentTask, objective, 'inspect the requested goal even before any member joins');
    assert.deepEqual(await toolNames(root), ['swarm']);
    // Optional capabilities never turn a missing sandbox/route into shared or inherited dispatch.
    assert.equal((await command(root, '/swarm add blocked --worktree -- do not spawn')).kind, 'error');
    const deniedRoute = await invoke(root, 'swarm', { action: 'add', name: 'blocked', prompt: 'do not spawn', modelRoute: { provider: 'unavailable', model: 'm' } });
    assert.equal(deniedRoute.value.ok, false);
    const wallet = await command(root, '/swarm quota');
    assert.equal(wallet.kind, 'success', wallet.text);
    assert.equal(JSON.parse(wallet.text).supported, false);
    const kickoff = postedSeq(await command(root, '/swarm post Kickoff for the team'));
    const added = await invoke(root, 'swarm', { action: 'add', name: 'worker-1', prompt: '只读检查 SKU 输入，并报告证据' });
    assert.equal(added.value.ok, true, JSON.stringify(added.value));
    releaseGate();
    assert.deepEqual(await toolNames(root), ['post_message', 'read_board', 'swarm', 'swarm_delivery', 'swarm_wait']);
    await parked;
    assert.equal((await invoke(root, 'read_board', {})).value.lastReadSeq, kickoff);
    assert.equal((await invoke(root, 'swarm_wait', {})).value.waiting, true);

    const failed = await command(root, '/swarm post @worker-1 first attempt');
    assert.equal(failed.kind, 'success');
    const failedSeq = postedSeq(failed);
    assert.equal(sends.length, 1);
    assert.equal(sends[0].error, 'scripted delivery lost');
    const retried = postedSeq(await command(root, '/swarm post @worker-1 retry after failure'));
    assert.equal(sends.length, 2);
    assert.equal(sends[1].error, null);
    assert.match(sends[1].text, new RegExp(`seq ${retried}`));
    assert.match(sends[1].text, /You were mentioned/);

    await childTask;
    assert.equal(child.read.ok, true);
    assert.deepEqual(child.read.messages.map(message => message.seq), [failedSeq, retried]);
    assert.match(child.read.messages[0].text, /first attempt/);
    assert.equal(child.read.lastReadSeq, retried);
    const replySeq = child.reply.seq;
    assert.equal(root.steers.length, 1);
    assert.match(root.steers[0].content[0].text, /You were mentioned/);
    assert.match(root.steers[0].content[0].text, new RegExp(`seq ${replySeq}`));

    const view = JSON.parse((await command(root, '/swarm view')).text);
    assert.equal(view.seq, replySeq);
    assert.equal(view.members.find(member => member.name === 'worker-1').lastSeq, retried);
    assert.equal(view.members.find(member => member.name === 'lead').lastSeq, kickoff);
    let seat, request, envelope;
    if (process.platform !== 'win32') {
      const base = path.join(await realpath(temp), 'remote-seats');
      await mkdir(base, { mode: 0o700 });
      seat = JSON.parse((await command(root, `/swarm external add remote "${base}"`)).text).mailbox;
      assert.equal((await command(root, '/swarm assign checks remote "report" "include evidence"')).kind, 'success');
      request = randomUUID();
      envelope = { op: 'submit', taskId: 'checks', artifactVersion: 'v1', artifactPath: 'report.md' };
      await enqueueMailbox(seat, envelope, request);
      assert.equal((await command(root, '/swarm external sync remote')).kind, 'success');
      // The seat loses the disk ACK; the board transaction must survive host teardown.
      await writeFile(path.join(seat, 'acks.json'), '[]');
    }
    await close();
    runtimeCtx = null;

    runtimeCtx = await boot();
    ({ command, invoke, root, close } = runtimeCtx);
    if (seat) {
      await enqueueMailbox(seat, envelope, request);
      assert.equal((await command(root, '/swarm external sync remote')).kind, 'success');
      assert.deepEqual(await readMailboxAck(seat, request), { id: request, ok: true, seq: 1 });
      const { delivery } = JSON.parse((await command(root, '/swarm deliveries checks')).text);
      assert.equal(delivery.submission.seq, 1);
      assert.equal(delivery.status, 'submitted');
    }
    const reopened = JSON.parse((await command(root, '/swarm view')).text);
    assert.equal(reopened.seq, replySeq);
    assert.equal(reopened.messages.at(-1).text, '@lead result ready');
    assert.equal(reopened.members.find(member => member.name === 'worker-1').lastSeq, retried);
    // A native post-execute policy may withhold the page even though the tool
    // body succeeded. Neither refusal nor a successful rewrite counts as read.
    for (const kind of ['block', 'accept']) {
      const withheld = [{ type: 'text', text: 'Board page withheld by policy' }];
      const off = runtimeCtx.ctx.on('tools/post-execute', (exec, _result, next) =>
        exec.name !== 'read_board' ? next() : kind === 'block'
          ? { kind, feedback: withheld } : { kind, content: withheld });
      try {
        const altered = await invoke(root, 'read_board', {});
        assert.equal(altered.isError, kind === 'block');
        assert.match(altered.content[0].text, /withheld by policy/);
        const snapshot = JSON.parse((await command(root, '/swarm view')).text);
        assert.equal(snapshot.members.find(member => member.name === 'lead').lastSeq, kickoff);
      } finally { off(); }
    }
    const read = (await invoke(root, 'read_board', {})).value;
    assert.deepEqual(read.messages.map(message => message.seq), [failedSeq, retried, replySeq]);
    assert.equal(read.lastReadSeq, replySeq);
    assert.deepEqual((await invoke(root, 'read_board', {})).value.messages, []);
    assert.match(await runtimeCtx.promptText(root), /coordinat|orchestrat/i);
    const finished = await command(root, '/swarm finish');
    assert.equal(finished.kind, 'success', finished.text);
    assert.equal(await runtimeCtx.promptText(root), ordinaryPrompt);
    assert.deepEqual(await runtimeCtx.toolNames(root), []);
    assert.equal(JSON.parse((await command(root, '/swarm view')).text).seq, replySeq);
  } finally {
    if (runtimeCtx) await runtimeCtx.close().catch(() => {});
    if (path.dirname(temp) !== path.resolve(tmpdir()) || !path.basename(temp).startsWith('dk-swarm-host-')) throw Error('unexpected temporary root');
    await rm(temp, { recursive: true, force: true });
  }
});
