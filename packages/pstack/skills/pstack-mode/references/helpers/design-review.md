# Design and review helpers

## architect

Trace every system the change touches. Sketch two shapes with concrete data types, signatures, module boundaries and a real caller. Compare which shape gives each piece of state one owner, each operation one obvious path and callers the least knowledge. Revisit the design if implementers need repeated workarounds. For a consequential fork, use an arena instead of letting the first sketch become the decision.

## arena

Use for a **single deliverable with competing shapes**. Give isolated candidates the same original brief, constraints, allowed workspace and 3–6 predeclared criteria. No candidate reads another before submission. Compare complete outputs, not self-ratings. Use independent or blinded judging when available; the lead reads all outputs and records scores, counterevidence and the choice. Pick one coherent base, graft only specific stronger parts and reverify the integrated result. Never average incompatible designs. If only sequential drafts are possible, disclose that they are not independent.

## swarm

Use when the answer needs **many observations**, not competing designs merged into one. Declare mode up front: cover distinct lanes, race to a single checkable result, or compare and rank every result. State the stopping rule (all lanes vs first verified pass), input revision, evidence format and each worker's ownership. Independent samples must really be independent; don't call repeated copies of one run coverage. Drain or safely stop remaining owned work, check the receipts, identify gaps and return one ledger with PASS / ISSUES / BLOCKED per lane. A partial sample cannot certify an entire surface.

## interrogate

For an ordinary design or correctness claim, write down what would falsify it. Give independent reviewers distinct perspectives such as data shape, caller assumptions and ordinary edge conditions. Require a source citation and a safe discriminating behavior check for each functional claim. A separate verifier checks disputed findings; deduplicate by root cause and report confirmed, refuted and unverified counts. No product edits in the review. Security concerns receive defensive source review and mitigation recommendations only, not testing for exploitation or vulnerability reproduction.

## blast-radius

Ask: “This change is safe for callers outside the diff **because what must remain true**?” State that predicate before looking for reassurance. Trace reverse dependencies, stored formats, configuration, indirect dispatch and other processes that share the affected contract. Find a concrete consumer most likely to contradict it. Check the real boundary on before/after versions where permitted; static references, mocks and a caller's opinion are weaker evidence. Report the safety predicate, affected consumers, strongest check, uncovered edges and confidence. No evidence for a consumer means unknown, not safe.
