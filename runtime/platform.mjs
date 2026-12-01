import { execFile } from 'node:child_process'
import { constants } from 'node:fs'
import { lstat, open } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execute = promisify(execFile)
const windows = process.platform === 'win32'
const stateCheck = fileURLToPath(new URL('check-private-state.ps1', import.meta.url))
const stateLimit = 4 * 1024 * 1024

export function platformCapabilities(platform = process.platform) {
  const repositoryBackend = platform === 'linux' ? 'bubblewrap' : null
  return {
    platform,
    repositoryBackend,
    workspaceOptIn: repositoryBackend ? 'VISION_WORKSPACE at start; isolation probe required' : null,
    privateStatePolicy: platform === 'win32' ? 'windows-dacl' : 'posix-owner-mode',
  }
}

export function defaultState(env) {
  const appData = env.LOCALAPPDATA
  return windows && appData && isAbsolute(appData) ? join(appData, 'Vision', 'state') : join(homedir(), '.vision-harness')
}

function windowsSystem() {
  const root = process.env.SystemRoot || 'C:\\Windows'
  if (!isAbsolute(root)) throw new Error('Windows SystemRoot must be an absolute path')
  return { root, system: join(root, 'System32') }
}

export function carrierEnvironment(home = tmpdir()) {
  if (!windows) return { PATH: '/usr/bin:/bin', HOME: home }
  const { root, system } = windowsSystem()
  return {
    PATH: [dirname(process.execPath), system].join(';'),
    SystemRoot: root, WINDIR: root, HOME: home, USERPROFILE: home,
    LOCALAPPDATA: home, APPDATA: home, TEMP: home, TMP: home,
  }
}

async function checkWindows(path, directory) {
  const { system } = windowsSystem()
  const powershell = join(system, 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  try {
    await execute(powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', stateCheck], {
      env: { ...carrierEnvironment(), VISION_STATE_CHECK_PATH: path, VISION_STATE_CHECK_KIND: directory ? 'directory' : 'file' },
      timeout: 10_000, maxBuffer: 8192, windowsHide: true,
    })
  } catch {
    throw new Error('Vision state requires a private Windows ACL with no reparse point')
  }
}

export async function privateDirectory(path) {
  const info = await lstat(path)
  if (!info.isDirectory() || info.isSymbolicLink()) throw new Error('Vision state requires a private directory owned by the current user')
  if (windows) await checkWindows(path, true)
  else if ((info.mode & 0o077) !== 0 || info.uid !== process.getuid()) {
    throw new Error('Vision state requires a private directory owned by the current user')
  }
}

export async function openPrivateMetadata(path) {
  if (windows) await checkWindows(path, false)
  const flags = windows ? constants.O_RDONLY : constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
  const file = await open(path, flags)
  try {
    const info = await file.stat()
    if (!info.isFile() || info.size > stateLimit ||
        (!windows && ((info.mode & 0o077) !== 0 || info.uid !== process.getuid()))) {
      throw new Error('Invalid Vision session metadata file')
    }
    return file
  } catch (error) {
    await file.close()
    throw error
  }
}
