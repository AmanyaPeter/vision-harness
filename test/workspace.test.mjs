import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile, symlink, link, rename, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { identifyWorkspace, inspectWorkspace } from '../runtime/workspace.mjs'
import { sandboxAvailable } from './workspace-fixture.mjs'
import { runChild } from '../runtime/runtime.mjs'

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'vision-workspace-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const outside = join(root, 'private.js')
  const repository = join(root, 'repo')
  await mkdir(repository)
  await mkdir(join(repository, 'src'))
  await mkdir(join(repository, 'node_modules'))
  await writeFile(outside, 'HOST_SECRET')
  await writeFile(join(repository, 'src', 'math.js'), 'export function add(a, b) {\n  return a + b\n}\n')
  await writeFile(join(repository, 'src', 'large.js'), 'x'.repeat(65537))
  await writeFile(join(repository, '.env'), 'PASSWORD=synthetic')
  await writeFile(join(repository, 'secret.js'), 'SYNTHETIC_SECRET')
  await writeFile(join(repository, 'node_modules', 'generated.js'), 'cache')
  await writeFile(join(repository, 'package.json'), '{}')
  await symlink(outside, join(repository, 'outside.js'))
  await link(outside, join(repository, 'linked.js'))
  await symlink(root, join(repository, 'escape'))
  return { outside, repository, workspace: await identifyWorkspace(repository) }
}

test('native worker enforces namespace, syscall, data and resource boundaries', async t => {
  if (!sandboxAvailable() && !process.env.VISION_REQUIRE_WORKSPACE_TESTS) return t.skip('Bubblewrap descriptor binding unavailable')
  const { outside, repository, workspace } = await fixture(t)
  const request = input => inspectWorkspace(workspace, input, { runChild })
  assert.deepEqual(await inspectWorkspace(workspace, { operation: 'probe', outside }, { probe: true, runChild: options => runChild({
    ...options, env: { VISION_TEST_SECRET: 'synthetic-parent-only' },
  }) }), { probe: 'passed' })
  const listing = await request({ operation: 'list' })
  assert.ok(listing.rows.some(row => row.path === 'src/math.js'))
  assert.doesNotMatch(JSON.stringify(listing), /outside\.js|linked\.js|\.env|secret\.js|generated\.js/)
  assert.deepEqual((await request({ operation: 'find', query: 'math' })).rows, [{ path: 'src/math.js' }])
  assert.deepEqual((await request({ operation: 'find', query: 'secret' })).rows, [])
  const hits = await request({ operation: 'search', query: 'function add' })
  assert.deepEqual(hits.rows, [{ path: 'src/math.js', line: 1, text: 'export function add(a, b) {', byteColumn: 8 }])
  const map = await request({ operation: 'map' })
  assert.equal(map.inventory.js >= 1, true)
  await writeFile(join(repository, 'src', 'caller.js'), 'const result = add(1, 2); const addition = 3;')
  const symbols = await request({ operation: 'symbol', query: 'add' })
  assert.deepEqual(symbols.rows.map(row => row.path).sort(), ['src/caller.js', 'src/math.js'])
  const prefix = '界'.repeat(151)
  await writeFile(join(repository, 'src', 'wide.js'), prefix + ' find_me ' + '語'.repeat(170))
  const wide = (await request({ operation: 'symbol', query: 'find_me' })).rows[0]
  assert.equal(wide.byteColumn, Buffer.byteLength(prefix) + 2)
  assert.equal(wide.clipped, true)
  assert.match(wide.text, /find_me/)
  assert.doesNotMatch(wide.text, /\uFFFD/u)
  assert.ok(Buffer.byteLength(wide.text) <= 240)
  const excerpt = await request({ operation: 'read', path: 'src/math.js', start: '2', count: '1' })
  assert.deepEqual(excerpt.rows, [{ path: 'src/math.js', line: 2, text: '  return a + b' }])
  for (const path of [outside, '../private.js', 'escape/private.js', 'outside.js', 'linked.js', '.env', 'secret.js', 'src/large.js']) {
    await assert.rejects(request({ operation: 'read', path }), /denied|unavailable/)
  }
  await assert.rejects(request({ operation: 'search', query: 'x'.repeat(129) }), /Invalid/)
  await assert.rejects(request({ operation: 'probe' }), /Invalid/)
  const signal = AbortSignal.abort()
  await assert.rejects(inspectWorkspace(workspace, { operation: 'list' }, { runChild, signal }), { name: 'AbortError' })

  await writeFile(join(repository, 'src', 'repeated.js'), ('bounded '.repeat(50) + '\n').repeat(80))
  const concurrent = await Promise.all(Array.from({ length: 3 }, () => request({ operation: 'search', query: 'bounded' })))
  for (const result of concurrent) {
    assert.equal(result.truncated, true)
    assert.ok(Buffer.byteLength(JSON.stringify(result)) < 8000)
  }
  await rename(repository, repository + '-old')
  await mkdir(repository)
  await assert.rejects(request({ operation: 'list' }), /Approved workspace has changed/)
})

test('repository exclusions apply to scans and direct excerpts without relaxing fixed policy', async t => {
  if (!sandboxAvailable() && !process.env.VISION_REQUIRE_WORKSPACE_TESTS) return t.skip('Bubblewrap descriptor binding unavailable')
  const { repository, workspace, outside } = await fixture(t)
  const request = input => inspectWorkspace(workspace, input, { runChild })
  await mkdir(join(repository, 'pruned'))
  await writeFile(join(repository, '.gitignore'), 'root-only.js\n/pruned/\n!.env\n')
  await writeFile(join(repository, 'src', '.gitignore'), '*.js\n!keep.js\n')
  await writeFile(join(repository, 'pruned', '.gitignore'), '!visible.js\n')
  for (const path of ['root-only.js', 'src/keep.js', 'pruned/visible.js']) {
    await writeFile(join(repository, path), 'ignoreFixtureEvidence\n')
  }
  const scan = await request({ operation: 'search', query: 'ignoreFixtureEvidence' })
  assert.deepEqual(scan.rows.map(row => row.path), ['src/keep.js'])
  for (const path of ['root-only.js', 'src/math.js', 'pruned/visible.js', '.env']) {
    await assert.rejects(request({ operation: 'read', path }), /denied|unavailable/)
  }
  assert.equal((await request({ operation: 'read', path: 'src/keep.js' })).rows.length, 1)
  await rm(join(repository, '.gitignore'))
  await symlink(outside, join(repository, '.gitignore'))
  await assert.rejects(request({ operation: 'list' }), /ignore rules/)
})
