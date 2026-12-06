#!/usr/bin/env node
import { WIRE_LIMIT } from './wire.js'

// Do not create readable journals or ledger files, regardless of the shell umask.
process.umask(0o077)
async function stdinBytes() {
  const chunks = []
  let size = 0
  for await (const c of process.stdin) {
    size += c.length
    if (size <= WIRE_LIMIT) chunks.push(c)
  }
  // Drain to EOF even on overflow: premature pipe closure would turn a known
  // protocol rejection into an EPIPE/unknown outcome in the calling process.
  return size > WIRE_LIMIT ? Buffer.alloc(WIRE_LIMIT + 1) : Buffer.concat(chunks, size)
}
try {
  const [major, minor] = process.versions.node.split('.').map(Number)
  if (major < 22 || major === 22 && minor < 13) throw new Error('version')
  if (process.argv.length !== 3) throw new Error('usage')
  const cmd = process.argv[2]
  if (cmd === 'init') {
    const { configFromEnv, initialize } = await import('./ledger.js')
    initialize(configFromEnv())
  } else if (cmd === 'recover') {
    const { configFromEnv, openLedger } = await import('./ledger.js')
    const { recover } = await import('./lifecycle.js')
    const db = openLedger(configFromEnv())
    try {
      const report = recover(db)
      process.stdout.write(JSON.stringify(report) + '\n')
      if (report.quarantined) process.exitCode = 2
    } finally { db.close() }
  } else if (cmd === 'invoke') {
    const { invoke } = await import('./provider.js')
    process.stdout.write(JSON.stringify(await invoke(await stdinBytes())) + '\n')
  } else throw new Error('usage')
} catch {
  process.stderr.write('Pstack issue solver: command failed; check Node >=22.13, usage, trusted configuration and ledger.\n')
  process.exitCode = 1
}
