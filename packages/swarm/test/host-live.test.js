// Swarm sidebar read-only RPC contract (small/spec, installed-runtime medium/spec).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { registerSwarmLive } from '../src/host-live.js';

const signal = new AbortController().signal;
const payload = { sessionId: 'root', cursor: null };
function fixtureState() {
  const board = { rootId: 'root', title: 'Local board', seq: 1, members: {
    root: { sessionId: 'root', name: 'lead', role: 'coordinator' },
    child: { sessionId: 'child', name: 'worker', role: 'worker' },
  } };
  // Replaces BoardState's exact root lookup and core visibility for this fixture.
  return { board: id => id === 'root' ? board : null, api: { visiblePosts: () => [{}] } };
}

// Simulate only Connection's already-admitted Peer boundary; the runtime test
// below exercises Host/Origin, signed cookies and actual channel disposal.
function harness({ host = '127.0.0.1', allowsRemoteAuthorities = false, state = fixtureState(), finish = () => assert.fail('unexpected finish'),
  resolveAgent = () => assert.fail('unexpected session resolution'), startTask = () => assert.fail('unexpected launch'), archivedSessionIds = [] } = {}) {
  const routes = new Map();
  let peer;
  const owner = { principal: { kind: 'owner' } };
  registerSwarmLive({ state, finish, startTask, ctx: { inject(_, apply) {
    apply({ webServer: { host }, connection: { browserPeer: owner, allowsRemoteAuthorities,
      admit: () => ({ peer }), fetch: { register(route) { routes.set(route.path, route.fetch); } } },
      sessionController: { resolveAgent }, workspaceRegistry: { archivedSessionIds } });
  } } });
  async function call(path, data, admitted = owner, abort = signal) {
    peer = admitted;
    const request = new Request(`http://localhost${path}`, { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), signal: abort });
    return (await routes.get(path)(request)).json();
  }
  return {
    read: (data = payload, ...rest) => call('/api/dk-swarm/liveView', data, ...rest),
    status: (data, ...rest) => call('/api/dk-swarm/status', data, ...rest),
    finish: (data, ...rest) => call('/api/dk-swarm/finish', data, ...rest),
    launch: (data, ...rest) => call('/api/dk-swarm/launch', data, ...rest),
  };
}

test('only the selected root receives its public view and can resume it', async () => {
  const { read } = harness();
  const initial = await read();
  assert.equal(initial.ok, true);
  const { kind, view, etag } = initial.value;
  assert.equal(kind, 'snapshot');
  assert.equal(view.title, 'Local board');
  assert.equal(view.members[0].unread, 1);
  const cursor = { etag, since: view.seq };
  assert.deepEqual(await read({ ...payload, cursor }), { ok: true, value: { kind: 'unchanged', etag } });
  for (const sessionId of ['child', 'unrelated', 'constructor']) {
    assert.deepEqual(await read({ sessionId, cursor }), { ok: true, value: { kind: 'empty' } });
  }
});

test('status reports only an explicitly running root, without reading posts or leaking board data', async () => {
  const board = { rootId: 'root', title: 'Private', enabled: true };
  const { status } = harness({ state: { board: id => id === 'root' ? board : null,
    api: { visiblePosts: () => assert.fail('status must not project the board') } } });
  const history = { ok: true, value: { running: false, hasBoard: true } };
  assert.deepEqual(await status({ sessionId: 'root' }), history, 'legacy switch alone is not a run');
  board.runStatus = 'running';
  board.runs = [{ awaitingKickoff: true }];
  assert.deepEqual(await status({ sessionId: 'root' }), { ok: true, value: { running: true, queued: true, hasBoard: true } });
  board.runs[0].awaitingKickoff = false;
  assert.deepEqual(await status({ sessionId: 'root' }), { ok: true, value: { running: true, hasBoard: true } });
  assert.deepEqual(await status({ sessionId: 'child' }), { ok: true, value: { running: false, hasBoard: false } });
  board.runStatus = 'finished';
  assert.deepEqual(await status({ sessionId: 'root' }), history);
});

test('LiveShare, API owners and remotely exposed Hosts cannot look up any board', async () => {
  const state = { ...fixtureState(), board: () => assert.fail('denied caller read board') };
  const local = harness({ state });
  for (const peer of [{ principal: { kind: 'share-viewer' } }, { principal: { kind: 'owner' } }, null]) {
    assert.equal((await local.read(payload, peer)).error.code, 'swarm/forbidden');
    assert.equal((await local.status({ sessionId: 'root' }, peer)).error.code, 'swarm/forbidden');
  }
  for (const config of [{ host: '192.0.2.1' }, { host: '::' }, { host: '::ffff:192.0.2.1' },
    { host: 'invalid' }, { allowsRemoteAuthorities: true }]) {
    assert.equal((await harness({ ...config, state }).read()).error.code, 'swarm/forbidden');
  }
  for (const host of ['127.0.0.9', '::1', '::ffff:127.0.0.1']) {
    assert.equal((await harness({ host }).read()).value.kind, 'snapshot');
  }
});

