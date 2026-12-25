import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

export const name = 'pstack'
export const inject = ['commands']

export const PSTACK_SKILL_NAMES = Object.freeze(new Set([
  'architect', 'arena', 'automate-me', 'benchmark-checklist', 'blast-radius', 'bro', 'correct',
  'create-formal-verification-skill', 'create-verification-skill', 'figure-it-out', 'how',
  'in-your-own-words', 'interrogate', 'ketchup', 'ketchup-video',
  'maintain-formal-verification-skill', 'maintain-verification-skill', 'make-bot-ui',
  'no-comments', 'no-prose', 'poteto-help', 'poteto-mode',
  'principle-attack-the-premise', 'principle-boundary-discipline', 'principle-build-the-lever',
  'principle-encode-lessons-in-structure', 'principle-exhaust-the-design-space',
  'principle-experience-first', 'principle-explain-the-number', 'principle-fix-root-causes',
  'principle-foundational-thinking', 'principle-guard-the-context-window',
  'principle-laziness-protocol', 'principle-make-operations-idempotent',
  'principle-migrate-callers-then-delete-legacy-apis', 'principle-minimize-reader-load',
  'principle-model-the-domain', 'principle-never-block-on-the-human',
  'principle-outcome-oriented-execution', 'principle-prove-it-works',
  'principle-redesign-from-first-principles',
  'principle-separate-before-serializing-shared-state', 'principle-sequence-verifiable-units',
  'principle-subtract-before-you-add', 'principle-test-behavior-not-implementation',
  'principle-type-system-discipline',
  'pstack', 'pstack-swarm', 'recall', 'reflect', 'reframe', 'setup-pstack', 'sharpen',
  'show-me-your-work', 'statechart', 'tdd', 'teach', 'technical-writing',
  'typescript-best-practices', 'unslop', 'why',
]))

/** Skill names a `/pstack <skill> <task>` argument may select (every bundled skill except the router itself). */
export const PSTACK_TARGET_NAMES = Object.freeze([...PSTACK_SKILL_NAMES].filter(skill => skill !== 'pstack'))

/** Internally selectable playbooks behind `/pstack auto <task>`. */
export const PSTACK_PLAYBOOK_NAMES = Object.freeze([
  'investigation', 'bug-fix', 'perf-issue', 'hillclimb', 'runtime-forensics', 'trace-forensics',
  'feature', 'refactoring', 'prototype', 'visual-parity', 'authoring-a-skill', 'eval', 'babysit',
  'shipping', 'autonomous-run', 'autopilot-full', 'autopilot-stack', 'session-pickup', 'pause-safely',
  'multi-phase-plan', 'worktree-cleanup', 'opening-a-pr',
])

const SKILLS_DIR = fileURLToPath(new URL('./skills/', import.meta.url))
const ROUTER_DIR = join(SKILLS_DIR, 'pstack')
const ADAPTER_PATH = join(ROUTER_DIR, 'adapter.md')

const COMMAND_USAGE = 'Usage: /pstack <skill> <task>\nAvailable skills: auto, ' + PSTACK_TARGET_NAMES.join(', ')

/**
 * Parse the `/pstack <skill> <task>` command line. The first whitespace-delimited
 * token is the skill slug; everything after it is the task the router must hand
 * to the model verbatim.
 *
 * @param {string} rawInput - Text after `/pstack`.
 * @returns {{ usage: true } | { usage: false, skill: string, task: string }}
 */
export function parsePstackCommand(rawInput) {
  const input = typeof rawInput === 'string' ? rawInput.trim() : ''
  if (input === '') return { usage: true }
  const match = /^(\S+)(?:[ \t\r\n]+([\s\S]+))?$/.exec(input)
  return { usage: false, skill: match[1], task: (match[2] ?? '').trim() }
}

function readPackaged(path) {
  return readFile(path, 'utf8')
}

/** Build the model-facing message `/pstack <skill> <task>` queues for the next turn. */
export function buildPstackMessage(skill, task, skillContent, adapterPath) {
  return [
    `<skill_content name="${skill}">`,
    '<skill_resources>',
    `Base directory for this skill: ${join(SKILLS_DIR, skill)}`,
    `DSH adapter for this skill: ${adapterPath}`,
    'Resolve relative paths mentioned by this skill against its base directory or the adapter path before using them. Load referenced resources only as needed.',
    '</skill_resources>',
    '<skill_instructions>',
    skillContent.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim(),
    '</skill_instructions>',
    '</skill_content>',
    '',
    '<pstack-task>',
    task,
    '</pstack-task>',
  ].join('\n')
}

export function apply(ctx) {
  ctx.inject(['commands'], scope => {
    scope.effect(() => scope.commands.register({
      name: 'pstack',
      description: 'Route a task through a bundled Pstack skill (single entry point)',
      input: { hint: '<skill> <task>' },
      handler: async ({ agent, rawInput, signal }) => {
        const parsed = parsePstackCommand(rawInput)
        if (parsed.usage) return { kind: 'success', text: COMMAND_USAGE }
        if (!parsed.task) return { kind: 'error', text: `${COMMAND_USAGE}\nMissing task for "${parsed.skill}".` }

        if (parsed.skill !== 'auto' && !PSTACK_TARGET_NAMES.includes(parsed.skill)) {
          return { kind: 'error', text: `Unknown skill "${parsed.skill}".\n${COMMAND_USAGE}` }
        }
        // The bundled router already indexes all playbooks. Load only the
        // selected entry, not every referenced playbook on every auto turn.
        const routeName = parsed.skill === 'auto' ? 'pstack' : parsed.skill
        let skillContent
        try {
          skillContent = await readPackaged(join(SKILLS_DIR, routeName, 'SKILL.md'))
          await readPackaged(ADAPTER_PATH)
        } catch {
          return { kind: 'error', text: `Missing bundled resources for ${routeName}.` }
        }
        if (typeof agent?.followup !== 'function') {
          return { kind: 'error', text: '/pstack cannot queue a task in this session.' }
        }
        if (signal?.aborted) throw signal.reason ?? new Error('pstack command aborted')

        const message = {
          id: randomUUID(), role: 'user',
          content: [{ type: 'text', text: buildPstackMessage(routeName, parsed.task, skillContent, ADAPTER_PATH) }],
          source: { kind: 'skill-invocation', name: 'pstack', form: 'instructions' },
        }
        agent.followup(message)
        return { kind: 'success', text: `Routed to ${routeName}.` }
      },
    }), 'pstack: /pstack command')
  })
}
