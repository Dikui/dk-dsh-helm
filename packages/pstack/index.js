import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

export const name = 'pstack'
export const inject = ['skills']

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

export function apply(ctx) {
  ctx.skills.registerProvider(control => {
    const { FileSystemSkillProvider } = createRequire(ctx.baseUrl)('@deepseek-ai/dsh-skill-filesystem')
    const files = new FileSystemSkillProvider(ctx, control, {
      providerName: 'pstack-bundled', includeDefaultRoots: false, watch: false,
      bundledSkillDir: fileURLToPath(new URL('./skills/', import.meta.url)),
    })
    // Reserve the bundled Pstack entries within the same skill layer (rank 0 precedes project-dsh's 100).
    const entry = candidates => candidates.filter(c => PSTACK_SKILL_NAMES.has(c.name)).map(c => ({ ...c, rank: 0 }))
    return {
      name: files.name,
      async list(options) {
        const result = await files.list(options)
        return Array.isArray(result) ? entry(result) : { ...result, candidates: entry(result.candidates) }
      },
      get: (candidate, options) => files.get(candidate, options),
    }
  })
}
