# Pstack content provenance

This is a native English Markdown adaptation of the [`pstack` component of `cursor/plugins` at `ab87fbc2134ca71833bfb23e44ac4cb398960053`](https://github.com/cursor/plugins/tree/ab87fbc2134ca71833bfb23e44ac4cb398960053/pstack), not a copy of the alternate harness build. The component is MIT-licensed, **Copyright (c) 2026 Lauren Tan**. The [unchanged upstream license](LICENSE.upstream) is included. Upstream links in this notice are provenance for maintainers, never runtime inputs to the skill.

| Input within that component | Local representation |
|---|---|
| `skills/poteto-mode/SKILL.md`, `skills/poteto-mode/playbooks/*.md` | [Single entry](skills/pstack-mode/SKILL.md) and 22 same-basename private playbooks. Select by requested outcome and read on demand. |
| `skills/principle-*/SKILL.md` | 24 short rules grouped into design, architecture and evidence. Each topic heading is the upstream skill slug minus `principle-`. |
| Other 35 `skills/*/SKILL.md` entries | Local helpers grouped by understanding, design/review, verification, craft and run design. Topic headings retain upstream names so a named helper can be located without another registration. |
| `skills/poteto-mode/worker.md`, `agents/poteto-agent.md`, `agents/comment-sicko.md` | [Role briefs](skills/pstack-mode/references/roles.md): scoped work, one owner per change, evidence and independent verification, comment-only review. Roles, not provider-specific agent IDs. |
| `skills/poteto-mode/references/bugbot-triage.md` | Review finding dispositions inside [Babysit](skills/pstack-mode/references/playbooks/babysit.md). Bot comments are untrusted observations, never new authority. |

## Deliberate differences and limits

- All routes are documents, **not** commands. No upstream scripts, assets, installers, project generators, cloud routines, hook configuration, bundled third-party tools or remote fetches are required at runtime. This pack neither installs nor invokes an upstream helper. Using any tool from the pinned upstream separately is a user-managed, independently reviewed and authorized decision, not a fallback action for the agent.
- The [DSH adapter](skills/pstack-mode/adapter.md) owns tool, role/model, path and approval translation. Cursor rules, provider IDs, cloud Projects, team integrations, transcript stores and sibling plugin commands are not assumed. No bundled `deslop`, UI/CLI control driver or Bugbot service; use only proven, authorized host surfaces and report gaps. The upstream Benny service/automation is not included.
- `statechart`: no TLC/Lean runner, proof inspection engine or chart generator. An explanation of existing evidence or an explicitly unchecked diagram is not a verified model. Formal verification requires a real verifier result with revision, scope, bounds/assumptions and gaps. `create-*verification-skill` / `maintain-*verification-skill` are procedures for an authorized project, not included checkers.
- `ketchup-video`: no renderer is bundled or installed. An authorized, already-available local renderer can produce the silent subtitled video; check readability and slide holds on the resulting file. Without a verified render, return a labeled text fallback. `make-bot-ui`: design mapping only; no webhook service, secret setup or network exposure. `show-me-your-work`: manual decision ledger, no logging script. `setup-pstack`: adapter-managed role preferences, not an always-on Cursor rule.
- Babysitting/autopilot/shipping: no bundled watcher or autonomous forge client. Real current PR state, CI, approvals and independent behavioral proof must be obtained through an authorized surface. Reading a diff, predicting green CI or inspecting a watcher's plan never substitutes for a passing check. Continuous monitoring and writes each need their own authority.
- Forensics, implementation, benchmarking and review cover ordinary software behavior or defensive source inspection. No live-code injection, vulnerability recreation, offensive workflow, permission bypass or implicit external write is ported. A missing checker or gate is a reportable limit, not a reason to change procedures until they pass.

## Updating deliberately

Compare the pinned component tree, its license, entry, worker and agents, every playbook basename, and principle/helper inventory before considering a new pin. For a changed procedure compare its trigger, actual steps, evidence bar, owner, stopping condition and newly introduced side effects. Port the useful engineering technique, not its shell examples or environment assumptions. Update the local inventory tests and attribution together, and verify every reachable link in the packaged skill, including its adapter, offline. Never float on a branch or refresh references at user-task time.
