# Core design decisions

## laziness-protocol

When a small change grows layers, list the decisions being made. Move repeated decisions to a single owner and pass the result, not all inputs, to callers. Compare with deleting the unnecessary path. Prefer the smallest diff that meets the observed contract; fewer lines do not excuse a missing check.

## foundational-thinking

Before writing control flow, sketch the structure that should make the common case obvious. Name who owns each piece of state, who may mutate it and what independent actors would share. Verify the foundation with one real caller before building features on it; repeated downstream special cases suggest the structure is wrong.

## redesign-from-first-principles

When a new requirement arrives, sketch the design as if the requirement had existed from day one. Compare that shape with another flag or wrapper on the old design. Choose the smallest honest path to the coherent end state, accounting for real compatibility obligations; do not preserve workarounds merely because they exist.

## attack-the-premise

If two proposed fixes fail the same gate and share an assumption, stop proposing variants. Write the assumption as a falsifiable statement and observe it directly. For example, check whether the slow path actually runs before tuning it again. Record the observation and retire the branch of hypotheses if it is false.

## subtract-before-you-add

Before extending a layer, identify dead branches, duplicate conversions and unused stubs. Verify they have no live contract or caller, remove them in a reviewable unit, then re-evaluate what still needs adding. A permission check or public compatibility path is not dead weight just because one caller doesn't use it.

## minimize-reader-load

Take a concrete question (“who can change this value?”) and count the jumps and mutable facts needed to answer it. Collapse one-caller pass-throughs that hide no decision, narrow the lifetime of mutable state and colocate related decisions. Rewalk the question; shorter code that requires remembering more state is not an improvement.

## outcome-oriented-execution

For an agreed migration, write down the final ownership model and the real deployment boundaries. Sequence checked units toward that target; reject temporary glue whose only purpose is preserving an intermediate shape nobody ships. If versions really coexist, record the compatibility window and the condition for retiring it instead of skipping it.

## experience-first

Compare alternatives from the user's seat: what they see, how many decisions they make, how failure is recovered and how long the path feels. Prefer one complete, usable journey to several partly working features. Verify the actual journey rather than assuming the easiest implementation is the best experience.

## exhaust-the-design-space

For a novel interaction or unfamiliar architectural fork, identify two or three genuinely different shapes. Give them the same representative task and constraints; inspect working examples side by side. Choose based on observations, name the tradeoff and stop exploring once it cannot change the choice. See [Prototype](../playbooks/prototype.md).

## build-the-lever

For repeated edits or nontrivial verification, look for a reusable transformation or check instead of performing opaque manual steps. Start on a small representative sample, inspect its diff or output, then expand only when authorized. Leave a reviewer a reproducible input and expected result. Use existing project facilities; this principle does not authorize downloading or executing a tool.
