import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdir, open, rename, rm, writeFile, lstat } from 'node:fs/promises'
import { constants } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

import { identifyWorkspace, inspectWorkspace, repositoryToolName } from './workspace.mjs'

const require = createRequire(import.meta.url)
const patch = fileURLToPath(new URL('vision.patch.yml', import.meta.url))
const official = 'https://api.deepseek.com/anthropic'
const sessionPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u
const upstreamPattern = /^[a-zA-Z0-9_-]{1,128}$/u
const maximumOutput = 2 * 1024 * 1024

export function configuration(env = process.env) {
  const endpoint = new URL(env.VISION_ENDPOINT ?? official)
  const loopback = endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port !== ''
    && endpoint.pathname === '/'
  if ((!loopback && endpoint.href !== official) || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new Error('VISION_ENDPOINT must use the official Messages URL or an explicit IPv4 loopback HTTP port')
  }
  const model = env.VISION_MODEL
  if (model !== undefined && !/^[a-zA-Z0-9_./:-]{1,128}$/u.test(model)) throw new Error('Invalid VISION_MODEL')
  const timeoutMs = Number(env.VISION_TIMEOUT_MS ?? 60_000)
  const maxTaskBytes = Number(env.VISION_MAX_TASK_BYTES ?? 16_384)
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 300_000) throw new Error('Invalid VISION_TIMEOUT_MS')
  if (!Number.isSafeInteger(maxTaskBytes) || maxTaskBytes < 1 || maxTaskBytes > 65_536) throw new Error('Invalid VISION_MAX_TASK_BYTES')
  return { requestedWorkspace: env.VISION_WORKSPACE, endpoint: endpoint.href, loopback, model, timeoutMs, maxTaskBytes,
    state: resolve(env.VISION_STATE ?? join(homedir(), '.vision-harness')) }
}

export function redact(text, secret = '') {
  const value = text.replace(/\b(?:sk|ghp)[-_][a-zA-Z0-9_-]{8,}\b/gu, '[redacted]')
  return secret ? value.replaceAll(secret, '[redacted]') : value
}

async function privateDirectory(path) {
  const info = await lstat(path)
  if (!info.isDirectory() || (info.mode & 0o077) !== 0 || info.uid !== process.getuid()) {
    throw new Error('Vision state requires a private directory owned by the current user')
  }
}

async function sessionPath(config, id) {
  if (!sessionPattern.test(id)) throw new Error('Invalid session identifier')
  await privateDirectory(config.state)
  const directory = join(config.state, id)
  await privateDirectory(directory)
  return directory
}

async function readState(directory) {
  const file = await open(join(directory, 'session.json'), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const info = await file.stat()
    if (!info.isFile() || (info.mode & 0o077) !== 0 || info.uid !== process.getuid() || info.size > 4 * 1024 * 1024) {
      throw new Error('Invalid Vision session metadata file')
    }
    return JSON.parse(await file.readFile('utf8'))
  } finally {
    await file.close()
  }
}

async function saveState(directory, state) {
  const temp = join(directory, `session.${randomUUID()}.tmp`)
  try {
    await writeFile(temp, JSON.stringify(state, null, 2), { mode: 0o600, flag: 'wx' })
    await rename(temp, join(directory, 'session.json'))
  } finally {
    await rm(temp, { force: true })
  }
}

export async function start(config) {
  await mkdir(config.state, { recursive: true, mode: 0o700 })
  await privateDirectory(config.state)
  const workspace = config.requestedWorkspace ? await identifyWorkspace(config.requestedWorkspace) : null
  if (workspace) await inspectWorkspace(workspace, { operation: 'probe' }, { probe: true, runChild })
  const id = randomUUID()
  const directory = join(config.state, id)
  await mkdir(directory, { mode: 0o700 })
  await mkdir(join(directory, 'workspace'), { mode: 0o700 })
  await mkdir(join(directory, 'harness'), { mode: 0o700 })
  await saveState(directory, { id, upstream: null, route: null, workspace, runs: [] })
  return id
}

export async function history(config, id) {
  return readState(await sessionPath(config, id))
}

export async function runChild({ command, args, cwd, env, input, timeoutMs, signal, inherited = [], maxOutput = maximumOutput }) {
  signal?.throwIfAborted()
  return new Promise((resolveResult, reject) => {
    const child = spawn(command, args, { cwd, env, stdio: ['pipe', 'pipe', 'ignore', ...inherited] })
    let failure
    let bytes = 0
    const chunks = []
    let escalation
    const terminate = message => {
      if (failure) return
      failure = new Error(message)
      child.kill('SIGTERM')
      escalation = setTimeout(() => child.kill('SIGKILL'), 1500)
    }
    const abort = () => terminate('Run cancelled')
    const deadline = setTimeout(() => terminate('Run timed out'), timeoutMs)
    signal?.addEventListener('abort', abort, { once: true })
    child.stdout.on('data', chunk => {
      bytes += chunk.length
      if (bytes > maxOutput) terminate('Run exceeded output limit')
      else chunks.push(chunk)
    })
    child.stdin.on('error', () => {})
    child.stdin.end(input)
    child.on('error', () => { failure ??= new Error('Unable to start runtime process') })
    child.once('close', code => {
      clearTimeout(deadline)
      clearTimeout(escalation)
      signal?.removeEventListener('abort', abort)
      if (failure) reject(failure)
      else resolveResult({ code, stdout: Buffer.concat(chunks).toString('utf8') })
    })
  })
}

