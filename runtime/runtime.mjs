import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

import { carrierEnvironment, defaultState, openPrivateMetadata, privateDirectory } from './platform.mjs'
import { checkedCognition, controlCognition, finishCognition, inspectCognition, ordinaryTurn, prepareCognition } from './bokero.mjs'
import { assertWorkspaceBackend, identifyWorkspace, inspectWorkspace, repositoryToolName, workspaceInstallation } from './workspace.mjs'

const require = createRequire(import.meta.url)
const patch = fileURLToPath(new URL('vision.patch.yml', import.meta.url))
const providers = {
  deepseek: { endpoint: 'https://api.deepseek.com/anthropic', credential: 'DEEPSEEK_API_KEY', name: 'DeepSeek Messages' },
  openrouter: { endpoint: 'https://openrouter.ai/api/v1', credential: 'OPENROUTER_API_KEY', name: 'OpenRouter Chat Completions' },
}
const sessionPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u
const upstreamPattern = /^[a-zA-Z0-9_-]{1,128}$/u
const maximumOutput = 2 * 1024 * 1024

export function configuration(env = process.env) {
  const provider = env.VISION_PROVIDER ?? 'deepseek'
  if (!Object.hasOwn(providers, provider)) throw new Error('VISION_PROVIDER must be deepseek or openrouter')
  const route = providers[provider]
  const endpoint = new URL(env.VISION_ENDPOINT ?? route.endpoint)
  const loopback = endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port !== ''
    && endpoint.pathname === '/'
  if ((!loopback && endpoint.href !== route.endpoint) || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new Error('VISION_ENDPOINT must use the selected provider URL or an explicit IPv4 loopback HTTP port')
  }
  const model = env.VISION_MODEL
  if (model !== undefined && !/^[a-zA-Z0-9_./:-]{1,128}$/u.test(model)) throw new Error('Invalid VISION_MODEL')
  if (provider === 'openrouter' && !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.:-]+$/u.test(model ?? '')) {
    throw new Error('Set VISION_MODEL to an explicit OpenRouter model ID')
  }
  const timeoutMs = Number(env.VISION_TIMEOUT_MS ?? 60_000)
  const maxTaskBytes = Number(env.VISION_MAX_TASK_BYTES ?? 16_384)
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 300_000) throw new Error('Invalid VISION_TIMEOUT_MS')
  if (!Number.isSafeInteger(maxTaskBytes) || maxTaskBytes < 1 || maxTaskBytes > 65_536) throw new Error('Invalid VISION_MAX_TASK_BYTES')
  return { requestedWorkspace: env.VISION_WORKSPACE, provider, providerName: route.name, credentialVariable: route.credential, endpoint: endpoint.href, loopback, model, timeoutMs, maxTaskBytes,
    state: resolve(env.VISION_STATE ?? defaultState(env)) }
}

export function redact(text, secret = '') {
  const value = text.replace(/\b(?:sk|ghp)[-_][a-zA-Z0-9_-]{8,}\b/gu, '[redacted]')
  return secret ? value.replaceAll(secret, '[redacted]') : value
}

async function sessionPath(config, id) {
  if (!sessionPattern.test(id)) throw new Error('Invalid session identifier')
  await privateDirectory(config.state)
  const directory = join(config.state, id)
  await privateDirectory(directory)
  return directory
}

