import ignore from 'ignore'

const chunks = []
for await (const chunk of process.stdin) chunks.push(chunk)
const { paths, policies } = JSON.parse(Buffer.concat(chunks).toString('utf8'))
const rules = new Map()
for (const { directory, policy } of policies) {
  if (policy.includes('\uFFFD')) throw new Error('Invalid UTF-8 ignore policy')
  rules.set(directory, ignore({ ignorecase: false }).add(policy))
}
console.log(JSON.stringify(paths.filter(path => !ignoredByRepository(path, rules))))

function applicableDirectories(path) {
  const parts = path.split('/')
  return ['.', ...parts.slice(0, -1).map((_part, index) => parts.slice(0, index + 1).join('/'))]
}

function ignoredByRepository(path, rules) {
  const parts = path.split('/')
  const directories = applicableDirectories(path)
  // Git does not traverse an excluded parent. Within a reachable directory,
  // matching child rules override matching ancestor rules.
  for (let depth = 1; depth <= parts.length; depth++) {
    let ignored = false
    for (let index = 0; index < depth; index++) {
      const matcher = rules.get(directories[index])
      if (!matcher) continue
      const relative = parts.slice(index, depth).join('/') + (depth < parts.length ? '/' : '')
      const decision = matcher.test(relative)
      if (decision.ignored || decision.unignored) ignored = decision.ignored
    }
    if (ignored) return true
  }
  return false
}
