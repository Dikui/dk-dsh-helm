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

Start at the user's last message before this request. Show what happened in at most ten slides: one evidenced point per slide, built from actual captures, diffs or measured data. Label each outcome done, pending, failed or unchecked as appropriate. If a visible change has no capture, say so instead of drawing the missing screen. Put decisions needing a reply in text below the video.

When the user authorizes local rendering and a suitable renderer is already available, render a silent landscape video in an authorized output location outside the repo. Use the slides as frames, not a screen recording. Give each slide one short, burned-in subtitle in a separate bottom strip. Keep it fully on screen for at least one second per three **new words**, excluding transitions. Count the subtitle and new or changed labels (all words on slide one), not words inside screenshots.

Check the rendered file, not the planned timeline: sample one frame per slide at chat size for legibility and overlap. Measure each hold by comparing the output frames with the fully visible slide. Fix short holds or hidden captions, render again and repeat the check before delivering. Never install a renderer automatically. If rendering isn't available or authorized, or the output cannot be verified, give a text catch-up or storyboard and the waiting decisions. Say explicitly whether no video was produced or the render could not be verified.

## in-your-own-words

Restate the user's goal, the problem behind it and the smallest outcome that would count as success. Distinguish their words from your assumption and identify any consequential ambiguity. When asked only for a restatement, return it without implementing or expanding the task.

## sharpen

Deepen the same task: identify what an expert would check that is missing, the least-digested primary inputs, the specific methods and an independent way to tell whether the result is right. Rewrite the prompt around those four things without adding unrelated scope. Route experiment-settled choices to a prototype; leave preference and policy decisions with the user.

## reframe

Start from the user's description and artifacts. If two mechanisms fit, give the observable difference before choosing a term. Rank the terms by the decisions they change: for each, explain it plainly, point to the part of the user's design it names, and give one concrete question the user can now ask.

Verify a primary source for each core term: open the actual project documentation, paper or implementation and locate an example that uses the term **in this sense**. Cite that passage or symbol; a search snippet, repeated definition or merely similar design is not evidence of usage. If no permitted source confirms the usage, omit the term or label it a proposed analogy, not industry convention. For neighboring fields, state what transfers and where the analogy breaks. End by rewriting the user's description in the verified vocabulary without changing its scope.
