import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createState, loadState, saveState, recordCall, pruneState, localDay, resolveStatePath } from '../lib/state.js'

test('recordCall updates totals, day bucket, and recent cap', () => {
  const now = new Date(2026, 11, 15, 10, 0, 0).getTime()
  const s = createState(now)
  for (let i = 0; i < 25; i++) recordCall(s, { tool: 'x', at: now + i, durationMs: 10, error: i === 0 })
  assert.equal(s.tools.x.calls, 25)
  assert.equal(s.tools.x.errors, 1)
  assert.equal(s.tools.x.recent.length, 20)
  assert.equal(s.tools.x.recent[0].at, now + 5)
  assert.ok(s.tools.x.recent.every(r => r.ok))
  assert.equal(s.tools.x.days[localDay(now)].calls, 25)
  assert.equal(s.tools.x.lastUsedAt, now + 24)
})

test('round-trips state and preserves startedAt', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-'))
  const file = join(dir, 'state.json')
  const s = createState(1000)
  recordCall(s, { tool: 'x', at: 2000, durationMs: 5, error: false })
  await saveState(file, s)
  const loaded = await loadState(file, 999999)
  assert.equal(loaded.warning, undefined)
  assert.equal(loaded.state.startedAt, 1000)
  assert.equal(loaded.state.tools.x.calls, 1)
  await rm(dir, { recursive: true, force: true })
})

test('corrupt state starts fresh with a warning', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-'))
  const file = join(dir, 'state.json')
  await writeFile(file, '{ broken')
  const loaded = await loadState(file, 5000)
  assert.equal(loaded.state.startedAt, 5000)
  assert.match(loaded.warning, /state/i)
  await rm(dir, { recursive: true, force: true })
})

test('prune removes old days and keeps totals', () => {
  const now = new Date(2026, 11, 15, 12).getTime()
  const s = createState(now)
  recordCall(s, { tool: 'x', at: now - 40 * 86400000, durationMs: 1, error: false })
  pruneState(s, { retentionDays: 30 }, now)
  assert.equal(Object.keys(s.tools.x.days).length, 0)
  assert.equal(s.tools.x.calls, 1)
})

test('state path uses DSH_PROFILE and falls back to the profile directory name', () => {
  const home = join(process.cwd(), 'fake-home')
  assert.equal(
    resolveStatePath({ DSH_HOME: home, DSH_PROFILE: 'work' }),
    join(home, 'plugin-usage-monitor', 'work.json'),
  )
  assert.equal(
    resolveStatePath({ DSH_HOME: home, DSH_PROFILE_DIR: join(home, 'profiles', 'desktop') }),
    join(home, 'plugin-usage-monitor', 'desktop.json'),
  )
})

test('repairs wrong-typed state fields and reports a warning', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-'))
  const file = join(dir, 'state.json')
  await writeFile(file, JSON.stringify({ startedAt: 'yesterday', tools: [], alerts: 'nope', brakes: {} }))
  const loaded = await loadState(file, 5000)
  assert.equal(loaded.state.startedAt, 5000)
  assert.deepEqual(loaded.state.tools, {})
  assert.deepEqual(loaded.state.alerts, [])
  assert.deepEqual(loaded.state.brakes, [])
  assert.match(loaded.warning, /state/i)
  await rm(dir, { recursive: true, force: true })
})

test('an empty object state gets a warning instead of silently starting over', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-'))
  const file = join(dir, 'state.json')
  await writeFile(file, '{}')
  const loaded = await loadState(file, 5000)
  assert.match(loaded.warning, /state/i)
  assert.equal(loaded.state.startedAt, 5000)
  await rm(dir, { recursive: true, force: true })
})

test('a wrong-typed tool field is repaired and reported', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-'))
  const file = join(dir, 'state.json')
  await writeFile(file, JSON.stringify({
    version: 1,
    startedAt: 1000,
    tools: { x: { calls: 'many', errors: 0, totalMs: 0, maxMs: 0, days: {}, recent: [] } },
    alerts: [],
    brakes: [],
  }))
  const loaded = await loadState(file, 5000)
  assert.equal(loaded.state.startedAt, 1000)
  assert.equal(loaded.state.tools.x.calls, 0)
  assert.match(loaded.warning, /state/i)
  await rm(dir, { recursive: true, force: true })
})