test('only the live read shape reaches the board; aborted requests never project it', async () => {
  const { read, status } = harness({ state: { ...fixtureState(), board: () => assert.fail('invalid call read board') } });
  for (const data of [null, {}, { sessionId: '' }, { sessionId: 'root', enabled: true }, payload]) {
    assert.equal((await status(data)).error.code, 'swarm/bad-request');
  }
  for (const data of [null, {}, [], { sessionId: '' }, { ...payload, options: {} },
    { ...payload, cursor: 'x' }, { ...payload, cursor: { etag: 'v', since: -1 } }]) {
    assert.equal((await read(data)).error.code, 'swarm/bad-request');
  }
  await assert.rejects(read(payload, undefined, AbortSignal.abort()), { name: 'AbortError' });
});

// Small/spec: finishing from Helm is an owner-only, run-bound operation.
test('finish only admits a local browser owner and an exact run selector', async () => {
  const calls = [];
  const operation = (id, guard) => { calls.push([id, guard]); return { failed: ['teammate still active'] }; };
  const { finish } = harness({ finish: operation });
  const selector = { sessionId: 'root', runNumber: 2 };
  for (const peer of [{ principal: { kind: 'owner' } }, { principal: { kind: 'share-viewer' } }, null]) {
    assert.equal((await finish(selector, peer)).error.code, 'swarm/forbidden');
  }
  assert.equal((await harness({ allowsRemoteAuthorities: true, finish: operation }).finish(selector)).error.code, 'swarm/forbidden');
  for (const data of [null, { ...selector, runNumber: 0 }, { ...selector, extra: true }]) {
    assert.equal((await finish(data)).error.code, 'swarm/bad-request');
  }
  assert.deepEqual(calls, []);
  assert.deepEqual(await finish(selector), { ok: true, value: { failedCount: 1, failed: ['teammate still active'] } });
  assert.deepEqual(calls, [['root', { runNumber: 2 }]]);
});

// Small/spec: only the local browser owner may send a literal task to the exact root.
test('launch refuses unauthorized or malformed requests before resolving a session', async () => {
  const brief = { sessionId: 'root', task: 'finish the report' };
  const { launch } = harness();
  for (const peer of [{ principal: { kind: 'owner' } }, { principal: { kind: 'share-viewer' } }, null]) {
    assert.equal((await launch(brief, peer)).error.code, 'swarm/forbidden');
  }
  assert.equal((await harness({ allowsRemoteAuthorities: true }).launch(brief)).error.code, 'swarm/forbidden');
  for (const data of [null, { ...brief, task: ' \n' }, { ...brief, attachments: [] }, { ...brief, task: '中'.repeat(22_000) }]) {
    assert.equal((await launch(data)).ok, false);
  }
  await assert.rejects(launch(brief, undefined, AbortSignal.abort()), { name: 'AbortError' });
});

test('launch refuses archived sessions and a mismatched resolver result', async () => {
  const brief = { sessionId: 'root', task: 'check the report' };
  const archived = harness({ archivedSessionIds: ['root'] });
  assert.equal((await archived.launch(brief)).error.code, 'swarm/archived');
  const mismatch = harness({ resolveAgent: async () => ({ agent: { id: 'another-root' } }) });
  assert.equal((await mismatch.launch(brief)).error.code, 'swarm/session-mismatch');
});

test('launch passes task prose as-is to the resolved root and surfaces admission refusal', async () => {
  const task = 'finish the report\nstatus summary';
  const root = { id: 'root' };
  const calls = [];
  const config = { resolveAgent: async id => { assert.equal(id, root.id); return { agent: root }; },
    startTask(agent, text, launchSignal) { assert.equal(launchSignal.aborted, false); calls.push([agent, text]); } };
  const brief = { sessionId: root.id, task };
  assert.deepEqual(await harness(config).launch(brief), { ok: true, value: { queued: true } });
  assert.deepEqual(calls, [[root, task]]);
  const busy = harness({ ...config, startTask() { throw Object.assign(Error('root is busy'), { code: 'BUSY' }); } });
  assert.equal((await busy.launch(brief)).error.code, 'BUSY');
});

