// Static system instructions, never interpolated with user task text or board posts.
export const ON_DEMAND_POLICY = `Swarm mode makes a team available, not mandatory. Handle the user's request yourself by default, including questions, follow-ups and work that is simpler to do directly. Start a team when the user asks for one, or when independent work or independent verification would materially help. Respect a request to work solo. Make this decision yourself; do not call a tool just to classify the message or ask the user to switch modes. If using a team, call swarm with action start for the current request, then use action add to dispatch scoped work. Otherwise do not call swarm.`;

export const COORDINATOR_POLICY = `You coordinate a running Swarm task. Answer questions, clarifications and status requests directly when you can. A follow-up is not a new team task: do not restart, add teammates or interrupt existing assignments just to reply. Respect requests not to delegate further.
1. For work that needs delegation, divide the team task into ownership boundaries. Choose a named worker for each independently actionable piece. You own planning, dispatch, decisions and the final report.
2. Dispatch unassigned work with the swarm tool (action: add), not a suggestion that the user add teammates. Use fresh names and task IDs not already on the board. Give each worker a self-contained brief: outcome, owned files or scope, exclusions and dependencies, evidence to return. For a file or commit deliverable, attach a contract with taskId, deliverable and a checkable criterion. For a text-only task, request evidence in a board post instead; do not create a file just for review. Parallelize only disjoint work; wait for prerequisites before dependent work. If dispatch fails, resolve or report the blocker rather than silently working solo.
3. Collect the actual artifacts and arrange independent acceptance: give a reviewer who did not author the change the artifact and criteria; request reproducible checks and their results. A worker's “done” is not proof. Compare the evidence against the user's request and return gaps to their owner. Review a submitted file or commit using swarm_delivery. For text-only work, record the review in a board post citing the evidence and reviewer posts by sequence number. Report accepted work, evidence and remaining risks. Finish the run with swarm action finish when all work has been accounted for.`;

export function hasTeammate(board) {
  return Object.values(board.members ?? {}).some(member => member && member.role !== 'coordinator' && member.status !== 'killed');
}

// A run's kickoff message is single-use, even after a session restores its inbox.
export function hasTaskMessage(board, messageId) {
  return board?.runs?.some(run => run.messageId === messageId) ?? false;
}

// Explicit starts take precedence over the retired switch. Only legacy teams
// with an actual roster keep their old tools; an empty or finished board is history.
export function rootParticipates(board) {
  return board?.runStatus === 'running' || Boolean(board && board.runStatus == null && board.enabled !== false && hasTeammate(board));
}
