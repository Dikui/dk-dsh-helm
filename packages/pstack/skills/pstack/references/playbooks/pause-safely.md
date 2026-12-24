# Pause safely — leave a recoverable boundary

1. On a stop request, stop admitting new work immediately. Identify outstanding owners, jobs, edits and external requests already in flight. Ask workers to stop at a safe boundary with a final receipt. Stop only your own jobs where cancellation is safe; report anything not confirmed stopped.
2. Inventory the exact branch/base/head, scoped modified and untracked paths, last verified unit and partial unit. Preserve uncommitted work as-is. Do not stash, commit, delete, push or modify another actor's changes just to get a clean status; ask before an additional persistence action.
3. Give the operator a resume note: objective, finished evidence, open changes, pending checks, held permissions, known hazards and the **first next action** with its expected observation. Include only authorized artifact pointers, not private transcripts or secrets.
4. Once paused, do not resume or schedule wakeups by inference. On a later human request use [Session pickup](session-pickup.md) to reconcile that note with current state.
