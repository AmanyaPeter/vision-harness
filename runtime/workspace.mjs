import { constants } from 'node:fs'
import { open, realpath } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const launcher = '/usr/bin/bwrap'
const executable = fileURLToPath(new URL('../build/vision-workspace', import.meta.url))
export const repositoryToolName = 'vision_repository'

export async function identifyWorkspace(path) {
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

export async function inspectWorkspace(workspace, input, { runChild, signal, probe = false }) {
  const operation = operationArguments(input, probe)
  const descriptor = await open(workspace.path, constants.O_DIRECTORY | constants.O_NOFOLLOW).catch(() => {
    throw new Error('Approved workspace directory is unavailable')
  })
  try {
    const { dev, ino } = await descriptor.stat({ bigint: true })
    if (String(dev) !== workspace.dev || String(ino) !== workspace.ino) throw new Error('Approved workspace has changed')
    const result = await runChild({
      command: launcher,
      args: ['--unshare-all', '--die-with-parent', '--new-session', '--clearenv', '--cap-drop', 'ALL',
        '--ro-bind', executable, '/worker', '--ro-bind-fd', '3', '/workspace',
        '--chdir', '/workspace', '--', '/worker', ...operation],
      inherited: [descriptor.fd],
      cwd: '/', env: {}, timeoutMs: 3000, signal, maxOutput: 160 * 1024,
    })
    if (result.code === 4) throw new Error('Repository operation denied or file unavailable')
    if (result.code !== 0) throw new Error('Isolated repository worker unavailable or unable to complete')
    if (probe) return JSON.parse(result.stdout)
    const rows = result.stdout.trim().split('\n').map(line => JSON.parse(line))
    const footer = rows.pop()
    let size = 0
    const bounded = []
    for (const row of rows) {
      size += Buffer.byteLength(JSON.stringify(row)) + 1
      if (size > 7600) break
      bounded.push(row)
    }
    const output = { trust: 'untrusted_repository_data', rows: bounded,
      truncated: Boolean(footer.truncated) || bounded.length < rows.length }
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
