import { BlockList, isIP } from 'node:net';
import { createLiveReader } from './live-view.js';
import { asHostError, byteLength, oneLine } from './host-format.js';
import { DEFAULT_LIMITS } from './board.js';

// webServer.host is a concrete bind IP, not the caller's Host header. BlockList
// also recognizes IPv4-mapped loopback addresses without doing a DNS lookup.
const loopback = new BlockList();
loopback.addSubnet('127.0.0.0', 8, 'ipv4');
loopback.addAddress('::1', 'ipv6');

function localBrowserOwner(ctx, peer) {
  const { connection, webServer } = ctx;
  if (!peer || peer.principal?.kind !== 'owner' || peer !== connection.browserPeer
    || connection.allowsRemoteAuthorities !== false) return false;
  const host = webServer.host;
  const version = typeof host === 'string' && isIP(host);
  return Boolean(version && loopback.check(host, version === 6 ? 'ipv6' : 'ipv4'));
}

function hasSessionId(payload) {
  return payload && typeof payload === 'object' && !Array.isArray(payload)
    && typeof payload.sessionId === 'string' && payload.sessionId.length > 0 && payload.sessionId.length <= 512;
}

function validRequest(payload) {
  if (!hasSessionId(payload) || Object.keys(payload).some(key => key !== 'sessionId' && key !== 'cursor')) return false;
  const { cursor } = payload;
  return cursor === null || (cursor && typeof cursor === 'object' && !Array.isArray(cursor)
    && typeof cursor.etag === 'string' && cursor.etag.length <= 256
    && Number.isSafeInteger(cursor.since) && cursor.since >= 0
    && Object.keys(cursor).every(key => key === 'etag' || key === 'since'));
}

function validStatusRequest(payload) {
  return hasSessionId(payload) && Object.keys(payload).length === 1;
}

async function readPayload(request) {
  const payload = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json'
    ? await request.json().catch(() => null) : null;
  request.signal.throwIfAborted();
  return payload;
}

const response = (result, status = 200) => Response.json(result, { status, headers: { 'cache-control': 'no-store' } });
const failure = (status, code, message) => response({ ok: false, error: { code, message, details: {} } }, status);

/** Connection's exact /api routes require an authenticated owner, including on
 * in-process dispatch. Optional so the no-Web Host still has its tools/commands. */
