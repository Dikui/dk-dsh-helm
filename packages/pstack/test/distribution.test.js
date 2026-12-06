import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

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

  // issue-solver/v1 §2: a packed/offline consumer can invoke the declared binary.
  const bin = JSON.parse(readFileSync(join(installed, 'package.json'))).bin?.['pstack-issue-solver']
  assert.ok(bin, 'missing pstack-issue-solver bin')
  const request = { protocol:'issue-solver/v1', op:'get', runId:'unauthorized' }
  const response = execFileSync(process.execPath,[join(installed,bin),'invoke'], {
    encoding:'utf8',input:JSON.stringify(request),env:{ ELECTRON_RUN_AS_NODE:'1' },timeout:5000,
  })
  assert.equal(JSON.parse(response).code,'forbidden')

  const runtime = process.env.DSH_TEST_RUNTIME
  await t.test('installed DSH discovers and reads the packed entry from a separate consumer workspace', {
    skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed resolver manifest',
  }, async () => {
    const require = createRequire(runtime)
    const { Context } = require('@deepseek-ai/cordis')
    const { createScope, bindScopeParent } = require('@deepseek-ai/dsh-scope')
    const { loadOverlayPatches, composeEntries } = require('@deepseek-ai/dsh-app-boot')
    const { interpolate } = require('@deepseek-ai/cordis-plugin-loader')
    const workspace = join(temp, 'consumer')
    mkdirSync(workspace)
    const patches = loadOverlayPatches('dsh', join(installed, 'cordis.patch.yml'))
    const [row] = composeEntries([patches], assert.fail)
    const plugins = interpolate({ baseUrl: join(temp, 'host.js') }, row.config.plugins)
    // Resolve the plugin through this consumer's node_modules, never back into the source tree.
    const consumerRequire = createRequire(join(temp, 'host.js'))
    const policy = plugins.find(p => p.name === pack.name)
    assert.ok(policy, 'preset must mount the packed policy')
    const ctx = new Context()
    ctx.baseUrl = pathToFileURL(runtime).href
    try {
      await ctx.plugin(require('@deepseek-ai/dsh-system-prompt').default)
      await ctx.plugin(require('@deepseek-ai/dsh-skill').default)
      const key = {}, agent = {}
      const preset = createScope(ctx, key)
      bindScopeParent(agent, key)
      const fixture = join(workspace, '.dsh', 'skills', 'pstack-mode')
      mkdirSync(fixture, { recursive: true })
      writeFileSync(join(fixture, 'SKILL.md'), '---\nname: pstack-mode\ndescription: Same-name project fixture\n---\nThis is not the packaged entry.\n')
      const filesystem = plugins.find(p => p.name === '@deepseek-ai/dsh-skill-filesystem')
      await preset.ctx.plugin(require(filesystem.name), { ...filesystem.config, watch: false,
        dshHome: join(temp, 'dsh-home'), agentsHome: join(temp, 'agents-home'), bundledSkillDir: join(temp, 'empty') })
      await preset.ctx.plugin(await import(pathToFileURL(consumerRequire.resolve(policy.name)).href), policy.config)
      const lookup = { cwd: workspace, scope: agent }
      const candidates = await ctx.skills.list(lookup)
      assert.deepEqual(candidates.map(s => s.name), ['pstack-mode'])
      const skill = await ctx.skills.get('pstack-mode', lookup)
      assert.equal(skill?.resourceBase?.path, join(installed, entry), 'the project fixture must not replace the packed router')
      assert.deepEqual(skill.invocation, { modelInvocable: true, userInvocable: false })
      assert.match(skill.content, /\(adapter\.md\)/)
      assert.match(readFileSync(join(skill.resourceBase.path, 'adapter.md'), 'utf8'), /DSH/)
    } finally { await ctx.fiber.dispose() }
  })
})