const runtime = process.env.DSH_TEST_RUNTIME;
test('installed Connection: local owner reads and mutates Swarm until its plugin unloads',
  { skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed resolver manifest' }, async (t) => {
    const require = createRequire(runtime);
    const { Context } = require('@deepseek-ai/cordis');
    const host = new Context();
    const fibers = [];
    t.after(async () => { for (const fiber of fibers.reverse()) await fiber.dispose(); });
    // No DSH profile: the isolated Host creates a fresh signing key in memory.
    host.provide('credentials', { modifyRecord: (_key, update) => update(undefined) });
    fibers.push(await host.plugin(require('@deepseek-ai/dsh-host-webserver').default, { host: '127.0.0.1', port: 0 }));
    fibers.push(await host.plugin(require('@deepseek-ai/dsh-client-connection')));
    const finished = [], launched = [];
    const root = { id: 'root' };
    // Native Connection is real; resolution and runtime are isolated stubs.
    host.provide('sessionController', { resolveAgent: async id => {
      assert.equal(id, root.id); return { agent: root };
    } });
    host.provide('workspaceRegistry', { archivedSessionIds: [] });
    const swarm = await host.plugin({ apply(ctx) { registerSwarmLive({ ctx, state: fixtureState(),
      finish(id, { runNumber }) { finished.push([id, runNumber]); return { failed: [] }; },
      startTask(agent, task) { assert.equal(agent, root); launched.push(task); } }); } });
    fibers.push(swarm);

    const base = host.webServer.getOrigin();
    // Equivalent to the Desktop/browser owner's index exchange, without a GUI.
    function exchange(path) {
      let cookie;
      const url = new URL(host.connection.authenticatedUrl(`${base}${path}`));
      const req = { method: 'GET', url: url.pathname + url.search, headers: { host: url.host } };
      const res = { writeHead(status, headers) {
        assert.equal(status, path === '/' ? 303 : 302);
        cookie = headers['set-cookie'].split(';', 1)[0];
      }, end() {} };
      if (path === '/') host.connection.authorizeIndex(req, res);
      else host.connection.authorizeConnect(req, res);
      return cookie;
    }
    const url = new URL('api/dk-swarm/liveView', base);
    const read = (headers = {}) => fetch(url, { method: 'POST', body: JSON.stringify(payload),
      headers: { 'content-type': 'application/json', ...headers }, signal });
    assert.equal((await read()).status, 401);
    const cookie = exchange('/');
    assert.equal((await read({ cookie, origin: 'https://foreign.invalid' })).status, 403);
    const apiOwner = await read({ cookie: exchange('/connect') });
    assert.equal(apiOwner.status, 403);
    assert.equal((await apiOwner.json()).error.code, 'swarm/forbidden');
    assert.equal((await read({ cookie, 'content-type': 'text/plain' })).status, 400);
    // A cached/shared page must not sidestep Connection's in-process Peer check,
    // even when its Fetch request carries a valid owner cookie.
    const viewer = host.connection.createPeer({ principal: { kind: 'share-viewer' } });
    try {
      const request = new Request(url, { method: 'POST', headers: { cookie, host: url.host } });
      const denied = await host.connection.createSharedFetchHandler('/api').fetch(request, viewer);
      assert.equal(denied.status, 403);
    } finally { await viewer.dispose(); }
    const rpc = (path, body) => fetch(new URL(`api/dk-swarm/${path}`, base), { method: 'POST',
      headers: { cookie, origin: base, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await rpc('mode', { sessionId: 'root', enabled: true })).status, 404);
    const finishBody = { sessionId: 'root', runNumber: 2 };
    const finish = (headers = {}) => fetch(new URL('api/dk-swarm/finish', base), { method: 'POST',
      headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(finishBody) });
    assert.equal((await finish()).status, 401);
    assert.equal((await finish({ cookie, origin: 'https://foreign.invalid' })).status, 403);
    assert.deepEqual(finished, []);
    assert.deepEqual(await (await rpc('finish', finishBody)).json(), { ok: true, value: { failed: [], failedCount: 0 } });
    assert.deepEqual(finished, [['root', 2]]);
    const launchBody = { sessionId: root.id, task: 'finish the documentation' };
    const launch = (headers = {}) => fetch(new URL('api/dk-swarm/launch', base), { method: 'POST',
      headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(launchBody) });
    assert.equal((await launch()).status, 401);
    assert.equal((await launch({ cookie, origin: 'https://foreign.invalid' })).status, 403);
    assert.equal((await launch({ cookie: exchange('/connect'), origin: base })).status, 403);
    assert.deepEqual(launched, []);
    assert.deepEqual(await (await rpc('launch', launchBody)).json(), { ok: true, value: { queued: true } });
    assert.deepEqual(launched, [launchBody.task]);
    assert.equal((await rpc('status', { sessionId: 'root', enabled: true })).status, 400);
    assert.deepEqual(await (await rpc('status', { sessionId: 'root' })).json(), { ok: true, value: { running: false, hasBoard: true } });
    const owner = await read({ cookie, origin: base });
    assert.equal((await owner.json()).value.view.title, 'Local board');
    assert.equal(owner.headers.get('cache-control'), 'no-store');
    assert.equal((await fetch(url, { headers: { cookie } })).status, 404);
    await swarm.dispose(); fibers.pop();
    assert.equal((await read({ cookie })).status, 404);
  });
