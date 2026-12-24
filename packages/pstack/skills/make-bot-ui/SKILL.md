---
name: make-bot-ui
disable-model-invocation: true
user-invocable: true
description: Diagram local mock interaction ownership and approval boundaries for external bot/webhook flows without live provisioning. Invoke explicitly with /make-bot-ui.
---

# /make-bot-ui

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

**Mapping only.** Upstream assumes a cloud bot, webhook routine, secret-request channel and network exposure. None are provided by this content pack. If asked, diagram a local mock interaction and describe who would own each transition, what acknowledgement would mean and which approvals are missing. Do not provision endpoints, request secrets, send a webhook, expose a listener or fabricate a live result.

Full context: [operate.md](../pstack/references/helpers/operate.md#make-bot-ui).
