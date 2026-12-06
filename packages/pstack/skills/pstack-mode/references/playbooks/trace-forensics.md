# Trace forensics — read a fixed capture

1. Identify the authorized artifact, format, build, sampling interval and symbols. Preserve the original; this route analyzes the existing data and does not re-run the application. If the capture contains private data, reduce locally and report only necessary, sanitized evidence.
2. Give a reader or an available local parser the bounded task of reducing samples, frames or heap nodes into queryable rows. Keep identifiers linking aggregates to the original. Do not infer a call tree from file size or a screenshot of a summary.
3. For CPU, start with time by frame and follow callers on the hot path. For heap growth, follow retaining edges to a root. For a thread dump, distinguish running from waiting and identify the wait reason. Map the decisive frame to symbol, file and line; report missing mappings explicitly.
4. Compare like-for-like before and after captures if available. Without a paired confirmation, call the result the strongest **hypothesis** the artifact supports. Return artifact IDs, reduced finding, source attribution and confidence. No fix, recapture or live instrumentation is implicit.