export function registerSwarmLive(host) {
  host.ctx.inject(['connection', 'webServer'], (ctx) => {
    const read = createLiveReader({ visiblePosts: host.state.api.visiblePosts });
    const registerRead = (path, validate, project) => ctx.connection.fetch.register({
      path, methods: ['POST'], requestBody: 'buffered',
      async fetch(request) {
        // An API operator also has principal=owner. Only the signed browser
        // cookie (including Desktop's proxy) admits to this particular Peer.
        const { peer } = ctx.connection.admit(request);
        if (!localBrowserOwner(ctx, peer)) return failure(403, 'swarm/forbidden', 'Only the local Host owner can read the Swarm panel.');
        const payload = await readPayload(request);
        if (!validate(payload)) return failure(400, 'swarm/bad-request', 'Invalid Swarm read request.');
        // Exact root lookup only. Neither read creates a board or wakes an agent.
        const board = host.state.board(payload.sessionId);
        return response({ ok: true, value: project(board?.rootId === payload.sessionId ? board : null, payload) });
      },
    });
    registerRead('/api/dk-swarm/liveView', validRequest, (board, { cursor }) => read(board, cursor));
    registerRead('/api/dk-swarm/status', validStatusRequest, board => ({
      running: board?.runStatus === 'running',
      ...(board?.runStatus === 'starting' || (board?.runStatus === 'running' && board.runs?.at(-1)?.awaitingKickoff === true) ? { queued: true } : {}),
      hasBoard: Boolean(board),
    }));
    ctx.connection.fetch.register({
      path: '/api/dk-swarm/finish', methods: ['POST'], requestBody: 'buffered',
      async fetch(request) {
        const { peer } = ctx.connection.admit(request);
        if (!localBrowserOwner(ctx, peer)) return failure(403, 'swarm/forbidden', 'Only the local Host owner can finish a Swarm run.');
        const payload = await readPayload(request);
        if (!hasSessionId(payload) || Object.keys(payload).length !== 2
          || !Number.isSafeInteger(payload.runNumber) || payload.runNumber < 1) {
          return failure(400, 'swarm/bad-request', 'Invalid Swarm finish request.');
        }
        try {
          const { failed } = await host.finish(payload.sessionId, { runNumber: payload.runNumber });
          return response({ ok: true, value: { failed: failed.slice(0, 8).map(item => oneLine(item, 200)), failedCount: failed.length } });
        } catch (error) {
          const { code, message } = asHostError(error);
          return failure(code === 'STALE_RUN' || code === 'BUSY' ? 409 : 500, code, oneLine(message, 200));
        }
      },
    });
  });
  // The composer is a user-only opt-in. Resolve the exact Session through
  // DSH so unopened roots retain the same cold-resume behavior as native Send.
  host.ctx.inject(['connection', 'webServer', 'sessionController', 'workspaceRegistry'], ctx => {
    ctx.connection.fetch.register({
      path: '/api/dk-swarm/launch', methods: ['POST'], requestBody: 'buffered',
      async fetch(request) {
        const { peer } = ctx.connection.admit(request);
        if (!localBrowserOwner(ctx, peer)) return failure(403, 'swarm/forbidden', 'Only the local Host owner can start a Swarm run.');
        const payload = await readPayload(request);
        if (!hasSessionId(payload) || Object.keys(payload).length !== 2 || typeof payload.task !== 'string' || !payload.task.trim()) {
          return failure(400, 'swarm/bad-request', 'A root session and a nonempty task are required.');
        }
        if (byteLength(payload.task) > DEFAULT_LIMITS.maxPlanBytes) {
          return failure(400, 'LIMIT', `Task exceeds ${DEFAULT_LIMITS.maxPlanBytes} bytes.`);
        }
        const { sessionId, task } = payload;
        const archived = () => ctx.workspaceRegistry.archivedSessionIds.includes(sessionId);
        const archivedFailure = () => failure(409, 'swarm/archived', 'Restore the archived session before starting Swarm.');
        if (archived()) return archivedFailure();
        try {
          const resolved = await ctx.sessionController.resolveAgent(sessionId);
          request.signal.throwIfAborted();
          if (archived()) return archivedFailure();
          if ('error' in resolved) {
            return failure(resolved.error.code === 'session/not-found' ? 404 : 409,
              resolved.error.code, oneLine(resolved.error.message, 200));
          }
          if (resolved.agent?.id !== sessionId) return failure(409, 'swarm/session-mismatch', 'The resolved session does not match the requested root.');
          await host.startTask(resolved.agent, task, request.signal);
          return response({ ok: true, value: { queued: true } });
        } catch (error) {
          request.signal.throwIfAborted();
          const { code, message } = asHostError(error);
          const status = code === 'FORBIDDEN' ? 403 : code === 'BUSY' || code === 'LIMIT' ? 409 : code === 'INVALID_ARGUMENT' ? 400 : 500;
          return failure(status, code, oneLine(message, 200));
        }
      },
    });
  });
}

/**
 * Candidate model routes for the Helm panel. This is not an authorization
 * source: dispatch still validates the root Session's model-selection policy.
 * The list is profile-level, so no session id is accepted or inferred.
 */
export function registerSwarmModelOptions(host, modelOptions) {
  host.ctx.inject(['connection', 'webServer'], (ctx) => {
    ctx.connection.fetch.register({
      path: '/api/dk-swarm/model-options', methods: ['GET', 'POST'], requestBody: 'buffered',
      async fetch(request) {
        const { peer } = ctx.connection.admit(request);
        if (!localBrowserOwner(ctx, peer)) return failure(403, 'swarm/forbidden', 'Only the local Host owner can edit Swarm model options.');
        if (request.method === 'GET') return response({ ok: true, value: { options: modelOptions.read() } });
        const payload = await readPayload(request);
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)
          || !Object.hasOwn(payload, 'options')
          || Object.keys(payload).some(key => key !== 'options')) {
          return failure(400, 'swarm/bad-request', 'Expected a model options array.');
        }
        try {
          const options = await modelOptions.write(payload.options);
          return response({ ok: true, value: { options } });
        } catch (error) {
          return failure(400, 'swarm/invalid-model-options', error?.message ?? 'Invalid model options.');
        }
      },
    });
  });
}
