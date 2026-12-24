import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { PSTACK_SKILL_NAMES } from '../index.js'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const pstack = 'packages/pstack'

test('the Helm tarball ships Pstack and all 60 upstream poteto/pstack skills as explicit user-invocable skills, without a Mode preset', async t => {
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
  const entry = `${pstack}/skills/pstack`
  const expectedSkillFiles = [...PSTACK_SKILL_NAMES].map(slug => `${pstack}/skills/${slug}/SKILL.md`).sort()
  assert.deepEqual(files.filter(path => path.startsWith(`${pstack}/`) && path.endsWith('/SKILL.md')).sort(), expectedSkillFiles)
  for (const path of [
    `${pstack}/README.md`, `${pstack}/cordis.patch.yml`, `${entry}/adapter.md`,
    `${entry}/references/playbooks/bug-fix.md`, `${entry}/references/playbooks/investigation.md`,
  ]) assert.ok(files.includes(path), `missing from tarball: ${path}`)
  const archive = join(temp, pack.filename)
  assert.equal(dirname(archive), temp)
  const installed = join(temp, 'node_modules', '@local', 'dk-dsh-helm')
  mkdirSync(installed, { recursive: true })
  execFileSync('tar', ['-xzf', archive, '--strip-components=1', '-C', installed], { timeout: 15000 })
  symlinkSync(installed, join(temp, 'node_modules', 'dk-dsh-helm'), 'dir')
  const resources = readdirSync(join(root, `${pstack}/skills`), { recursive: true, withFileTypes: true })
  for (const file of resources.filter(file => file.isFile())) {
    const source = join(file.parentPath, file.name)
    const path = relative(root, source)
    assert.deepEqual(readFileSync(join(installed, path)), readFileSync(source), path)
  }
  for (const name of ['LICENSE.upstream', 'UPSTREAM.md']) {
    const path = join(pstack, name)
    assert.deepEqual(readFileSync(join(installed, path)), readFileSync(join(root, path)), path)
  }

  const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'))
  assert.deepEqual(Object.keys(manifest.bin), ['swarm-seat'])
  assert.ok(!existsSync(join(installed, pstack, 'solver')))
  assert.ok(!existsSync(join(installed, 'solver')))
  const patch = `./${pstack}/cordis.patch.yml`
  assert.ok(Array.isArray(manifest.dsh.bundle.patch) && manifest.dsh.bundle.patch.includes(patch), `missing Pstack patch: ${patch}`)

  const runtime = process.env.DSH_TEST_RUNTIME
  await t.test('installed DSH discovers and reads packed /pstack and upstream /<skill> entries from a separate consumer workspace', {
    skip: !runtime && 'Set DSH_TEST_RUNTIME to the installed resolver manifest',
  }, async () => {
    const require = createRequire(runtime)
    const { Context } = require('@deepseek-ai/cordis')
    const { loadOverlayPatches, composeEntries } = require('@deepseek-ai/dsh-app-boot')
    const workspace = join(temp, 'consumer')
    mkdirSync(workspace)
    const patches = loadOverlayPatches('dsh', join(installed, patch))
    const rows = composeEntries([patches], assert.fail)
    assert.deepEqual(rows, [{ id: 'dk-pstack-skill', name: 'dk-dsh-helm/pstack' }])
    const consumerRequire = createRequire(join(temp, 'host.js'))
    const ctx = new Context()
    ctx.baseUrl = pathToFileURL(runtime).href
    try {
      await ctx.plugin(require('@deepseek-ai/dsh-skill').default)
      const fixture = join(workspace, '.dsh', 'skills', 'pstack')
      mkdirSync(fixture, { recursive: true })
      writeFileSync(join(fixture, 'SKILL.md'), '---\nname: pstack\ndescription: Same-name project fixture\n---\nThis is not the packaged entry.\n')
      await ctx.plugin(require('@deepseek-ai/dsh-skill-filesystem'), { watch: false,
        dshHome: join(temp, 'dsh-home'), agentsHome: join(temp, 'agents-home'), bundledSkillDir: join(temp, 'empty') })
      await ctx.plugin(await import(pathToFileURL(consumerRequire.resolve('dk-dsh-helm/pstack')).href))
      const lookup = { cwd: workspace }
      const candidates = await ctx.skills.list(lookup)
      assert.deepEqual(candidates.map(s => s.name).sort(), [...PSTACK_SKILL_NAMES].sort())
      const skill = await ctx.skills.get('pstack', lookup)
      assert.equal(skill?.resourceBase?.path, join(installed, entry), 'same-layer rank 0 keeps the packed router deterministic')
      assert.deepEqual(skill.invocation, { modelInvocable: false, userInvocable: true })
      assert.match(skill.content, /\(adapter\.md\)/)
      assert.match(readFileSync(join(skill.resourceBase.path, 'adapter.md'), 'utf8'), /DSH/)

      const arena = await ctx.skills.get('arena', lookup)
      assert.deepEqual(arena.invocation, { modelInvocable: false, userInvocable: true })
      assert.match(arena.content, /\.\.\/pstack\/adapter\.md/)
    } finally { await ctx.fiber.dispose() }
  })
})
