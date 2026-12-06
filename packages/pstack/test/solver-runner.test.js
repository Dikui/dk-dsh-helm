// issue-solver/v1 §4–6 (small/spec): public worker seam, no real model or profile.
import assert from 'node:assert/strict'
import test from 'node:test'
import { executeTask } from '../solver/runner.js'

test('absent explicit headless runtime fails closed without binding an execution', async () => {
  let bound = false
  const result = await executeTask({ deadlineMs: Date.now() + 60000 }, {
    runId: 'offline', signal: new AbortController().signal, config: {}, onExecution: () => { bound = true },
  })
  assert.equal(result.status, 'failed'); assert.equal(result.code, 'model_unavailable'); assert.equal(bound, false)
})
