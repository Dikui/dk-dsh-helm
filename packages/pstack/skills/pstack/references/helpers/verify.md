# Build and maintain evidence

**Delivering either `create-*` skill below:** Write the skill in the authorized target project, not in pstack or a user profile. Use a project root its DSH provider actually scans (normally `.dsh/skills/<name>/SKILL.md` with the filesystem provider). Choose a project-specific name; include YAML `name` and a `description` naming the target and trigger. Write the actual working directory, exact rerun command or tool invocation, prerequisites, local resource paths and how to interpret the result. No placeholders. From that project, load the new skill by name, confirm its resource base is the intended directory, and follow the freshly loaded instructions without relying on the author's session. Report the skill path, tested invocation, evidence location, result and scope. If writing, discovery or execution is blocked, name the missing condition and label the result a draft, not a verified skill.

## tdd

Use a cheap public test seam for an ordinary regression or when the user asks for test-first development. Express the visible failure, run it on the unchanged implementation and confirm it fails for the intended reason, not a broken fixture. Make the minimum fix, run the same check to green, then refactor and rerun adjacent affected tests. If only an expensive environment can demonstrate the behavior, say so and agree on the real verification surface rather than inventing a mock proof.

## benchmark-checklist

Before acting on a number, check seven things:

1. **Limiter:** profile separately from timing; explain why it is not twice as fast.
2. **Tuning parity:** same work, versions, settings and reasonable tuning for both arms.
3. **Physical bounds:** do back-of-envelope arithmetic on bytes, work and time; investigate impossible rates.
4. **Errors:** count failures and cancellations, don't time fast errors as successes.
5. **Repeatability:** alternate arm order, normally at least five runs each; report median and range.
6. **Relevance:** tie the input mix and end-to-end path to actual use. Label microbenchmarks as such.
7. **Work done:** validate correct outputs and completed work *inside* the interval, including deferred or async work. State cold/warm cache conditions.

For an unmet item, report its effect or withhold the conclusion. Don't round a noisy result into a win.

## create-verification-skill

Inspect the app's primary user surface, documented lifecycle, existing drive mechanism, observable outcomes and isolation limits. Write the project skill described above with launch/readiness, doctor, drive, proof and owned teardown. Seed a map of three to five features: entry points, preconditions, journey, expected end state, gotchas. From a fresh load, follow one mapped journey end-to-end: perform the real user action (not an internal setter), capture the resulting state and side effects, clean up only what the run owns and check that its evidence survives. Report which other journeys remain untested. If a stand-in was used, list what is still unverified on the target.

## maintain-verification-skill

Take the existing feature map and current code revision as inputs. Assign independent source readers per feature to flag moved entry points, changed preconditions or missing branches. Have one owner drive the authorized app instance through every mapped feature so workers do not collide. Compare observed behavior with the map, classify stale documentation vs genuine product defect vs blocked proof. Update only proven corrections in one reviewable unit; do not weaken expected behavior to fit the current app. Report unexercised entries.

## create-formal-verification-skill

Choose a small, high-cost correctness property that ordinary tests seldom cover. In the project skill, name the covered source symbols, state, transitions, invariants, assumptions and sync revision. Explain why the verifier fits, how its atomic actions correspond to the implementation, its bounds and what it omits. From a fresh load, use an already available, authorized verifier to establish the baseline, including any pre-existing findings. Do not weaken a property to turn a finding green.

With permission, make a harmless ordinary correctness regression in an isolated copy of the implementation, not just the abstract model (for example, a counter advances twice instead of once). Follow the generated instructions from that copy. A direct code verifier must detect the broken property; for a separate model, its documented code-to-model check must detect the divergence or exercise the changed implementation through the model's assertions. Merely editing a model to make it fail does not test the link. Record the expected property failure, not an unrelated build error. If missed, repair the verification procedure, not the product, and repeat. Restore the scratch change, confirm the input matches its starting revision and rerun the same check: it must return to the recorded baseline. Hand off the path, command, verifier version, bounds and all three results. Without the authorized run and restoration check, deliver a draft and name the missing evidence.

## maintain-formal-verification-skill

From the last confirmed sync revision, read changes to the covered code, including moved functions and new writers. Record the **old model's** result before editing. Classify no effect, model drift, intended promise change (cite evidence), or possible code defect. Update the model from the code, not to produce green; never weaken a property silently. Recheck at the stated bounds; distinguish a stale description from a current property failure by tracing model-to-code correspondence. Report in sync / updated / bug / blocked, assumptions and sensitivity evidence. Do not advance the sync marker for a blocked check or mix product fixes into model maintenance.

## statechart

Use an already-available project verifier **when authorized** and base the diagram on its actual output. Record the exact model revision and verification target. For TLA+/TLC, report the checked bounds, state count and invariant results; map named actions to transitions and label initial, terminal and waiting states. If it finds an ordinary correctness failure, show the shortest counterexample supported by that result. A successful finite run is not an unbounded proof.

For Lean, name the checked theorem and version; draw the dependency graph in plain language, identifying which lemmas support which steps. Distinguish verified derivations from custom axioms, admitted `sorry` gaps, unclosed goals and native-code assumptions. A visual summary is not a successful check. No upstream launcher or chart generator is bundled. If the verifier is unavailable or not authorized, interpret only trustworthy, matching existing results and say no new check ran; otherwise label the diagram an unchecked sketch.
