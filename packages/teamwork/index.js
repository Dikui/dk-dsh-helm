/**
 * `/teamwork` Host entrypoint.
 *
 * The command layer owns UX and the run loop; campaign/interview own the
 * durable state machine and the draft/confirmation contract. The command runs
 * on the supplied runtime: `installRoles` registers the four Teamwork roles at
 * Host apply, and `runRole` spawns each fresh child as a plain subagent (no
 * agent preset), enforcing the role's tool allowlist and persona.
 */

import * as campaign from './src/campaign.js'
import * as interview from './src/interview.js'
import * as dossier from './src/dossier.js'
import { apply as applyCommand } from './src/host-command.js'
import { installRoles } from '../runtime/src/index.js'

export const name = 'dk-teamwork-command'
export const inject = ['commands', 'subagents', 'workingDirectory', 'fs', 'tools', 'storageDomain']

/** Exact model-facing tools admitted to the implementer role. */
export const IMPLEMENTER_TOOLS = Object.freeze(['read', 'glob', 'grep', 'edit', 'write', 'bash', 'pwsh'])
/** Exact model-facing tools admitted to read-only exploration. */
export const EXPLORER_TOOLS = Object.freeze(['read', 'glob', 'grep'])
/** Exact model-facing tools admitted to independent verification. */
export const REVIEWER_TOOLS = Object.freeze(['read', 'glob', 'grep'])
/** Exact model-facing tools admitted to the victory audit. */
export const AUDITOR_TOOLS = Object.freeze(['read', 'glob', 'grep'])

export const ROLES = Object.freeze({
  implementer: {
    tools: [...IMPLEMENTER_TOOLS],
    persona: [
      'You are a fresh implementer for one /teamwork task. You may read, search, edit, and write files',
      'inside the assigned workspace, and run foreground shell commands. You have no delegation,',
      'messaging, session-history, web, scheduling, profile, goal, or browser tools; do not ask for them.',
      '',
      'The human-confirmed acceptance command belongs to the host. Do not run it yourself and do not',
      'claim it passed. Keep writes inside the workspace, do not push or install a profile, and finish',
      'with CHANGED / VERIFY / OPEN lines as instructed. Tool policy is a guardrail, not an OS jail.',
    ].join('\n'),
  },
  explorer: {
    tools: [...EXPLORER_TOOLS],
    persona: [
      'You are a fresh read-only explorer for one /teamwork task. You may only read files and search',
      'the workspace. You cannot write, edit, run shell commands, run tests, or delegate. Report what',
      'you observed, where it lives, and what remains uncertain; never claim a test result you did not see.',
    ].join('\n'),
  },
  reviewer: {
    tools: [...REVIEWER_TOOLS],
    persona: [
      'You are an independent read-only verifier for one /teamwork round. You may only read files and',
      'search the workspace. You cannot write, edit, run shell commands, run the acceptance command,',
      'or delegate. Judge the implementation and the host\'s evidence package; cite concrete files and',
      'lines. Report VERDICT plus ISSUE/FIXED/STILL lines exactly as instructed. Never claim a human',
      'confirmation or a passing acceptance run you did not see in the evidence package.',
    ].join('\n'),
  },
  auditor: {
    tools: [...AUDITOR_TOOLS],
    persona: [
      'You are a fresh-context victory auditor for one /teamwork run. You may only read files and search',
      'the workspace. You cannot write, edit, run shell commands, run the acceptance command, or delegate.',
      'Audit the original request against the actual implementation, trace, ledger, and the host\'s fresh',
      'acceptance evidence. Report VERDICT plus PHASE A/B/C, all three required for pass. Do not sign off',
      'on stale evidence and never impersonate the human confirmation.',
    ].join('\n'),
  },
})

export function apply(ctx) {
  installRoles(ctx, 'teamwork', ROLES)
  return applyCommand(ctx, { campaign, interview, dossier })
}
