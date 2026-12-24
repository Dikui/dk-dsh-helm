---
name: statechart
disable-model-invocation: true
user-invocable: true
description: Derive a verified state/transition or theorem dependency summary from actual TLA+/TLC or Lean checker output. Invoke explicitly with /statechart.
---

# /statechart

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Use an already-available project verifier **when authorized** and base the diagram on its actual output. Record the exact model revision and verification target. For TLA+/TLC, report the checked bounds, state count and invariant results; map named actions to transitions and label initial, terminal and waiting states. If it finds an ordinary correctness failure, show the shortest counterexample supported by that result. A successful finite run is not an unbounded proof.

For Lean, name the checked theorem and version; draw the dependency graph in plain language, identifying which lemmas support which steps. Distinguish verified derivations from custom axioms, admitted `sorry` gaps, unclosed goals and native-code assumptions. A visual summary is not a successful check. No upstream launcher or chart generator is bundled. If the verifier is unavailable or not authorized, interpret only trustworthy, matching existing results and say no new check ran; otherwise label the diagram an unchecked sketch.

Full context: [verify.md](../pstack/references/helpers/verify.md#statechart).
