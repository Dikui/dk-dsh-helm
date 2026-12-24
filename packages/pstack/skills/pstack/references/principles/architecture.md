# Architecture decisions

## model-the-domain

If several files branch on the same valid combinations, draw the states, events and ownership once. Choose a representation that expresses them: a tagged state machine for transitions, a registry for keyed variants, a table for fixed facts, a reducer for event-driven state. Walk a normal and a forbidden transition; consumers should not need another copy of the rules.

## boundary-discipline

Find where data changes trust or representation: configuration, network, storage, CLI or framework boundary. Validate or decode there, preserve a useful error, then pass a typed domain value to pure interior logic. Keep authorization where it is enforced; data validation is not proof of authorization. Avoid repeated internal guards for impossible states.

## type-system-discipline

Start at the authoritative schema. Derive dependent shapes instead of duplicating them, distinguish semantic primitives with branded types where mix-ups matter, and use discriminated variants instead of incompatible optional flags. Parse unknown external data once and check every variant at consumers. A broad assertion or non-null cast does not prove the invariant.

## make-operations-idempotent

For a retryable lifecycle step, specify the desired end state and every partial prior state. Prefer “ensure the desired state” to “always add once more”; read current state or use a stable identity for a repeated operation. Exercise interrupted and repeated completion and check for duplicate effects. Idempotence does not authorize repeating an external write.

## migrate-callers-then-delete-legacy-apis

For an internal replacement, identify all callers and indirect uses, including registries, strings, generated artifacts and persistence. Move callers in one verified wave, remove the old entry point and search for residual uses. Test a real end-to-end caller. For a public or independently deployed client, make the compatibility contract and retirement plan explicit instead of breaking it silently.

## separate-before-serializing-shared-state

When actors collide on a file, branch, key or object, ask first if they need the same mutable resource. Give each actor its own output and combine at one owned boundary. If a single shared value is the real invariant, give it one structural writer or transaction with a clearly defined order. Verify the overlapping case; a convention that everyone waits is not serialization.
