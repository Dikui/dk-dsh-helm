# Runtime forensics — diagnose a running system

1. Identify the authorized instance, ordinary workload, symptom and time window. Use an existing supported, non-invasive observation surface. Ask for a sanitized capture if instrumentation is unavailable; do not attach to unrelated processes, inject code or obtain additional access.
2. Match evidence to symptom: CPU samples and a call tree for a busy loop, thread wait reasons for a stall, memory growth across equivalent cycles plus a retainer path to a root for a leak. Note what the instrument perturbs. A single high heap size is not evidence of retention.
3. Reduce the capture to the busy frame, blocked operation or growing retained type. Follow it to a source symbol and line in the matching build. Seek a separate confirming signal: repeated samples in the same frame, a wait with a known outstanding dependency, or objects that remain reachable after normal cleanup.
4. Hand back capture interval, observation, cited source, corroboration and limits. If only a saved artifact is available use [Trace forensics](trace-forensics.md). No product edit is implied; propose the next observation or follow-on repair separately.
