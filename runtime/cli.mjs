#!/usr/bin/env node
import { cognition, configuration, history, runChild, runtimeExecutable, start, submit } from './runtime.mjs'
import { tmpdir } from 'node:os'
import { carrierEnvironment, platformCapabilities } from './platform.mjs'
import { toolName } from './plugin.mjs'
import { repositoryToolName, workspaceInstallation } from './workspace.mjs'

async function readTask(limit) {
  const chunks = []
  let bytes = 0
  for await (const chunk of process.stdin) {
    bytes += chunk.length
    if (bytes > limit) throw new Error('Task exceeds the configured byte limit')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function run() {
  const [command = 'help', id, ...rest] = process.argv.slice(2)
  if (command === 'help' || command === '--help') {
    console.log('vision start | submit ID < task | resume ID < task | history ID | config | tools | capabilities | diagnostics | cognition ID ACTION')
    return
  }
  const config = configuration()
  const secret = process.env[config.credentialVariable]?.trim()
  if (command === 'cognition') {
    const [action = 'status', ...args] = rest
    if (!id) throw new Error('Usage: vision cognition ID ACTION')
    if (action === 'remember') {
      if (args.length !== 2) throw new Error('Usage: vision cognition ID remember KEY KIND < note')
      args.push(await readTask(512))
    } else if (action === 'goal') {
      if (args.length) throw new Error('Usage: vision cognition ID goal < text')
      args.push(await readTask(512))
    }
    const data = await cognition(config, id, action, args, secret)
    console.log(JSON.stringify(data, null, 2))
    return
  }
  const needsId = ['submit', 'resume', 'history'].includes(command)
  if (rest.length || (needsId ? !id : id !== undefined)) throw new Error('Invalid arguments. See vision help.')
  const json = value => console.log(JSON.stringify(value, null, 2))
  const platform = platformCapabilities()
  const workspaceInstalled = workspaceInstallation()
  switch (command) {
    case 'config': return json(config)
    case 'capabilities': return json({ provider: config.providerName, mode: 'read-only',
      ...platform, tool: toolName, workspaceInstalled, workspaceTool: workspaceInstalled ? repositoryToolName : null,
      sessions: true, arbitraryCommands: false, mcp: false })
    case 'tools': return json([{ name: toolName, input: { text: 'string' }, sideEffects: false },
      ...(workspaceInstalled ? [{ name: repositoryToolName, optional: true,
        input: { operation: 'list | map | find | search | symbol | read', path: 'string', query: 'string',
          start: 'string', count: 'string' }, sideEffects: false }] : [])])
    case 'start': return console.log(await start(config))
    case 'history': return json(await history(config, id))
    case 'diagnostics': {
      const result = await runChild({ command: process.execPath, args: [runtimeExecutable(), '--version'],
        cwd: tmpdir(), env: carrierEnvironment(), timeoutMs: 5000 })
      if (result.code !== 0) throw new Error('DeepSeek Harness version check failed')
      return json({ node: process.version, harness: result.stdout.trim(), ...platform, workspaceInstalled })
    }
    case 'submit':
    case 'resume': {
      const signal = new AbortController()
      const cancel = () => signal.abort()
      process.once('SIGTERM', cancel)
      process.once('SIGINT', cancel)
      try {
        const task = await readTask(config.maxTaskBytes)
        console.log(await submit(config, id, task, { secret,
          resume: command === 'resume', signal: signal.signal }))
      } finally {
        process.removeListener('SIGTERM', cancel)
        process.removeListener('SIGINT', cancel)
      }
      return
    }
    default: throw new Error('Unknown command. See vision help.')
  }
}

run().catch(error => {
  const safeCodes = new Set(['ENOENT', 'EACCES', 'EPERM', 'ENOTDIR'])
  console.error(safeCodes.has(error.code) ? `Vision state is unavailable (${error.code}).` : error.message)
  process.exitCode = 1
})
