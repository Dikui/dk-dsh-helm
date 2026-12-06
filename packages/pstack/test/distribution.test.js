import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

test('the installable bundle contains a single entry skill, its adapter and offline playbooks', t => {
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
  execFileSync('tar', ['-xzf', archive, '-C', temp], { timeout: 15000 })
  // Check what a consumer can actually open outside the source checkout.
  for (const path of files.filter(path => path.startsWith('skills/'))) {
    assert.deepEqual(readFileSync(join(temp, 'package', path)), readFileSync(join(root, path)), path)
  }
  assert.equal(pack.version, readFileSync(new URL('../../../VERSION', import.meta.url), 'utf8').trim())
})
