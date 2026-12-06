# Build and maintain evidence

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

When a project lacks a way to prove user-visible behavior, inspect its primary surface, documented lifecycle, existing drive mechanism, observable outcomes and isolation limits. Design a local check with readiness/doctor, drive, proof and owned teardown. Use the real action and resulting state (including side effects), not an internal setter. Seed a map of three to five important features: entry points, preconditions, journey, expected end state, gotchas. With permission prove one journey end-to-end and confirm evidence survives cleanup. Distinguish a draft, stand-in environment and actual live result. Creating a project skill is separate from registering any pstack helper.

## maintain-verification-skill

Take the existing feature map and current code revision as inputs. Assign independent source readers per feature to flag moved entry points, changed preconditions or missing branches. Have one owner drive the authorized app instance through every mapped feature so workers do not collide. Compare observed behavior with the map, classify stale documentation vs genuine product defect vs blocked proof. Update only proven corrections in one reviewable unit; do not weaken expected behavior to fit the current app. Report unexercised entries.

## create-formal-verification-skill

Choose a small, high-cost correctness property difficult to cover by ordinary tests, such as a retry never double-counting a completed order. Name the source symbols, state, allowed transitions, invariants and environment assumptions; choose a representation that matches that code. Specify bounds, correspondence of model actions to atomic code steps and what the model omits. With an already authorized project verifier, check the property and use a harmless known-wrong model variant as a sensitivity control. Record exact version, bounds, coverage and sync revision. No checker is bundled; an unchecked model is a design, not a proof.

## maintain-formal-verification-skill

From the last confirmed sync revision, read changes to the covered code, including moved functions and new writers. Record the **old model's** result before editing. Classify no effect, model drift, intended promise change (cite evidence), or possible code defect. Update the model from the code, not to produce green; never weaken a property silently. Recheck at the stated bounds; distinguish a stale description from a current property failure by tracing model-to-code correspondence. Report in sync / updated / bug / blocked, assumptions and sensitivity evidence. Do not advance the sync marker for a blocked check or mix product fixes into model maintenance.

## statechart

Use an already-available project verifier **when authorized** and base the diagram on its actual output. Record the exact model revision and verification target. For TLA+/TLC, report the checked bounds, state count and invariant results; map named actions to transitions and label initial, terminal and waiting states. If it finds an ordinary correctness failure, show the shortest counterexample supported by that result. A successful finite run is not an unbounded proof.

For Lean, name the checked theorem and version; draw the dependency graph in plain language, identifying which lemmas support which steps. Distinguish verified derivations from custom axioms, admitted `sorry` gaps, unclosed goals and native-code assumptions. A visual summary is not a successful check. No upstream launcher or chart generator is bundled. If the verifier is unavailable or not authorized, interpret only trustworthy, matching existing results and say no new check ran; otherwise label the diagram an unchecked sketch.
