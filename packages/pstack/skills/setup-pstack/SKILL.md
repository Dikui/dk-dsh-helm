---
name: setup-pstack
disable-model-invocation: true
user-invocable: true
description: Inspect and configure DSH role model routing, fallbacks and project-local persistence via the Pstack adapter. Invoke explicitly with /setup-pstack.
---

# /setup-pstack

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Map intent to the [DSH adapter](../pstack/adapter.md): identify the requested role, eligible host routes and budget, and show the effective choice and fallback. Defaults are not model entitlements. If the user asks to persist choices, use the adapter's project-local process, not Cursor global rules. Without an authorized route, continue only as the adapter permits and label any loss of reviewer independence.

Full context: [operate.md](../pstack/references/helpers/operate.md#setup-pstack).
