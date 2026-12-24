// Helm HTTP route contracts (small/spec, installed-runtime medium/spec).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { registerSwarmLive, registerSwarmModelOptions } from '../src/host-live.js';
import { createModelOptions } from '../src/model-options.js';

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
function harness({ host = '127.0.0.1', allowsRemoteAuthorities = false, state = fixtureState(), finish = () => assert.fail('unexpected finish') } = {}) {
  const routes = new Map();
  let peer;
  const owner = { principal: { kind: 'owner' } };
  const devicePeers = new Set();
  const ctx = { inject(_, apply) {
    apply({
      get: name => (name === 'deviceHub' ? { lookup: candidate => (devicePeers.has(candidate) ? { id: 'dev-1' } : undefined) } : undefined),
      webServer: { host },
      connection: { browserPeer: owner, allowsRemoteAuthorities,
        admit: () => ({ peer }), fetch: { register({ path, methods, fetch }) {
          for (const method of methods) routes.set(`${method} ${path}`, fetch);
        } } },
    });
  } };
  registerSwarmLive({ state, finish, ctx });
  // Replace profile storage with an isolated record for model-options GET/POST.
  let record;
  registerSwarmModelOptions({ ctx }, createModelOptions({
    get: () => record, transact: (_key, update) => { record = update().state; },
  }));
  async function call(path, data, admitted = owner, abort = signal, method = 'POST') {
    peer = admitted;
    const request = new Request(new URL(path, 'http://localhost'), { method,
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), signal: abort });
    return (await routes.get(`${method} ${path}`)(request)).json();
  }
  return {
    devicePeers,
    read: (data = payload, ...rest) => call('/api/dk-swarm/liveView', data, ...rest),
    status: (data, ...rest) => call('/api/dk-swarm/status', data, ...rest),
    finish: (data, ...rest) => call('/api/dk-swarm/finish', data, ...rest),
    getOptions: admitted => call('/api/dk-swarm/model-options', undefined, admitted, signal, 'GET'),
    saveOptions: (data, ...rest) => call('/api/dk-swarm/model-options', data, ...rest),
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

// Small/regression (#1): deployment settings are not a second identity check.
for (const [deployment, config] of [
  ['bind IP without trusted hosts', { host: '192.0.2.1' }],
  ['IPv6 bind IP without trusted hosts', { host: '2001:db8::1' }],
  ['configured trusted hosts', { allowsRemoteAuthorities: true }],
]) {
  test(`admitted browser owner can use the Helm routes: ${deployment}`, async () => {
    const api = harness({ ...config, finish: () => ({ failed: [] }) });
    const options = [{ provider: 'sample', model: 'model-a' }];
    assert.deepEqual({
      liveView: (await api.read()).ok,
      status: (await api.status({ sessionId: 'root' })).ok,
      finish: (await api.finish({ sessionId: 'root', runNumber: 1 })).ok,
      saveOptions: (await api.saveOptions({ options })).ok,
      savedOptions: (await api.getOptions()).value?.options,
    }, { liveView: true, status: true, finish: true, saveOptions: true, savedOptions: options });
  });
}

test('LiveShare, API owners and anonymous callers cannot access the Helm routes', async () => {
  const state = { ...fixtureState(), board: () => assert.fail('denied caller read board') };
  const api = harness({ state });
  for (const peer of [{ principal: { kind: 'share-viewer' } }, { principal: { kind: 'owner' } }, null]) {
    assert.equal((await api.read(payload, peer)).error.code, 'swarm/forbidden');
    assert.equal((await api.status({ sessionId: 'root' }, peer)).error.code, 'swarm/forbidden');
    assert.equal((await api.finish({ sessionId: 'root', runNumber: 1 }, peer)).error.code, 'swarm/forbidden');
    assert.equal((await api.getOptions(peer)).error.code, 'swarm/forbidden');
    assert.equal((await api.saveOptions({ options: [{ provider: 'sample', model: 'private' }] }, peer)).error.code, 'swarm/forbidden');
  }
  assert.deepEqual((await api.getOptions()).value.options, []);
});

test('deviceHub-bound browser login Peers are admitted as browser owners', async () => {
  const api = harness({ finish: () => ({ failed: [] }) });
  const browserLoginPeer = { principal: { kind: 'owner' } };
  api.devicePeers.add(browserLoginPeer);
  assert.equal((await api.read(payload, browserLoginPeer)).ok, true);
  assert.equal((await api.status({ sessionId: 'root' }, browserLoginPeer)).ok, true);
  assert.equal((await api.finish({ sessionId: 'root', runNumber: 1 }, browserLoginPeer)).ok, true);
  assert.equal((await api.getOptions(browserLoginPeer)).ok, true);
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

// Small/spec (#1): broadening owner access must not relax payload validation.
test('model options reject invalid requests without replacing the saved list', async () => {
  const api = harness({ host: '192.0.2.1' });
  const options = [{ provider: 'sample', model: 'model-a' }];
  await api.saveOptions({ options });
  assert.equal((await api.saveOptions({ options: [], sessionId: 'root' })).error.code, 'swarm/bad-request');
  assert.equal((await api.saveOptions({ options: 'bad' })).error.code, 'swarm/invalid-model-options');
  assert.deepEqual((await api.getOptions()).value.options, options);
});

// Small/spec: finishing from Helm is a run-bound operation.
test('finish requires an exact run selector', async () => {
  const calls = [];
  const operation = (id, guard) => { calls.push([id, guard]); return { failed: ['teammate still active'] }; };
  const { finish } = harness({ finish: operation });
  const selector = { sessionId: 'root', runNumber: 2 };
  for (const data of [null, { ...selector, runNumber: 0 }, { ...selector, extra: true }]) {
    assert.equal((await finish(data)).error.code, 'swarm/bad-request');
  }
  assert.deepEqual(calls, []);
  assert.deepEqual(await finish(selector), { ok: true, value: { failedCount: 1, failed: ['teammate still active'] } });
  assert.deepEqual(calls, [['root', { runNumber: 2 }]]);
});

const runtime = process.env.DSH_TEST_RUNTIME;
// Medium/regression (#1): adding a trusted authority must not disable browser owners.
test('installed Connection: signed browser owner can use Helm with trusted hosts configured',
  { skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed resolver manifest' }, async (t) => {
    const require = createRequire(runtime);
    const { Context } = require('@deepseek-ai/cordis');
    const host = new Context();
    const fibers = [];
    t.after(async () => { for (const fiber of fibers.reverse()) await fiber.dispose(); });
    // No DSH profile: the isolated Host creates a fresh signing key in memory.
    host.provide('credentials', { modifyRecord: (_key, update) => update(undefined) });
    fibers.push(await host.plugin(require('@deepseek-ai/dsh-host-webserver').default, { host: '127.0.0.1', port: 0 }));
    fibers.push(await host.plugin(require('@deepseek-ai/dsh-client-connection'), { trustedHosts: ['helm.example'] }));
    const finished = [];
    const swarm = await host.plugin({ apply(ctx) { registerSwarmLive({ ctx, state: fixtureState(),
      finish(id, { runNumber }) { finished.push([id, runNumber]); return { failed: [] }; },
    }); } });
    fibers.push(swarm);

    const base = host.webServer.getOrigin();
    // Connection's authentication registry is the public seam a credential
    // provider uses; no browser session or signing key is needed for the guard.
    const viewerPeer = host.connection.createPeer({ principal: { kind: 'share-viewer' } });
    t.after(async () => { await viewerPeer.dispose().catch(() => {}); });
    const disposeAuth = host.connection.authentication.register({
      authenticate(request) {
        // The route carrier may hand the provider a plain header map instead of a Headers instance.
        const kind = typeof request.headers?.get === 'function'
          ? request.headers.get('x-dk-test-peer')
          : request.headers?.['x-dk-test-peer'];
        if (kind === 'owner') return host.connection.browserPeer;
        if (kind === 'viewer') return viewerPeer;
        return undefined;
      },
    });
    t.after(() => disposeAuth());
    const ownerHeaders = { 'x-dk-test-peer': 'owner' };
    const url = new URL('api/dk-swarm/liveView', base);
    const read = (headers = {}) => fetch(url, { method: 'POST', body: JSON.stringify(payload),
      headers: { 'content-type': 'application/json', ...headers }, signal });
    assert.equal((await read({ 'x-forwarded-host': url.host })).status, 401);
    const owner = await read({ ...ownerHeaders, origin: base });
    assert.equal(owner.status, 200);
    assert.equal((await owner.json()).value.view.title, 'Local board');
    assert.equal(owner.headers.get('cache-control'), 'no-store');
    assert.equal((await read({ ...ownerHeaders, origin: 'https://foreign.invalid' })).status, 403);
    const apiOwner = await read({ 'x-dk-test-peer': 'viewer' });
    assert.equal(apiOwner.status, 403);
    // 0.3 Connection rejects non-owner Peers for exact Fetch routes before the
    // route handler runs, so the body is the pipeline's plain-text refusal.
    assert.equal(await apiOwner.text(), 'forbidden');
    assert.equal((await read({ ...ownerHeaders, 'content-type': 'text/plain' })).status, 400);
    // A cached/shared page must not sidestep Connection's in-process Peer check,
    // even when its Fetch request carries a valid owner cookie.
    const viewer = host.connection.createPeer({ principal: { kind: 'share-viewer' } });
    try {
      const request = new Request(url, { method: 'POST', headers: { host: url.host } });
      const denied = await host.connection.createSharedFetchHandler('/api').fetch(request, viewer);
      assert.equal(denied.status, 403);
    } finally { await viewer.dispose(); }
    const foreignHost = new Request(url, { method: 'POST', headers: {
      host: 'foreign.invalid', 'x-forwarded-host': url.host,
    } });
    assert.equal((await host.connection.createSharedFetchHandler('/api').fetch(foreignHost, host.connection.browserPeer)).status, 403);
    const rpc = (path, body) => fetch(new URL(`api/dk-swarm/${path}`, base), { method: 'POST',
      headers: { ...ownerHeaders, origin: base, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await rpc('mode', { sessionId: 'root', enabled: true })).status, 404);
    const finishBody = { sessionId: 'root', runNumber: 2 };
    const finish = (headers = {}) => fetch(new URL('api/dk-swarm/finish', base), { method: 'POST',
      headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(finishBody) });
    assert.equal((await finish()).status, 401);
    assert.equal((await finish({ ...ownerHeaders, origin: 'https://foreign.invalid' })).status, 403);
    assert.deepEqual(finished, []);
    assert.deepEqual(await (await rpc('finish', finishBody)).json(), { ok: true, value: { failed: [], failedCount: 0 } });
    assert.deepEqual(finished, [['root', 2]]);
    assert.equal((await rpc('launch', { sessionId: 'root', task: 'finish the documentation' })).status, 404);
    assert.equal((await rpc('status', { sessionId: 'root', enabled: true })).status, 400);
    assert.deepEqual(await (await rpc('status', { sessionId: 'root' })).json(), { ok: true, value: { running: false, hasBoard: true } });
    assert.equal((await fetch(url, { headers: ownerHeaders })).status, 404);
    await swarm.dispose(); fibers.pop();
    assert.equal((await read(ownerHeaders)).status, 404);
  });

test('installed Token + DeviceHub: real signed browser login cookie succeeds while /connect API cookie is rejected',
  { skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed resolver manifest' }, async (t) => {
    const require = createRequire(runtime);
    const { Context } = require('@deepseek-ai/cordis');
    const host = new Context();
    const fibers = [];
    t.after(async () => { for (const fiber of fibers.reverse()) await fiber.dispose(); });
    const records = new Map();
    host.provide('credentials', {
      readRecord: async key => records.get(key),
      modifyRecord: async (key, update) => {
        const current = records.get(key);
        const next = await update(current);
        if (next !== undefined) records.set(key, next);
        return records.get(key);
      },
    });
    fibers.push(await host.plugin(require('@deepseek-ai/dsh-host-webserver').default, { host: '127.0.0.1', port: 0 }));
    fibers.push(await host.plugin(require('@deepseek-ai/dsh-client-connection')));
    fibers.push(await host.plugin(require('@deepseek-ai/dsh-device-hub').default, { maxDevices: 16, pollIntervalMs: 60000 }));
    fibers.push(await host.plugin(require('@deepseek-ai/dsh-host-authentication-token'), { logoutRealm: 'helm-test' }));
    fibers.push(await host.plugin({ apply(ctx) {
      registerSwarmLive({ ctx, state: fixtureState(), finish: () => ({ failed: [] }) });
    } }));

    const base = host.webServer.getOrigin();
    const entries = [];
    host.emit('webserver/entry-url', base, entries);
    assert.equal(entries.length, 1);
    const entryUrl = new URL(entries[0].url);
    const token = entryUrl.searchParams.get('token');
    assert.ok(token);

    // 1. Exchange launch token for a real browser v1 session cookie.
    const loginRes = await fetch(entryUrl, { redirect: 'manual' });
    assert.equal(loginRes.status, 303);
    const browserCookie = loginRes.headers.getSetCookie()[0].split(';')[0];

    // 2. Exchange launch token on /connect for a v2 API operator cookie.
    const apiRes = await fetch(new URL(`/connect?token=${token}&interactions=answer`, base), { redirect: 'manual' });
    assert.equal(apiRes.status, 302);
    const apiCookie = apiRes.headers.getSetCookie()[0].split(';')[0];

    const callStatus = cookie => fetch(new URL('/api/dk-swarm/status', base), {
      method: 'POST',
      headers: { ...(cookie ? { cookie } : {}), origin: base, 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId: 'root' }),
    });

    const okBrowser = await callStatus(browserCookie);
    assert.equal(okBrowser.status, 200);
    assert.deepEqual(await okBrowser.json(), { ok: true, value: { running: false, hasBoard: true } });

    const deniedApi = await callStatus(apiCookie);
    assert.equal(deniedApi.status, 403);
    assert.equal((await deniedApi.json()).error.code, 'swarm/forbidden');
  });