async function readState(directory) {
  const file = await openPrivateMetadata(join(directory, 'session.json'))
  try {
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
  const workspace = config.requestedWorkspace ? await identifyWorkspace(config.requestedWorkspace) : null
  if (workspace) await inspectWorkspace(workspace, { operation: 'probe' }, { probe: true, runChild })
  await mkdir(config.state, { recursive: true, mode: 0o700 })
  await privateDirectory(config.state)
  const id = randomUUID()
  const directory = join(config.state, id)
  await mkdir(directory, { mode: 0o700 })
  await privateDirectory(directory)
  await mkdir(join(directory, 'workspace'), { mode: 0o700 })
  await mkdir(join(directory, 'harness'), { mode: 0o700 })
  for (const name of ['workspace', 'harness']) await privateDirectory(join(directory, name))
  await saveState(directory, { id, upstream: null, route: null, workspace, runs: [] })
  return id
}

export async function history(config, id) {
  return readState(await sessionPath(config, id))
}

async function withSessionLock(directory, operation) {
  const lock = join(directory, '.running')
  await mkdir(lock).catch(error => {
    if (error.code === 'EEXIST') throw new Error('Session already has an active or interrupted run')
    throw error
  })
  try {
    return await operation(lock)
  } finally {
    await rm(lock, { recursive: true, force: true })
  }
}

export async function cognition(config, id, action, args = [], secret) {
  const directory = await sessionPath(config, id)
  const inspect = state => inspectCognition(state, {
    visionVersion: require('../package.json').version,
    provider: providers[state.route ? state.route.provider ?? 'deepseek' : config.provider].name,
    model: state.route ? state.route.model : config.model ?? null,
    platform: process.platform,
    tools: ['vision_count_words', ...(state.workspace && workspaceInstallation() ? [repositoryToolName] : [])],
    permissions: 'read-only',
    taskBytes: config.maxTaskBytes,
    timeoutMs: config.timeoutMs,
  }, action === 'export')
  if (action === 'events' && args.length <= 1) {
    const profile = checkedCognition(await readState(directory))
    return (profile?.journal ?? []).filter(event => args.length === 0 || event.kind === args[0])
  }
  if (['status', 'diagnostics', 'export'].includes(action) && args.length === 0) return inspect(await readState(directory))
  return withSessionLock(directory, async () => {
    const state = await readState(directory)
    const sanitize = value => terminalText(redact(value, secret))
    const sanitized = action === 'remember' && args.length === 3 ?
      [sanitize(args[0]), args[1], sanitize(args[2])] : action === 'goal' ? args.map(sanitize) : args
    controlCognition(state, action, sanitized)
    await saveState(directory, state)
    return inspect(state)
  })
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
  if (!config.loopback && !secret?.trim()) throw new Error('Set ' + config.credentialVariable + ' for the official endpoint')
  const credential = config.loopback ? 'vision-loopback-fixture' : secret.trim()
  const directory = await sessionPath(config, id)
  return withSessionLock(directory, async lock => {
    const state = await readState(directory)
    const profile = checkedCognition(state)
    if (profile?.enabled && profile.paused) throw new Error('Bokero session is paused')
    if (state.workspace) assertWorkspaceBackend()
    const route = { provider: config.provider, endpoint: config.endpoint, model: config.model ?? null }
    if (state.route && ((state.route.provider ?? 'deepseek') !== route.provider ||
        state.route.endpoint !== route.endpoint || state.route.model !== route.model)) {
      throw new Error('Start a new session before changing the model route')
    }
    if (resume && !state.upstream) throw new Error('Session has no upstream checkpoint')
    if (state.upstream && !upstreamPattern.test(state.upstream)) throw new Error('Invalid upstream session identifier')
    for (const name of ['workspace', 'harness']) await privateDirectory(join(directory, name))
    const started = Date.now()
    const args = [runtimeExecutable(), '--profile', 'headless', '--patch', patch]
    const patchRows = []
    if (config.provider === 'openrouter') {
      patchRows.push(
        { id: 'llm-deepseek', disabled: true },
        { id: 'llm-pi-ai', disabled: false, config: { providers: { openrouter: {
          api: 'openai-completions',
          baseURL: config.endpoint.replace(/\/$/u, ''),
          apiKeyEnv: config.credentialVariable,
          headers: { 'X-Title': 'Vision' },
          models: [{ id: config.model }],
        } } } },
      )
    }
    if (config.model) patchRows.push({ id: 'agent-default-model', config: {
      provider: config.provider === 'openrouter' ? 'openrouter' : 'deepseek-official', model: config.model,
    } })
    if (patchRows.length) {
      const modelPatch = join(lock, 'model.json')
      await writeFile(modelPatch, JSON.stringify(patchRows), { mode: 0o600 })
      args.push('--patch', modelPatch)
    }
    const safeTask = redact(task, credential)
    const turn = prepareCognition(state, safeTask, config.maxTaskBytes)
    const providerInput = redact(turn?.input ?? ordinaryTurn(state, safeTask, config.maxTaskBytes), credential)
    if (Buffer.byteLength(providerInput) > config.maxTaskBytes) {
      throw new Error('The redacted task exceeds the configured byte limit')
    }
    if (turn) await saveState(directory, state)
    args.push('--json', '--permission-mode', 'read-only', '--approval-policy', 'never')
    if (state.upstream) args.push('--session-id', state.upstream)
    args.push('-')
    let result
    let events = []
    let status = 'failed'
    try {
      const child = await runChild({
        command: process.execPath, args, input: providerInput, timeoutMs: config.timeoutMs, signal,
        cwd: join(directory, 'workspace'),
        env: {
          ...carrierEnvironment(join(directory, 'harness')),
          DSH_HOME: join(directory, 'harness'),
          DSH_AGENTS_HOME: join(directory, 'harness', 'agents'),
          ...(config.provider === 'deepseek' && { DEEPSEEK_BASE_URL: config.endpoint }),
          [config.credentialVariable]: credential,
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
      if (turn) finishCognition(state, turn, status === 'failed' && signal?.aborted ? 'interrupted' : status, events)
      state.runs = [...state.runs.slice(-39), { started, durationMs: Date.now() - started, status, events }]
      await saveState(directory, state)
    }
    return result
  })
}