export const runtimeExecutable = () => require.resolve('@deepseek-ai/dsh/lib/bin.js')

export function terminalText(text) {
  return text.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/gu, '')
}

function decode(stdout) {
  let final
  let upstream
  const events = []
  for (const line of stdout.split('\n').filter(Boolean)) {
    let event
    try { event = JSON.parse(line) } catch { continue }
    if (!event || typeof event !== 'object') continue
    if (event.type === 'session' && upstreamPattern.test(event.sessionId ?? '')) upstream = event.sessionId
    if (event.type === 'final' && typeof event.text === 'string') final = event
    if (event.type === 'tool_call') {
      const tool = ['vision_count_words', repositoryToolName].includes(event.tool) ? event.tool : 'unknown'
      const operation = event.input?.operation
      events.push({ type: 'tool_call', tool,
        ...(tool === repositoryToolName && ['list', 'map', 'find', 'search', 'symbol', 'read'].includes(operation) && { operation }) })
    }
    if (event.type === 'tool_result') events.push({ type: 'tool_result', status: event.status === 'completed' ? 'completed' : 'error' })
    if (event.type === 'status' && event.phase === 'step_end' && event.usage && typeof event.usage === 'object') {
      const usage = Object.fromEntries(Object.entries(event.usage)
        .filter(([key, value]) => /^[a-zA-Z_]{1,32}$/u.test(key) && Number.isSafeInteger(value) && value >= 0))
      events.push({ type: 'usage', usage })
    }
  }
  return { final, upstream, events: events.slice(-100) }
}

export async function submit(config, id, task, { secret, resume = false, signal } = {}) {
  if (!task.trim() || Buffer.byteLength(task) > config.maxTaskBytes) throw new Error('Task is empty or exceeds the configured byte limit')
  if (!config.loopback && !secret) throw new Error('Set DEEPSEEK_API_KEY for the official endpoint')
  const credential = config.loopback ? 'vision-loopback-fixture' : secret
  const directory = await sessionPath(config, id)
  const lock = join(directory, '.running')
  await mkdir(lock).catch(error => {
    if (error.code === 'EEXIST') throw new Error('Session already has an active or interrupted run')
    throw error
  })
  try {
    const state = await readState(directory)
    const route = { endpoint: config.endpoint, model: config.model ?? null }
    if (state.route && (state.route.endpoint !== route.endpoint || state.route.model !== route.model)) {
      throw new Error('Start a new session before changing the model route')
    }
    if (resume && !state.upstream) throw new Error('Session has no upstream checkpoint')
    if (state.upstream && !upstreamPattern.test(state.upstream)) throw new Error('Invalid upstream session identifier')
    for (const name of ['workspace', 'harness']) await privateDirectory(join(directory, name))
    const started = Date.now()
    const args = [runtimeExecutable(), '--profile', 'headless', '--patch', patch]
    if (config.model) {
      const modelPatch = join(lock, 'model.json')
      await writeFile(modelPatch, JSON.stringify([{ id: 'agent-default-model', config: { provider: 'deepseek-official', model: config.model } }]), { mode: 0o600 })
      args.push('--patch', modelPatch)
    }
    args.push('--json', '--permission-mode', 'read-only', '--approval-policy', 'never')
    if (state.upstream) args.push('--session-id', state.upstream)
    args.push('-')
    let result
    let events = []
    let status = 'failed'
    try {
      const child = await runChild({
        command: process.execPath, args, input: redact(task, credential), timeoutMs: config.timeoutMs, signal,
        cwd: join(directory, 'workspace'),
        env: {
          PATH: '/usr/bin:/bin',
          HOME: join(directory, 'harness'),
          DSH_HOME: join(directory, 'harness'),
          DSH_AGENTS_HOME: join(directory, 'harness', 'agents'),
          DEEPSEEK_BASE_URL: config.endpoint,
          DEEPSEEK_API_KEY: credential,
          ...(state.workspace && { VISION_APPROVED_WORKSPACE: JSON.stringify(state.workspace) }),
        },
      })
      const decoded = decode(child.stdout)
      events = decoded.events
      if (child.code !== 0 || !decoded.final || !decoded.upstream || decoded.final.sessionId !== decoded.upstream
          || (state.upstream && state.upstream !== decoded.upstream)) {
        throw new Error(`Upstream run did not complete (exit ${child.code})`)
      }
      state.upstream = decoded.upstream
      state.route = route
      status = 'completed'
      result = terminalText(redact(decoded.final.text, credential))
    } finally {
      state.runs = [...state.runs.slice(-39), { started, durationMs: Date.now() - started, status, events }]
      await saveState(directory, state)
    }
    return result
  } finally {
    await rm(lock, { recursive: true, force: true })
  }
}
