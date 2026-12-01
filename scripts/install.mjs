import { spawnSync } from 'node:child_process'
import { constants } from 'node:fs'
import { access, copyFile, cp, lstat, mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

async function findNpm() {
  const dir = dirname(process.execPath)
  const override = process.env.VISION_NPM_CLI
  if (override && !isAbsolute(override)) throw new Error('VISION_NPM_CLI must be an absolute path')
  const candidates = override ? [override] : [
    join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    resolve(dir, '../lib/node_modules/npm/bin/npm-cli.js'),
    '/usr/share/nodejs/npm/bin/npm-cli.js',
  ]
  for (const candidate of candidates) {
    try {
      await access(candidate, constants.R_OK)
      return candidate
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error
    }
  }
  throw new Error('Install npm alongside Node, or set VISION_NPM_CLI to its trusted npm-cli.js')
}

function run(args, cwd) {
  const result = spawnSync(process.execPath, args, { cwd, stdio: 'inherit', windowsHide: true })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error('Install check exited with status ' + result.status)
}

async function install() {
  const [prefixArgument, profile = 'core', ...extra] = process.argv.slice(2)
  if (!prefixArgument || !isAbsolute(prefixArgument) || extra.length || !['core', 'engineering'].includes(profile)) {
    throw new Error('Usage: node scripts/install.mjs ABSOLUTE_PREFIX [core|engineering]')
  }
  if (profile === 'engineering' && process.platform !== 'linux') {
    throw new Error('The isolated engineering profile requires Linux. Install the core profile on this platform.')
  }
  const prefix = resolve(prefixArgument)
  if (prefix === dirname(prefix)) throw new Error('Select an installation directory below the filesystem root')
  try {
    await lstat(prefix)
    throw new Error('Select a new installation directory; the destination already exists')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const npm = await findNpm()
  const parent = dirname(prefix)
  await mkdir(parent, { recursive: true })
  const staging = await mkdtemp(join(parent, '.' + basename(prefix) + '-'))
  try {
    for (const name of ['package.json', 'package-lock.json', 'LICENSE', 'THIRD_PARTY_NOTICES.md']) {
      await copyFile(join(root, name), join(staging, name), constants.COPYFILE_EXCL)
    }
    for (const name of ['runtime', 'scripts', 'docs', ...(profile === 'engineering' ? ['worker'] : [])]) {
      await cp(join(root, name), join(staging, name), { recursive: true, errorOnExist: true, force: false })
    }
    run([npm, 'ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], staging)
    run(['scripts/build.mjs', ...(profile === 'core' ? ['--core'] : [])], staging)
    run(['runtime/cli.mjs', 'diagnostics'], staging)
    const fixture = await mkdtemp(join(staging, '.probe-'))
    try {
      const { configuration, start } = await import(pathToFileURL(join(staging, 'runtime', 'runtime.mjs')))
      await start(configuration({
        VISION_STATE: join(fixture, 'state'),
        ...(profile === 'engineering' && { VISION_WORKSPACE: fixture }),
      }))
    } finally {
      await rm(fixture, { recursive: true, force: true })
    }
    await rename(staging, prefix)
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
  console.log('Installed ' + profile + '. Run: node ' + JSON.stringify(join(prefix, 'runtime', 'cli.mjs')) + ' help')
}

install().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
