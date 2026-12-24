---
name: principle-migrate-callers-then-delete-legacy-apis
disable-model-invocation: true
user-invocable: true
description: "Apply Pstack engineering principle \"migrate-callers-then-delete-legacy-apis\" — For an internal replacement, identify all callers and indirect uses, including registries, strings, generated artifacts and persistence. Invoke explicitly with /principle-migrate-callers-then-delete-legacy-apis."
---

# /principle-migrate-callers-then-delete-legacy-apis

**First read the [DSH adapter](../pstack/adapter.md).** Apply this engineering principle to the active design, code change or review decision, and cite it only alongside the specific decision it changed.

For an internal replacement, identify all callers and indirect uses, including registries, strings, generated artifacts and persistence. Move callers in one verified wave, remove the old entry point and search for residual uses. Test a real end-to-end caller. For a public or independently deployed client, make the compatibility contract and retirement plan explicit instead of breaking it silently.

Full context: [architecture.md](../pstack/references/principles/architecture.md#migrate-callers-then-delete-legacy-apis).
