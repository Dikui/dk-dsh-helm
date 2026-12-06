import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const skill = path.join(root, 'skills/pstack-mode');
const read = (name) => readFileSync(path.join(skill, name), 'utf8');
const words = (text) => text.trim().split(/\s+/).sort();

// Public route and vocabulary inventory at the pin, not a snapshot of the prose.
const routes = words(`investigation bug-fix perf-issue hillclimb runtime-forensics trace-forensics
  feature refactoring prototype visual-parity authoring-a-skill eval babysit shipping autonomous-run
  autopilot-full autopilot-stack session-pickup pause-safely multi-phase-plan worktree-cleanup opening-a-pr`);
const principles = words(`laziness-protocol foundational-thinking redesign-from-first-principles
  attack-the-premise subtract-before-you-add minimize-reader-load outcome-oriented-execution experience-first
  exhaust-the-design-space build-the-lever model-the-domain boundary-discipline type-system-discipline
  make-operations-idempotent migrate-callers-then-delete-legacy-apis separate-before-serializing-shared-state
  prove-it-works fix-root-causes sequence-verifiable-units test-behavior-not-implementation explain-the-number
  guard-the-context-window never-block-on-the-human encode-lessons-in-structure`);
const helpers = words(`architect arena swarm interrogate blast-radius how why teach recall ketchup ketchup-video
  figure-it-out show-me-your-work in-your-own-words sharpen reframe tdd typescript-best-practices no-comments
  unslop technical-writing bro create-verification-skill maintain-verification-skill create-formal-verification-skill
  maintain-formal-verification-skill statechart benchmark-checklist setup-pstack automate-me reflect correct
  no-prose make-bot-ui poteto-help`);

function filesUnder(dir) {
  return readdirSync(path.join(skill, dir), { withFileTypes: true }).flatMap((entry) => {
    const name = path.posix.join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(name) : [name];
  }).sort();
}

function links(text) {
  return Array.from(text.matchAll(/\[[^\]\n]+\]\(([^)\s]+)\)/g), (match) => match[1]);
}

test('route from the real skill entry, adapter first, to every pinned playbook', () => {
  const destinations = links(read('SKILL.md'));
  assert.equal(destinations[0], 'adapter.md');
  const names = routes.map((slug) => `references/playbooks/${slug}.md`);
  assert.deepEqual(destinations.filter((name) => name.startsWith('references/playbooks/')).sort(), names);
  assert.deepEqual(filesUnder('references/playbooks'), names);
});

test('all private reading is reachable local Markdown, not additional registered skills or executable assets', () => {
  const docs = new Set(['SKILL.md', ...filesUnder('references')]);
  const visited = new Set();
  function visit(name) {
    if (visited.has(name)) return;
    visited.add(name);
    const text = read(name);
    if (name !== 'SKILL.md') {
      assert.equal(path.extname(name), '.md');
      assert.notEqual(path.basename(name), 'SKILL.md');
      assert.doesNotMatch(text, /^---\nname:/);
    }
    for (const link of links(text)) {
      const [file, fragment] = link.split('#');
      const target = file ? path.posix.join(path.posix.dirname(name), file) : name;
      // The host adapter has its own packaging test; it is not imported upstream content.
      if (target === 'adapter.md' && !fragment) continue;
      assert.ok(docs.has(target), `unresolved ${name} -> ${link}`);
      if (fragment) assert.ok(read(target).includes(`\n## ${fragment}\n`), `missing heading ${name} -> ${link}`);
      visit(target);
    }
  }
  visit('SKILL.md');
  assert.deepEqual([...visited].sort(), [...docs].sort());
});

test('all upstream principle and helper names resolve to a local topic (including explicit limitations)', () => {
  for (const [group, inventory] of [['principles', principles], ['helpers', helpers]]) {
    const names = filesUnder(`references/${group}`).flatMap((file) =>
      [...read(file).matchAll(/^## ([a-z][a-z-]*)$/gm)].map((match) => match[1]));
    assert.deepEqual(names.sort(), inventory);
  }
});

test('attribution pins the input and preserves the complete component license', () => {
  assert.match(readFileSync(path.join(root, 'UPSTREAM.md'), 'utf8'), /ab87fbc2134ca71833bfb23e44ac4cb398960053/);
  assert.equal(createHash('sha256').update(readFileSync(path.join(root, 'LICENSE.upstream'))).digest('hex'),
    'bc957ca6bee02792566a1a028d105e02e247c6e77cf057061674273da77b200e');
});
