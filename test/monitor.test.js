import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeConfig } from '../lib/config.js'
import { createState } from '../lib/state.js'
import { Monitor, summarizeRecent, brakeDenialMessage } from '../lib/monitor.js'

const T0 = 1_000_000

function makeMonitor(overrides = {}) {
  let now = T0
  const config = normalizeConfig(overrides)
  const state = createState(T0)
  const monitor = new Monitor({ config, state, now: () => now })
  return { monitor, state, config, setNow: value => { now = value }, getNow: () => now }
}

function fail(monitor, i) {
  return monitor.recordCall({
    sessionId: 's1', tool: 'x', args: { i }, result: `err-${i}`, durationMs: 1, error: true,
  })
}

test('third consecutive failure brakes the session tool for the cooldown', () => {
  const { monitor, state, getNow } = makeMonitor()
  assert.equal(fail(monitor, 1).brake, undefined)
  assert.equal(fail(monitor, 2).brake, undefined)
  const result = fail(monitor, 3)
  assert.deepEqual(result.brake, { sessionId: 's1', tool: 'x', reason: 'consecutive_errors', triggeredAt: T0, until: T0 + 600000 })
  assert.equal(state.alerts[0].kind, 'loop')
  assert.equal(state.alerts[0].reason, 'consecutive_errors')
  assert.deepEqual(monitor.isBraking('s1', 'x'), result.brake)
  assert.equal(monitor.isBraking('s1', 'other'), undefined)
  assert.equal(monitor.isBraking('s2', 'x'), undefined)
})

test('resume removes the brake and a second resume returns false', () => {
  const { monitor, state } = makeMonitor()
  fail(monitor, 1); fail(monitor, 2); fail(monitor, 3)
  assert.equal(monitor.resume('s1', 'x'), true)
  assert.equal(monitor.isBraking('s1', 'x'), undefined)
  assert.equal(state.brakes.length, 0)
  assert.equal(monitor.resume('s1', 'x'), false)
})

test('expired brakes are not returned and are dropped', () => {
  const { monitor, state, setNow } = makeMonitor()
  fail(monitor, 1); fail(monitor, 2); const { brake } = fail(monitor, 3)
  setNow(brake.until)
  assert.equal(monitor.isBraking('s1', 'x'), undefined)
  assert.deepEqual(monitor.listBrakes(), [])
  assert.equal(state.brakes.length, 0)
})

test('disabled auto-brake still alerts once and creates no brake', () => {
  const { monitor, state } = makeMonitor({ autoBrake: { enabled: false }, alerts: { minCalls: 100 } })
  fail(monitor, 1); fail(monitor, 2)
  assert.equal(fail(monitor, 3).brake, undefined)
  assert.equal(state.brakes.length, 0)
  assert.equal(state.alerts.filter(alert => alert.kind === 'loop').length, 1)
  fail(monitor, 4)
  assert.equal(state.alerts.filter(alert => alert.kind === 'loop').length, 1)
})

test('calls denied by the monitor change nothing and never count toward loops', () => {
  const { monitor, state } = makeMonitor()
  for (let i = 1; i <= 3; i++) {
    const result = monitor.recordCall({ sessionId: 's1', tool: 'x', args: { i }, result: 'no', durationMs: 1, error: true, deniedByMonitor: true })
    assert.deepEqual(result, { alerts: [] })
  }
  assert.equal(state.tools.x, undefined)
  fail(monitor, 1); fail(monitor, 2)
  assert.equal(state.brakes.length, 0)
})

test('calls without a session count in stats but never brake', () => {
  const { monitor, state } = makeMonitor({ alerts: { minCalls: 100 } })
  for (let i = 1; i <= 3; i++) {
    monitor.recordCall({ tool: 'x', args: { i }, result: `e-${i}`, durationMs: 1, error: true })
  }
  assert.equal(state.tools.x.calls, 3)
  assert.equal(state.brakes.length, 0)
  assert.equal(state.alerts.filter(alert => alert.kind === 'loop').length, 0)
})

test('recent error rate crossing the threshold adds one error-rate alert', () => {
  let now = T0
  const config = normalizeConfig({ alerts: { minCalls: 5, errorRatePercent: 30, slowMs: 100000 } })
  const state = createState(T0)
  const monitor = new Monitor({ config, state, now: () => now })
  const errors = [true, true, false, false, false]
  for (let i = 0; i < errors.length; i++) {
    now = T0 + i
    monitor.recordCall({ sessionId: 's1', tool: 'x', args: { i }, result: `r-${i}`, durationMs: 1, error: errors[i] })
  }
  assert.equal(state.alerts.filter(alert => alert.kind === 'error_rate').length, 1)
  assert.equal(state.alerts.filter(alert => alert.kind === 'loop').length, 0)
  assert.deepEqual(monitor.recentHealth(state.tools.x), { calls: 5, errors: 2, errorRate: 0.4, avgMs: 1 })
  assert.deepEqual(summarizeRecent([{ at: 1, ok: false, ms: 2 }, { at: 2, ok: true, ms: 4 }, { at: 3, ok: false, ms: 6 }]), { calls: 3, errors: 2, errorRate: 2 / 3, avgMs: 4 })
})

test('a call slower than the threshold adds one slow alert', () => {
  const { monitor, state } = makeMonitor({ alerts: { minCalls: 100, slowMs: 100 } })
  monitor.recordCall({ sessionId: 's1', tool: 'x', args: {}, result: 'ok', durationMs: 150, error: false })
  assert.equal(state.alerts.filter(alert => alert.kind === 'slow').length, 1)
  assert.equal(state.alerts[0].tool, 'x')
})

test('state keeps unexpired brakes across a new Monitor', () => {
  const first = makeMonitor()
  fail(first.monitor, 1); fail(first.monitor, 2); fail(first.monitor, 3)
  const second = new Monitor({ config: first.config, state: first.state, now: () => T0 + 1000 })
  assert.ok(second.isBraking('s1', 'x'))
  assert.equal(first.state.tools.x.calls, 3)
})

test('denial message names the tool, reason, cooldown, and both tab labels', () => {
  const text = brakeDenialMessage({
    tool: 'read', reason: 'consecutive_errors', triggeredAt: 0, until: 600000,
  })
  assert.match(text, /read/)
  assert.match(text, /consecutive errors/)
  assert.match(text, /10 min/)
  assert.match(text, /Plugins → Usage \(使用情况\)/)
})
