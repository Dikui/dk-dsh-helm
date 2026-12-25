import { normalizeRole } from './host-text.js'
import { roleId, runRole } from '../../runtime/src/index.js'

/**
 * Spawn one fresh teamwork child as a plain subagent (no agent preset).
 *
 * The shared runtime's `runRole` attaches the role's tool allowlist and persona
 * to the child; the child id is the durable session id, so campaign
 * role-started/result identity checks stay meaningful.
 *
 * @param {object} ctx - plugin context.
 * @param {object} options
 * @param {string} options.role - campaign role; normalized to one of the four Teamwork roles.
 * @param {object} options.parent - root agent starting the command.
 * @param {string} options.cwd
 * @param {string} options.prompt
 * @param {AbortSignal} options.signal
 * @param {string} [options.childId] - pre-generated session id recorded by the campaign.
 * @returns {Promise<string>} child's final text.
 */
export async function runTeamworkChild(ctx, { role, parent, cwd, prompt, signal, childId }) {
  signal.throwIfAborted()
  const normalized = normalizeRole(role)
  if (normalized === undefined) throw new Error(`Unknown teamwork role: ${String(role)}`)
  return runRole(ctx, {
    workflow: 'teamwork',
    // The shared runtime registers roles by workflow key (spec-miner and
    // e2e-orchestrator are explorer; challenger and forensic-auditor are
    // reviewer; the victory auditor is auditor).
    role: normalized,
    parent,
    cwd,
    prompt,
    signal,
    childId: childId ?? roleId('teamwork'),
  })
}
