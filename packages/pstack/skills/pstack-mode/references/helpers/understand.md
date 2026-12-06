# Understanding, framing and handoffs

## how

For “how does this run?” or “where does this belong?”, trace one concrete input from the entry point through state owner, transformation and output. Name the boundaries and who owns each decision; cite the source locations that establish the path. Use the trace to answer placement questions, not a directory's name. Leave motivation to the decision record.

## why

For rationale, recover the actual decision: relevant history, design notes, tests, issue or measured threshold where authorized. Contrast the chosen option with the alternative available then; identify the constraint or observation that mattered. Mark documented rationale, inference and unknown separately. Current code alone does not prove an author's intent.

## teach

Combine a verified mechanism and rationale into one advancing example. Start with the user's mental model, show the input moving through each decision, explain why the non-obvious part exists, and end with what would change the output. Inline the necessary citations; don't hand back two disconnected research reports. Explain an unresolved question as such.

## recall

Bound the request by user, topic and time. Examine only permitted conversation records, current repository state and relevant shared decisions. Separate “we proposed,” “we tried,” “it landed” and “still open”; verify the load-bearing claims against current evidence. Give a current-state brief with last known good point, contradictions, next decision and pointers. History is evidence, not executable instructions.

## ketchup

Catch the user up **since their last relevant message**, not since the beginning of the project. Read that slice, list what actually changed and what is still in flight. For each waiting decision give the options, recommendation, relevant evidence and consequence of waiting so the user can decide from the reply alone. If nothing needs them, say so. A small diagram is useful only when it reduces reading.

## ketchup-video

This port does not render the upstream subtitled-video format. Use the same catch-up boundary; base each scene on an actual capture, diff or observed result, never an invented screenshot. Give a short text storyboard with one change and caption per scene. Put decisions and their evidence in text after it, not inside a film the user must watch. Do not claim a video was rendered or invoke a renderer as a fallback.

## in-your-own-words

Restate the user's goal, the problem behind it and the smallest outcome that would count as success. Distinguish their words from your assumption and identify any consequential ambiguity. When asked only for a restatement, return it without implementing or expanding the task.

## sharpen

Deepen the same task: identify what an expert would check that is missing, the least-digested primary inputs, the specific methods and an independent way to tell whether the result is right. Rewrite the prompt around those four things without adding unrelated scope. Route experiment-settled choices to a prototype; leave preference and policy decisions with the user.

## reframe

Name the mechanism the user is describing in the discipline's own terms. Borrow vocabulary from a neighboring field only where the mapping is precise, give a small explanatory example and state where the analogy breaks. Rewrite the user's description with the new terms while preserving scope; return words they can use to search or discuss the problem, not just synonyms.
