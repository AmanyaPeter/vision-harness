import { execFileSync } from 'node:child_process'

export function sandboxAvailable() {
  try {
    return execFileSync('/usr/bin/bwrap', ['--help'], { encoding: 'utf8' }).includes('--ro-bind-fd')
  } catch {
    return false
  }
}
