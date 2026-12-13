// Medium/spec: one compressor per profile. billion-context owns compression where
// it is installed, so no Helm preset may mount dsh's native compaction beside it.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const modes = ['swarm', 'pstack']
const runtime = process.env.DSH_TEST_RUNTIME
const installed = { skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed DSH resolver manifest' }

// Compose one preset and interpolate its rows the way the Loader does at mount,
// with profileContext reporting the bundles this process started from.
function composePreset(require, mode, startedBundles) {
  const { loadOverlayPatches, composeEntries } = require('@deepseek-ai/dsh-app-boot')
  const { interpolate } = require('@deepseek-ai/cordis-plugin-loader')
  const file = fileURLToPath(new URL(`../packages/${mode}/cordis.patch.yml`, import.meta.url))
  const rows = composeEntries([loadOverlayPatches('dsh', file)], assert.fail)
  const preset = rows.find(row => row.name === '@deepseek-ai/dsh-agent-preset')
  assert.equal(preset?.config.id, mode)
  const ctx = {
    baseUrl: new URL('./', pathToFileURL(file)),
    get: name => (name === 'profileContext' ? { startedBundles } : undefined),
  }
  return interpolate(ctx, preset.config.plugins)
}

test('billion-context stays the only compressor in every Helm preset', installed, () => {
  const require = createRequire(runtime)
  for (const mode of modes) {
    const compaction = startedBundles =>
      composePreset(require, mode, startedBundles).find(row => row.id === 'compaction').config
    const withBili = compaction(['dk-dsh-helm', 'billion-context'])
    assert.deepEqual(
      withBili.filter(row => row.disabled === true).map(row => row.id),
      ['compaction-basic', 'command-compact'],
      `${mode}: bili owns compression, so dsh compaction and /compact stay unmounted`,
    )
    assert.equal(withBili.find(row => row.id === 'tool-result-pruner').disabled, undefined, `${mode}: pruning is not compression`)
    const without = compaction(['dk-dsh-helm'])
    assert.deepEqual(without.filter(row => row.disabled === true), [], `${mode}: native compaction without bili`)
    assert.equal(without.find(row => row.id === 'compaction-basic').disabled, false, `${mode}: compaction-basic mounts`)
    const other = compaction(['dk-dsh-helm', 'billion-context-extras'])
    assert.equal(other.find(row => row.id === 'command-compact').disabled, false, `${mode}: matches the bundle name exactly`)
  }
})
