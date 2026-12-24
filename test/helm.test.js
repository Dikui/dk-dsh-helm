// Medium/spec: one Helm archive must work in a consumer with no legacy bundles or source checkout.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'

const helm = 'dk-dsh-helm'
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const roles = { boost: ['worker', 'reviewer'], teamwork: ['implementer', 'explorer', 'reviewer', 'auditor'] }

function installArchive(t) {
  const parent = realpathSync(tmpdir()), dir = mkdtempSync(join(parent, 'helm-consumer-'))
  t.after(() => {
    assert.equal(dirname(realpathSync(dir)), parent)
    rmSync(dir, { recursive: true, force: true })
  })
  const npm = (cwd, ...args) => {
    const cli = process.env.npm_execpath
    return execFileSync(cli ? process.execPath : 'npm', cli ? [cli, ...args] : args, {
      cwd, encoding: 'utf8', timeout: 60000,
      env: { ...process.env, npm_config_cache: join(dir, 'cache'), npm_config_offline: 'true', npm_config_ignore_scripts: 'true', npm_config_audit: 'false', npm_config_fund: 'false' },
    })
  }
  const [archive] = JSON.parse(npm(new URL('../', import.meta.url), 'pack', '--json', '--pack-destination', dir))
  assert.deepEqual(archive.files.filter(f => f.path.endsWith('package.json')).map(f => f.path), ['package.json'])
  const anchor = join(dir, 'package.json')
  writeFileSync(anchor, JSON.stringify({ private: true, dependencies: { [helm]: `file:./${archive.filename}` }, dsh: { profile: { bundles: [helm] } } }))
  // Supply the locked dependency from the checkout, not a registry or the user's npm cache.
  const zod = createRequire(import.meta.url).resolve('zod/package.json')
  npm(dir, 'install', '--no-save', '--install-links', '--package-lock=false', dirname(zod))
  const consumer = createRequire(anchor), installed = dirname(consumer.resolve(`${helm}/package.json`))
  const manifest = json(join(installed, 'package.json'))
  assert.equal(installed, join(dir, 'node_modules', helm))
  assert.equal(manifest.name, helm)
  const version = readFileSync(join(installed, 'VERSION'), 'utf8').trim()
  const lock = json(new URL('../package-lock.json', import.meta.url))
  assert.deepEqual([manifest.version, lock.version, lock.packages[''].version], [version, version, version])
  assert.equal(manifest.dependencies.zod, json(consumer.resolve('zod/package.json')).version)
  return { dir, consumer, installed, manifest }
}

test('a clean consumer installs one Helm tarball', async t => {
  const { dir, consumer, installed, manifest } = installArchive(t)
  await t.test('packed Host and role exports load with their display resources', async () => {
    for (const suffix of ['', '/boost', '/boost/policy', '/boost/reveal', '/pstack', '/teamwork', '/teamwork/policy']) {
      const spec = helm + suffix
      const mod = await import(pathToFileURL(consumer.resolve(spec)))
      assert.equal(typeof (suffix === '/boost/reveal' ? mod.armReveal : mod.apply), 'function', spec)
      assert.match(readFileSync(consumer.resolve(`${spec}/icon`), 'utf8'), /<svg\b/, spec)
      for (const lang of ['en', 'zh']) {
        const { meta } = json(consumer.resolve(`${spec}/locale/${lang}.json`))
        assert.ok(meta.title?.trim() && meta.description?.trim(), `${spec} (${lang})`)
      }
    }
  })
  await t.test('the installed swarm-seat command prints its help', () => {
    const bin = join(dir, 'node_modules', '.bin', process.platform === 'win32' ? 'swarm-seat.cmd' : 'swarm-seat')
    assert.match(execFileSync(bin, ['--help'], { cwd: dir, encoding: 'utf8', shell: process.platform === 'win32' }), /Usage: swarm-seat /)
  })
  await t.test('the packed web entry registers a factory under the root package ID', () => {
    assert.equal(manifest.dsh.client.platform, 'web')
    const modules = []
    // Capture the loader registration, without a browser or mounting any UI.
    runInNewContext(readFileSync(consumer.resolve(`${helm}/client`), 'utf8'), { window: { __ModuleLoader__: { load: mod => modules.push(mod) } } })
    assert.deepEqual(modules.map(mod => mod.id), [helm])
    assert.equal(typeof modules[0].factory, 'function')
  })
  const runtime = process.env.DSH_TEST_RUNTIME
  await t.test('DSH composes all four Host/skill entrypoints and internal command role presets with zero top-level Modes', {
    skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed DSH resolver manifest',
  }, () => {
    const { loadProfileDirectory, composeEntries } = createRequire(runtime)('@deepseek-ai/dsh-app-boot')
    const profile = loadProfileDirectory('dsh', dir, runtime)
    assert.deepEqual(profile.skippedBundles, [])
    assert.deepEqual(profile.layers.map(l => [l.packageName, l.packageDir]), [[helm, installed]])
    const rows = composeEntries([profile.layers[0].patches, profile.patches], assert.fail)
    const presets = rows.filter(r => r.name === '@deepseek-ai/dsh-agent-preset')
    assert.deepEqual(
      rows.filter(r => !presets.includes(r)).map(r => r.name).sort(),
      [helm, `${helm}/boost`, `${helm}/pstack`, `${helm}/teamwork`],
    )
    const expected = {}
    for (const [mode, names] of Object.entries(roles)) {
      for (const role of names) expected[`dk-${mode}-${role}`] = [[`${helm}/${mode}/policy`, role]]
    }
    assert.deepEqual(presets.map(r => r.config.id).sort(), Object.keys(expected).sort())
    for (const { config: { id, plugins } } of presets) {
      const own = plugins.filter(p => p.name.startsWith(`${helm}/`)).map(p => [p.name, p.config?.role])
      assert.deepEqual(own, expected[id], id)
    }
  })
})
