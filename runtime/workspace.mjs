import { constants, existsSync } from 'node:fs'
import { open, realpath } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { platformCapabilities } from './platform.mjs'

const launcher = '/usr/bin/bwrap'
const matcher = fileURLToPath(new URL('./ignore-policy.mjs', import.meta.url))
const executable = fileURLToPath(new URL('../build/vision-workspace', import.meta.url))
export const repositoryToolName = 'vision_repository'

export function workspaceInstallation() {
  return process.platform === 'linux' && existsSync(launcher) && existsSync(executable)
}

export function assertWorkspaceBackend(platform = process.platform) {
  if (!platformCapabilities(platform).repositoryBackend) {
    throw new Error('Isolated repository tools are unavailable on this platform. Start without VISION_WORKSPACE.')
  }
}

export async function identifyWorkspace(path) {
  assertWorkspaceBackend()
  if (!workspaceInstallation()) throw new Error('Install the isolated engineering profile to use repository tools')
  const canonical = await realpath(path)
  if (canonical === '/') throw new Error('Select a repository directory, not the filesystem root')
  const descriptor = await open(canonical, constants.O_DIRECTORY | constants.O_NOFOLLOW)
  try {
    const { dev, ino } = await descriptor.stat({ bigint: true })
    return { path: canonical, dev: String(dev), ino: String(ino) }
  } finally {
    await descriptor.close()
  }
}

function operationArguments({ operation, path, query, start, count, outside }, probe) {
  if (operation === 'list' || operation === 'map') return ['list']
  if (operation === 'probe' && probe) return ['probe', outside ?? '/outside/marker.txt']
  if ((operation === 'search' || operation === 'find') && typeof query === 'string' && query.trim() && Buffer.byteLength(query) <= 128
      && !query.includes('\0')) return [operation, query]
  if (operation === 'symbol' && typeof query === 'string' && /^[A-Za-z_$][A-Za-z0-9_$]{0,79}$/u.test(query)) {
    return ['symbol', query]
  }
  if (operation === 'read' && typeof path === 'string' && Buffer.byteLength(path) < 512 && !path.includes('\0')) {
    const first = start ?? '1'
    const size = count ?? '16'
    if (/^[0-9]{1,5}$/u.test(first) && /^[0-9]{1,2}$/u.test(size)) return ['read', path, String(first), String(size)]
  }
  throw new Error('Invalid repository operation or input')
}

function applicableDirectories(path) {
  const parts = path.split('/')
  return ['.', ...parts.slice(0, -1).map((_part, index) => parts.slice(0, index + 1).join('/'))]
}

async function allowedPaths(launch, runChild, signal, paths) {
  if (!paths.length) return new Set()
  const directories = Array.from(new Set(paths.flatMap(applicableDirectories)))
  const result = await launch(['policy', ...directories])
  const denial = 'Repository operation denied: ignore rules could not be safely evaluated'
  if (result.code !== 0) throw new Error(denial)
  const policies = result.stdout.trimEnd().split('\n').filter(Boolean).map(line => JSON.parse(line))
  if (policies.length === 0) return new Set(paths)
  // The matcher sees path and policy strings only. A pathological pattern cannot
  // tie up the model carrier or inherit its provider credential.
  const checked = await runChild({ command: process.execPath, args: [matcher], cwd: '/', env: {},
    input: JSON.stringify({ paths, policies }), timeoutMs: 3000, signal, maxOutput: 32 * 1024 })
  if (checked.code !== 0) throw new Error(denial)
  return new Set(JSON.parse(checked.stdout))
}

export async function inspectWorkspace(workspace, input, { runChild, signal, probe = false }) {
  assertWorkspaceBackend()
  const operation = operationArguments(input, probe)
  const deadline = AbortSignal.timeout(3000)
  const cancellation = signal ? AbortSignal.any([signal, deadline]) : deadline
  const descriptor = await open(workspace.path, constants.O_DIRECTORY | constants.O_NOFOLLOW).catch(() => {
    throw new Error('Approved workspace directory is unavailable')
  })
  try {
    const { dev, ino } = await descriptor.stat({ bigint: true })
    if (String(dev) !== workspace.dev || String(ino) !== workspace.ino) throw new Error('Approved workspace has changed')
    const launch = args => runChild({
      command: launcher,
      args: ['--unshare-all', '--die-with-parent', '--new-session', '--clearenv', '--cap-drop', 'ALL',
        '--ro-bind', executable, '/worker', '--ro-bind-fd', '3', '/workspace',
        '--chdir', '/workspace', '--', '/worker', ...args],
      inherited: [descriptor.fd],
      cwd: '/', env: {}, timeoutMs: 3000, signal: cancellation, maxOutput: 160 * 1024,
    })
    if (input.operation === 'read') {
      const paths = await allowedPaths(launch, runChild, cancellation, [input.path])
      if (!paths.has(input.path)) throw new Error('Repository operation denied or file unavailable')
    }
    const result = await launch(operation)
    if (result.code === 4) throw new Error('Repository operation denied or file unavailable')
    if (result.code !== 0) throw new Error('Isolated repository worker unavailable or unable to complete')
    if (probe) return JSON.parse(result.stdout)
    const rows = result.stdout.trim().split('\n').map(line => JSON.parse(line))
    const footer = rows.pop()
    if (rows.some(row => row.path.includes('\uFFFD'))) throw new Error('Repository path could not be decoded safely')
    const paths = input.operation === 'read' ? null : await allowedPaths(launch, runChild, cancellation, rows.map(row => row.path))
    const visible = paths ? rows.filter(row => paths.has(row.path)) : rows
    let size = 0
    const bounded = []
    for (const row of visible) {
      size += Buffer.byteLength(JSON.stringify(row)) + 1
      if (size > 7600) break
      bounded.push(row)
    }
    const output = { trust: 'untrusted_repository_data', rows: bounded,
      truncated: Boolean(footer.truncated) || bounded.length < visible.length }
    if (input.operation === 'map') {
      const extensions = {}
      for (const row of bounded) {
        const name = row.path.split('/').at(-1)
        const extension = name.includes('.') ? name.split('.').at(-1) : '(none)'
        extensions[extension] = (extensions[extension] ?? 0) + 1
      }
      output.inventory = extensions
    }
    return output
  } finally {
    await descriptor.close()
  }
}
