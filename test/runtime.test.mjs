import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, symlink, chmod } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import test from 'node:test'
import { configuration, history, redact, runChild, start, submit, terminalText } from '../runtime/runtime.mjs'

async function temporary(t) {
  const path = await mkdtemp(join(tmpdir(), 'vision-test-'))
  t.after(() => rm(path, { recursive: true, force: true }))
  return path
}

function message(content, stop, index) {
  return [
    { type: 'message_start', message: { id: `fixture-${index}`, type: 'message', role: 'assistant', content: [],
      model: 'deepseek-v4-flash', usage: { input_tokens: 3, output_tokens: 0 } } },
    { type: 'content_block_start', index: 0, content_block: content },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 2 } },
    { type: 'message_stop' },
  ]
}

async function mock(t, replies) {
  const requests = []
  const server = createServer(async (request, response) => {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    if (request.method !== 'POST' || !request.url.startsWith('/v1/messages')) {
      response.writeHead(404).end()
      return
    }
    requests.push(JSON.parse(Buffer.concat(chunks)))
    const events = replies[requests.length - 1]
    if (!events) {
      response.writeHead(400).end()
      return
    }
    response.writeHead(200, { 'content-type': 'text/event-stream' })
    response.end(events.map(event => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(''))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  return { requests, endpoint: `http://127.0.0.1:${server.address().port}` }
}

test('configuration rejects remote overrides, unsafe identifiers and invalid limits', () => {
  assert.throws(() => configuration({ VISION_ENDPOINT: 'http://example.org:1234' }), /VISION_ENDPOINT/)
  assert.throws(() => configuration({ VISION_ENDPOINT: 'http://user@127.0.0.1:1234' }), /VISION_ENDPOINT/)
  assert.throws(() => configuration({ VISION_MODEL: 'bad\nmodel' }), /VISION_MODEL/)
  assert.throws(() => configuration({ VISION_TIMEOUT_MS: 'NaN' }), /VISION_TIMEOUT_MS/)
  assert.throws(() => configuration({ VISION_MAX_TASK_BYTES: '0' }), /VISION_MAX_TASK_BYTES/)
  assert.equal(configuration({ VISION_MODEL: 'configured-model' }).model, 'configured-model')
})

test('fixed subprocess execution reports command failure, timeout and cancellation', async () => {
  const execute = (script, timeoutMs = 1000, signal) => runChild({
    command: process.execPath, args: ['-e', script], env: {}, cwd: '/', timeoutMs, signal,
  })
  assert.deepEqual(await execute("process.stdout.write('value'); process.exitCode = 7"), { code: 7, stdout: 'value' })
  await assert.rejects(execute('setInterval(() => {}, 1000)', 100), /timed out/)
  const controller = new AbortController()
  const pending = execute('setInterval(() => {}, 1000)', 2000, controller.signal)
  controller.abort()
  await assert.rejects(pending, /cancelled/)
})

test('state denies traversal, symlinks, unsafe modes, missing credentials and oversized input', async t => {
  const state = await temporary(t)
  const config = configuration({ VISION_STATE: state, VISION_MAX_TASK_BYTES: '4' })
  const id = await start(config)
  await assert.rejects(history(config, '../outside'), /Invalid session/)
  await assert.rejects(submit(config, id, 'ééé'), /byte limit/)
  await assert.rejects(submit(config, id, 'test'), /DEEPSEEK_API_KEY/)
  await assert.rejects(submit({ ...config, loopback: true }, id, 'test', { resume: true }), /no upstream checkpoint/)
  const alias = '00000000-0000-0000-0000-000000000001'
  await symlink(join(state, id), join(state, alias))
  await assert.rejects(history(config, alias), /private directory/)
  await chmod(join(state, id), 0o755)
  await assert.rejects(history(config, id), /private directory/)
})

test('redacts known credentials and common token forms', () => {
  assert.equal(redact('abc sk-abcdefghijk stable abc', 'abc'), '[redacted] [redacted] stable [redacted]')
  assert.equal(terminalText('x\x1b[31m\n'), 'x[31m\n')
})

test('pinned runtime registers Vision tool, executes it and restores the session', async t => {
  const endpoint = await mock(t, [
    message({ type: 'tool_use', id: 'count', name: 'vision_count_words', input: { text: 'one two' } }, 'tool_use', 1),
    message({ type: 'text', text: 'two' }, 'end_turn', 2),
    message({ type: 'text', text: 'restored' }, 'end_turn', 3),
  ])
  const config = configuration({ VISION_STATE: await temporary(t), VISION_ENDPOINT: endpoint.endpoint })
  const id = await start(config)
  assert.equal(await submit(config, id, 'Count words'), 'two')
  assert.equal(await submit(config, id, 'Continue', { resume: true }), 'restored')
  await assert.rejects(submit({ ...config, endpoint: 'http://127.0.0.1:1/' }, id, 'Elsewhere', { resume: true }), /changing the model route/)
  assert.equal(endpoint.requests.length, 3)
  const firstTools = endpoint.requests[0].tools.map(tool => tool.name)
  assert.deepEqual(firstTools, ['vision_count_words'])
  assert.match(JSON.stringify(endpoint.requests[1].messages), /"content"[^\n]*"2"/)
  assert.match(JSON.stringify(endpoint.requests[2].messages), /Count words/)
  const state = await history(config, id)
  assert.equal(state.runs.length, 2)
  assert.equal(state.runs[0].events.find(event => event.type === 'tool_result').status, 'completed')
  const audit = await readFile(join(config.state, id, 'session.json'), 'utf8')
  assert.doesNotMatch(audit, /Count words|one two|vision-loopback-fixture/)
})

test('malformed input and an undeclared execution tool never succeed', async t => {
  const endpoint = await mock(t, [
    message({ type: 'tool_use', id: 'invalid', name: 'vision_count_words', input: { text: 42 } }, 'tool_use', 1),
    message({ type: 'tool_use', id: 'denied', name: 'bash', input: { command: 'true' } }, 'tool_use', 2),
    message({ type: 'text', text: 'recovered' }, 'end_turn', 3),
  ])
  const config = configuration({ VISION_STATE: await temporary(t), VISION_ENDPOINT: endpoint.endpoint })
  const id = await start(config)
  assert.equal(await submit(config, id, 'Recover from malformed tool calls'), 'recovered')
  const results = (await history(config, id)).runs[0].events.filter(event => event.type === 'tool_result')
  assert.deepEqual(results.map(event => event.status), ['error', 'error'])
})

test('the CLI submits stdin through a configured native model route', async t => {
  const endpoint = await mock(t, [message({ type: 'text', text: 'cli ready' }, 'end_turn', 1)])
  const state = await temporary(t)
  const cli = new URL('../runtime/cli.mjs', import.meta.url)
  async function invoke(args, input) {
    return runChild({
      command: process.execPath,
      args: [cli.pathname, ...args],
      cwd: '/',
      env: { VISION_STATE: state, VISION_ENDPOINT: endpoint.endpoint, VISION_MODEL: 'deepseek-v4-pro' },
      input,
      timeoutMs: 15_000,
    })
  }
  const session = await invoke(['start'])
  assert.equal(session.code, 0)
  const id = session.stdout.trim()
  assert.deepEqual(await invoke(['submit', id], 'Synthetic CLI fixture'), { code: 0, stdout: 'cli ready\n' })
  assert.equal(endpoint.requests[0].model, 'deepseek-v4-pro')
  const result = await invoke(['history', id])
  assert.equal(result.code, 0)
  assert.equal(JSON.parse(result.stdout).runs[0].status, 'completed')
})
