import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

test('the installable bundle contains a single entry skill, its adapter and offline playbooks', async t => {
  const parent = realpathSync(tmpdir())
  const temp = realpathSync(mkdtempSync(join(parent, 'pstack-dist-')))
  t.after(() => {
    assert.equal(dirname(temp), parent)
    assert.equal(realpathSync(temp), temp)
    rmSync(temp, { recursive: true, force: true })
  })
  const args = ['pack', '--json', '--pack-destination', temp, '--ignore-scripts', '--offline']
  const command = process.env.npm_execpath
  const output = execFileSync(command ? process.execPath : 'npm', command ? [command, ...args] : args, {
    cwd: root, encoding: 'utf8', timeout: 30000,
  })
  const [pack] = JSON.parse(output)
  const files = pack.files.map(({ path }) => path)
  const entry = 'skills/pstack-mode'
  assert.deepEqual(files.filter(path => path.endsWith('/SKILL.md')), [`${entry}/SKILL.md`])
  for (const path of [
    `${entry}/adapter.md`, `${entry}/references/playbooks/bug-fix.md`,
    `${entry}/references/playbooks/investigation.md`, 'LICENSE.upstream', 'UPSTREAM.md',
    'README.md', 'cordis.patch.yml',
  ]) assert.ok(files.includes(path), `missing from tarball: ${path}`)
  const archive = join(temp, pack.filename)
  assert.equal(dirname(archive), temp)
  const installed = join(temp, 'node_modules', '@local', 'dk-dsh-pstack')
  mkdirSync(installed, { recursive: true })
  execFileSync('tar', ['-xzf', archive, '--strip-components=1', '-C', installed], { timeout: 15000 })
  // Check what a consumer can actually open outside the source checkout.
  for (const path of files.filter(path => path.startsWith('skills/'))) {
    assert.deepEqual(readFileSync(join(installed, path)), readFileSync(join(root, path)), path)
  }
  assert.equal(pack.version, readFileSync(new URL('../../../VERSION', import.meta.url), 'utf8').trim())

  const runtime = process.env.DSH_TEST_RUNTIME
  await t.test('installed DSH discovers and reads the packed entry from a separate consumer workspace', {
    skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed resolver manifest',
  }, async () => {
    const require = createRequire(runtime)
    const { FileSystemSkillProvider } = require('@deepseek-ai/dsh-skill-filesystem')
    const { loadOverlayPatches, composeEntries } = require('@deepseek-ai/dsh-app-boot')
    const { interpolate } = require('@deepseek-ai/cordis-plugin-loader')
    const workspace = join(temp, 'consumer')
    mkdirSync(workspace)
    const patches = loadOverlayPatches('dsh', join(installed, 'cordis.patch.yml'))
    const [row] = composeEntries([patches], assert.fail)
    const plugins = interpolate({ baseUrl: join(temp, 'host.js') }, row.config.plugins)
    const registration = plugins.find(p => p.name === '@deepseek-ai/dsh-skill-filesystem' && p.config?.bundledSkillDir)
    const control = { signal: new AbortController().signal, invalidate() {} }
    const provider = new FileSystemSkillProvider({ get() {}, logger: { warn: assert.fail } }, control, registration.config)
    try {
      const lookup = { cwd: workspace }
      const candidates = await provider.list(lookup)
      assert.deepEqual(candidates.map(s => s.name), ['pstack-mode'])
      const skill = await provider.get(candidates[0], lookup)
      assert.deepEqual(skill.invocation, { modelInvocable: true, userInvocable: false })
      assert.equal(skill.resourceBase.path, join(installed, entry))
      assert.match(skill.content, /\(adapter\.md\)/)
      assert.match(readFileSync(join(skill.resourceBase.path, 'adapter.md'), 'utf8'), /DSH/)
    } finally { await provider.dispose() }
  })
})
