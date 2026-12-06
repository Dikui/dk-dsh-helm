# Autopilot-stack — prepare a dependent stack, never merge it

1. Identify exactly which PRs form the stack. Map child → immediate parent and expected base/head; stop on missing, circular or ambiguous links. Record operation ceiling and hold conditions. Preserve unrelated branches and changes.
2. Process bottom up. An owner verifies their patch relative to its immediate parent, addresses in-scope changes and records tests and independent user-surface results. Coordinate shared dependencies rather than letting each owner repair the entire stack.
3. If a parent moves, only its dependent descendants may need restacking. Propose the intended bases and assess how others use these branches. Shared-history writes need specific authority and all host/forge protections. Compare the old and new child patch to distinguish a base change from a behavior change; conflicts require semantic review, not mechanical acceptance.
4. Require fresh CI for each new head and fresh proof for changed behavior or integration. A green child built against a stale parent is not ready. Return the ordered stack, exact commits, gate receipts, first blocked dependency and which descendants are waiting.
5. Stop at **verified and ready**. Do not merge, enable automatic landing, or change the destination to work around a hold. If the user later asks to land it, switch explicitly to [Shipping](shipping.md).
