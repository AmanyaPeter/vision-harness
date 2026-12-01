import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const args = process.argv.slice(2)
if (args.length > 1 || args.some(arg => arg !== '--core')) {
  console.error('Usage: node scripts/build.mjs [--core]')
  process.exit(2)
}

for (const name of readdirSync(new URL('../runtime/', import.meta.url)).sort()) {
  if (name.endsWith('.mjs')) execFileSync(process.execPath, ['--check', 'runtime/' + name], { cwd: root, stdio: 'inherit' })
}
if (process.platform === 'linux' && !args.includes('--core')) {
  execFileSync('bash', ['scripts/build-worker.sh'], { cwd: root, stdio: 'inherit' })
}
