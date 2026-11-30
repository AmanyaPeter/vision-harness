import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [checkout, executable] = process.argv.slice(2)
if (!checkout || !executable) {
  console.error('Usage: node scripts/smoke-upstream.mjs PINNED_CHECKOUT DSH_EXECUTABLE')
  process.exit(2)
}

const fixturePath = resolve(checkout, 'packages/llm/llm-deepseek/tests/mock-server.ts')
const { mockServer, textEvents } = await import(pathToFileURL(fixturePath))
const root = await mkdtemp(join(tmpdir(), 'vision-upstream-smoke-'))
try {
  const fixture = await mockServer([
    { kind: 'sse', events: textEvents },
    { kind: 'sse', events: textEvents },
  ])
  try {
    const child = spawn(resolve(executable), [
      '--profile', 'headless', '--permission-mode', 'read-only', '--approval-policy', 'never',
      'Return a short greeting without using any tools.',
    ], {
      cwd: root,
      env: {
        PATH: process.env.PATH,
        HOME: root,
        DSH_HOME: join(root, 'dsh'),
        DSH_AGENTS_HOME: join(root, 'agents'),
        DEEPSEEK_BASE_URL: fixture.url,
        DEEPSEEK_API_KEY: 'loopback-fixture',
        NO_PROXY: 'localhost,127.0.0.1',
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    child.stdout.setEncoding('utf8')
    let output = ''
    child.stdout.on('data', chunk => { output += chunk })
    const timer = setTimeout(() => child.kill('SIGKILL'), 20_000)
    try {
      const [status, signal] = await once(child, 'close')
      assert.equal(status, 0, `dsh exited with status ${status} and signal ${signal}`)
      assert.equal(output.trim(), 'hello')
      assert.ok(fixture.requests.length >= 1 && fixture.requests.length <= 2)
      console.log(`Headless mock returned hello (${fixture.requests.length} loopback requests).`)
    } finally {
      clearTimeout(timer)
    }
  } finally {
    await fixture.close()
  }
} finally {
  await rm(root, { recursive: true, force: true })
}
