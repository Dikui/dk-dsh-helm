# Evidence, delegation and learning

## prove-it-works

State the claim, then check the actual artifact that could contradict it: read the resulting stored value, use the feature via its public input, inspect the integrated diff or compare before/after output. Record input, revision and observation. A successful build, planned check or worker report is not a substitute for the promised behavior.

## fix-root-causes

Trace the symptom back to the first point where a valid input becomes wrong. Distinguish a legitimate boundary condition from an invalid state created upstream. Guard the former; fix the latter at its source and preserve the regression case. If multiple explanations remain, get the next distinguishing observation instead of adding defensive special cases everywhere.

## sequence-verifiable-units

For a sweep, migration or stacked delivery, choose units that each leave a meaningful checked state. Order prerequisites first, demonstrate a failing regression before its repair, and verify each unit before moving to dependent work. Also test interactions at the end; a list of green slices is not by itself a green system.

## test-behavior-not-implementation

Write down what the caller should experience, including relevant errors and persistent effects. Drive a public boundary, assert that outcome and retain a case that would fail for the wrong behavior. A test should survive a private function rename or equivalent refactor. Assert a particular internal sequence only when it is itself a contract, such as observable ordering.

## explain-the-number

Before using a speedup or score, state what it measures and what limits it. Count successful work, check errors and physical bounds, profile outside the measurement, and compare repeated equivalent runs. A fast answer that skipped the work is not a win. If the mechanism or variance remains unknown, report the number as provisional. See [benchmark-checklist](../helpers/verify.md#benchmark-checklist).

## guard-the-context-window

Bound the search: one question, named files or captures, and a time or iteration budget per phase. For independent readings, request a short conclusion with exact evidence pointers and unresolved questions instead of importing whole logs. Keep the lead's context for decisions and check the cited source before relying on it. Do not delegate private material to another service without authorization.

## never-block-on-the-human

Within a clear grant, do the reversible work that can settle a question: trace an existing invariant or compare two local examples rather than asking the user to guess. State the assumption and result so they can correct it. Stop for preference, ambiguity with material consequences, missing access, new scope or any required approval. Reversibility is **not** permission.

## encode-lessons-in-structure

When the same correction recurs, locate the earliest enforceable boundary. Prefer a type, invariant or actionable lint to another paragraph of guidance. Show that the check rejects a known ordinary mistake, accepts the valid case and helps the reader fix it. Keep prose only for the part a structural check cannot express.
