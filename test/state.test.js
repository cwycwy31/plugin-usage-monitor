import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  createState,
  normalizeState,
  loadState,
  saveState,
  recordCall,
  pruneState,
  localDay,
  resolveStatePath,
} from '../lib/state.js'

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

test('createState includes an LLM feed state', () => {
  const s = createState(1000)
  assert.deepEqual(s.ignoredSuspiciousPlugins, [])
  assert.match(s.llm.feedId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  assert.equal(s.llm.nextAlertId, 1)
  assert.deepEqual(s.llm.sessions, {})
  assert.deepEqual(s.llm.alerts, [])
  assert.deepEqual(s.llm.pauses, [])
  assert.deepEqual(s.llm.preferences, { autoPause: false })
})

test('normalizeState keeps unique ignored suspicious plugin names', () => {
  const raw = {
    ...createState(1000),
    ignoredSuspiciousPlugins: ['@test/a', '', 7, '@test/a', '@test/b'],
  }
  const s = normalizeState(raw, 1000)
  assert.deepEqual(s.ignoredSuspiciousPlugins, ['@test/a', '@test/b'])
})

test('normalizeState keeps valid LLM aggregates, alerts, pauses, and preferences', () => {
  const raw = {
    version: 1,
    startedAt: 1000,
    tools: {},
    alerts: [],
    brakes: [],
    llm: {
      feedId: 'feed-1',
      nextAlertId: 4,
      sessions: {
        s1: {
          attempts: 2, completed: 1, failed: 1, aborted: 0,
          inputTokens: 10, outputTokens: 5, totalTokens: 15, usageKnownCalls: 1,
          lastCallAt: 2000, lastUsedAt: 2000, cooldownClearedAt: 0,
        },
        bad: 'not-a-session',
      },
      alerts: [{
        id: 3, createdAt: 3000, sessionId: 's1', reasons: ['idle_burn'],
        attempts: 2, completed: 1, failed: 1, aborted: 0,
        inputTokens: 10, outputTokens: 5, totalTokens: 15, usageKnownCalls: 1,
        partialUsage: false, providerModels: ['p'], purposes: [],
      }],
      pauses: [
        { sessionId: 's1', pausedAt: 3000, alertId: 3, reasons: ['idle_burn'] },
        { sessionId: '' },
      ],
      preferences: { autoPause: true },
    },
  }
  const s = normalizeState(raw, 5000)
  assert.equal(s.llm.feedId, 'feed-1')
  assert.equal(s.llm.sessions.s1.attempts, 2)
  assert.equal(s.llm.sessions.s1.usageKnownCalls, 1)
  assert.equal(s.llm.sessions.bad, undefined)
  assert.equal(s.llm.alerts.length, 1)
  assert.equal(s.llm.alerts[0].id, 3)
  assert.deepEqual(s.llm.alerts[0].reasons, ['idle_burn'])
  assert.equal(s.llm.pauses.length, 1)
  assert.equal(s.llm.preferences.autoPause, true)
  assert.equal(s.llm.nextAlertId, 4)
})

test('normalizeState preserves alert thresholds and stall detail', () => {
  const raw = {
    version: 1,
    startedAt: 1000,
    tools: {},
    alerts: [],
    brakes: [],
    llm: {
      feedId: 'f',
      nextAlertId: 2,
      sessions: {},
      alerts: [{
        id: 1,
        createdAt: 100,
        sessionId: 's1',
        reasons: ['stalled'],
        agentLoopCalls: 2,
        freshTokens: 7,
        tokenBasis: 'fresh',
        thresholds: {
          windowMs: 300000,
          loopCalls: 5,
          idleCalls: 3,
          tokenCalls: 8,
          tokenBudget: 300000,
          stallMs: 120000,
          cooldownMs: 600000,
        },
        stall: { openCalls: 1, longestMs: 120500, thresholdMs: 120000 },
      }],
      pauses: [],
      preferences: {},
    },
  }
  const s = normalizeState(raw, 5000)
  assert.deepEqual(s.llm.alerts[0].thresholds, raw.llm.alerts[0].thresholds)
  assert.deepEqual(s.llm.alerts[0].stall, raw.llm.alerts[0].stall)
  assert.equal(s.llm.alerts[0].agentLoopCalls, 2)
  assert.equal(s.llm.alerts[0].freshTokens, 7)
  assert.equal(s.llm.alerts[0].tokenBasis, 'fresh')
})

test('pruneState drops old LLM alerts, sessions, and pauses', () => {
  const now = 1_900_000_000_000
  const old = now - 40 * 86400000
  const s = createState(now)
  s.llm.sessions = {
    old: {
      attempts: 1, completed: 1, failed: 0, aborted: 0,
      inputTokens: 0, outputTokens: 0, totalTokens: 0, usageKnownCalls: 0,
      lastCallAt: old, lastUsedAt: old, cooldownClearedAt: 0,
    },
    fresh: {
      attempts: 1, completed: 1, failed: 0, aborted: 0,
      inputTokens: 0, outputTokens: 0, totalTokens: 0, usageKnownCalls: 0,
      lastCallAt: now, lastUsedAt: now, cooldownClearedAt: 0,
    },
  }
  s.llm.alerts = [
    { id: 1, createdAt: old, sessionId: 'old', reasons: ['idle_burn'] },
    { id: 2, createdAt: now, sessionId: 'fresh', reasons: ['idle_burn'] },
  ]
  s.llm.pauses = [
    { sessionId: 'old', pausedAt: old, alertId: 1, reasons: ['idle_burn'] },
    { sessionId: 'fresh', pausedAt: now, alertId: 2, reasons: ['idle_burn'] },
  ]
  pruneState(s, { retentionDays: 30 }, now)
  assert.equal(s.llm.sessions.old, undefined)
  assert.ok(s.llm.sessions.fresh)
  assert.deepEqual(s.llm.alerts.map(alert => alert.id), [2])
  assert.deepEqual(s.llm.pauses.map(pause => pause.sessionId), ['fresh'])
})

test('state without an llm block loads cleanly and gets LLM defaults', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-llm-'))
  const file = join(dir, 'state.json')
  await writeFile(file, JSON.stringify({
    version: 1, startedAt: 1000, tools: {}, alerts: [], brakes: [],
  }))
  const loaded = await loadState(file, 5000)
  assert.equal(loaded.warning, undefined)
  assert.match(loaded.state.llm.feedId, /^[0-9a-f-]{36}$/i)
  await rm(dir, { recursive: true, force: true })
})

test('malformed llm state is reported and replaced with a valid shape', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pum-llm-'))
  const file = join(dir, 'state.json')
  await writeFile(file, JSON.stringify({
    version: 1, startedAt: 1000, tools: {}, alerts: [], brakes: [], llm: 'broken',
  }))
  const loaded = await loadState(file, 5000)
  assert.match(loaded.warning, /state/i)
  assert.match(loaded.state.llm.feedId, /^[0-9a-f-]{36}$/i)
  assert.deepEqual(loaded.state.llm.preferences, { autoPause: false })
  await rm(dir, { recursive: true, force: true })
})
