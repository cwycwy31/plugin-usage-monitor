import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { extractToolNamesFromSource, mergeToolOwners, scanPackageTools } from '../lib/ownership.js'

test('extractToolNamesFromSource matches register-adjacent names only', () => {
  const source = [
    '// ctx.tools.register({ name: "commented" })',
    '/* tools.register({ name: "blocked" }) */',
    'ctx.tools.register(defineTool({ name: "alpha", description: "x" }))',
    'tools.register({ name: \'beta\' })',
    'const label = "alpha"',
    'tools.register({ ' + ' '.repeat(920) + 'name: "late" })',
  ].join('\n')
  const found = extractToolNamesFromSource(source, new Set(['alpha', 'beta', 'commented', 'blocked', 'late']))
  assert.deepEqual(found.sort(), ['alpha', 'beta'])
})

test('defineTool definitions registered through helpers are extracted', () => {
  const source = [
    'const send = defineTool({ name: "agent_teams_send", description: "send" })',
    'function registerTeamTool(def) { return ctx.tools.register(def) }',
    'registerTeamTool(send)',
  ].join('\n')
  assert.deepEqual(extractToolNamesFromSource(source, new Set(['agent_teams_send'])), ['agent_teams_send'])
})

test('a name near a non-tool register is not attributed', () => {
  const source = 'pluginRegistry.register({ id: 1, meta: { name: "alpha" } })'
  assert.deepEqual(extractToolNamesFromSource(source, new Set(['alpha'])), [])
})

test('a tool name assigned to a local variable and passed to tools.register is extracted', () => {
  const source = [
    'const preferred = config.toolName || "modlens_read_image"',
    'if (ready) ctx.tools.register(readImageTool(preferred))',
  ].join('\n')
  assert.deepEqual(extractToolNamesFromSource(source, new Set(['modlens_read_image'])), ['modlens_read_image'])
})

test('scanPackageTools finds definitions away from registration when the package registers tools', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-defs-'))
  try {
    await mkdir(join(dir, 'src'), { recursive: true })
    await writeFile(join(dir, 'src', 'defs.js'), 'export const defs = [{ name: "alpha", description: "A", execute() {} }]')
    await writeFile(join(dir, 'src', 'index.js'), 'for (const def of defs) ctx.tools.register(def)')
    const result = await scanPackageTools(dir, new Set(['alpha']))
    assert.equal(result.hasRegistration, true)
    assert.deepEqual(result.tools, ['alpha'])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('scanPackageTools ignores named definitions in packages that never register tools', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-defs-only-'))
  try {
    await mkdir(join(dir, 'src'), { recursive: true })
    await writeFile(join(dir, 'src', 'defs.js'), 'export const defs = [{ name: "alpha", description: "A", execute() {} }]')
    const result = await scanPackageTools(dir, new Set(['alpha']))
    assert.equal(result.hasRegistration, false)
    assert.deepEqual(result.tools, [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('scanPackageTools reads JS files and ignores non-source directories', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-scan-'))
  try {
    await mkdir(join(dir, 'src'), { recursive: true })
    await mkdir(join(dir, 'node_modules', 'dep'), { recursive: true })
    await mkdir(join(dir, 'test'), { recursive: true })
    await mkdir(join(dir, 'tests'), { recursive: true })
    await mkdir(join(dir, 'docs'), { recursive: true })
    await mkdir(join(dir, '.git'), { recursive: true })
    await mkdir(join(dir, '__tests__'), { recursive: true })
    await writeFile(join(dir, 'src', 'index.js'), 'tools.register({ name: "alpha" })')
    await writeFile(join(dir, 'src', 'helper.test.js'), 'defineTool({ name: "eta" })')
    await writeFile(join(dir, 'node_modules', 'dep', 'x.js'), 'tools.register({ name: "beta" })')
    await writeFile(join(dir, 'test', 'x.test.js'), 'tools.register({ name: "gamma" })')
    await writeFile(join(dir, 'tests', 'y.js'), 'tools.register({ name: "delta" })')
    await writeFile(join(dir, 'docs', 'guide.js'), 'tools.register({ name: "epsilon" })')
    await writeFile(join(dir, '.git', 'hook.js'), 'tools.register({ name: "zeta" })')
    await writeFile(join(dir, '__tests__', 'x.js'), 'tools.register({ name: "theta" })')
    const known = new Set(['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta'])
    const result = await scanPackageTools(dir, known)
    assert.deepEqual(result.tools, ['alpha'])
    assert.equal(result.truncated, false)
    assert.equal(result.hasRegistration, true)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('scanPackageTools reports truncation when a file or total byte limit is hit', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-scan-limit-'))
  try {
    await mkdir(join(dir, 'src'), { recursive: true })
    const file = join(dir, 'src', 'big.js')
    await writeFile(file, '/* ' + 'x'.repeat(200) + ' */ tools.register({ name: "beta" })')
    const byFile = await scanPackageTools(dir, new Set(['beta']), { maxFileBytes: 20 })
    assert.equal(byFile.truncated, true)
    assert.deepEqual(byFile.tools, [])
    const byTotal = await scanPackageTools(dir, new Set(['beta']), { maxTotalBytes: 20 })
    assert.equal(byTotal.truncated, true)
    assert.deepEqual(byTotal.tools, [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('scanPackageTools flags model API usage', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-llm-'))
  try {
    await mkdir(join(dir, 'src'), { recursive: true })
    await writeFile(join(dir, 'src', 'caller.js'), 'export async function* run(ctx, options) { yield* ctx.llm.stream(options) }')
    const result = await scanPackageTools(dir, new Set())
    assert.equal(result.usesLlm, true)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('scanPackageTools ignores model API text in comments', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-llm-comment-'))
  try {
    await mkdir(join(dir, 'src'), { recursive: true })
    await writeFile(join(dir, 'src', 'notes.js'), '// ctx.llm.stream(options)\n/* llm.stream(copy) */')
    const result = await scanPackageTools(dir, new Set())
    assert.equal(result.usesLlm, false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('mergeToolOwners drops ambiguous names and applies overrides', () => {
  const merged = mergeToolOwners(new Map([
    ['bundle-a', ['alpha', 'shared']],
    ['bundle-b', ['beta', 'shared']],
  ]), { gamma: 'bundle-c' })
  assert.deepEqual(merged.owners, { alpha: 'bundle-a', beta: 'bundle-b', gamma: 'bundle-c' })
  assert.deepEqual(merged.ambiguous, ['shared'])
  const overridden = mergeToolOwners([['bundle-a', ['shared']], ['bundle-b', ['shared']]], { shared: 'bundle-b' })
  assert.equal(overridden.owners.shared, 'bundle-b')
  assert.deepEqual(overridden.ambiguous, [])
})
