import test from 'node:test'
import assert from 'node:assert/strict'
import { LoopTracker, stableStringify, digest } from '../lib/loops.js'

const limits = { errorLimit: 3, repeatLimit: 4 }

test('three consecutive errors trigger and a success resets the count', () => {
  const tracker = new LoopTracker()
  const base = { sessionId: 's', tool: 'x', args: { i: 0 }, result: 'r', error: false, ...limits }
  assert.equal(tracker.observe({ ...base, result: 'e1', error: true }).trigger, null)
  assert.equal(tracker.observe({ ...base, result: 'e2', error: true }).trigger, null)
  assert.equal(tracker.observe({ ...base, result: 'done', error: false }).trigger, null)
  assert.equal(tracker.observe({ ...base, result: 'e3', error: true }).consecutiveErrors, 1)
  const third = tracker.observe({ ...base, result: 'e4', error: true })
  assert.equal(third.consecutiveErrors, 2)
  assert.equal(third.trigger, null)
})

test('four identical calls trigger and a different result resets the count', () => {
  const tracker = new LoopTracker()
  const base = { sessionId: 's', tool: 'x', args: { a: 1 }, result: { same: true }, error: false, ...limits }
  assert.equal(tracker.observe(base).identicalRepeats, 1)
  assert.equal(tracker.observe(base).identicalRepeats, 2)
  assert.equal(tracker.observe(base).identicalRepeats, 3)
  assert.equal(tracker.observe(base).trigger, 'identical_repeats')
  const reset = tracker.observe({ ...base, args: { a: 2 } })
  assert.equal(reset.identicalRepeats, 1)
  assert.equal(reset.trigger, null)
})

test('missing session never triggers and sessions stay isolated', () => {
  const tracker = new LoopTracker()
  const base = { tool: 'x', args: { a: 1 }, result: 'same', error: true, ...limits }
  for (let i = 0; i < 3; i++) assert.equal(tracker.observe(base).trigger, null)
  assert.equal(tracker.observe({ ...base, sessionId: 'a' }).trigger, null)
  assert.equal(tracker.observe({ ...base, sessionId: 'a' }).trigger, null)
  assert.equal(tracker.observe({ ...base, sessionId: 'b' }).consecutiveErrors, 1)
  assert.equal(tracker.observe({ ...base, sessionId: 'a' }).trigger, 'consecutive_errors')
})

test('forgetSession removes only that session', () => {
  const tracker = new LoopTracker()
  const base = { tool: 'x', args: { a: 1 }, result: 'same', error: true, ...limits }
  assert.equal(tracker.observe({ ...base, sessionId: 'a' }).consecutiveErrors, 1)
  assert.equal(tracker.observe({ ...base, sessionId: 'b' }).consecutiveErrors, 1)
  tracker.forgetSession('a')
  assert.equal(tracker.observe({ ...base, sessionId: 'a' }).consecutiveErrors, 1)
  assert.equal(tracker.observe({ ...base, sessionId: 'b' }).consecutiveErrors, 2)
})

test('digests ignore object key order', () => {
  assert.equal(stableStringify({ a: 1, b: { c: 2, d: 3 } }), stableStringify({ b: { d: 3, c: 2 }, a: 1 }))
  assert.equal(digest({ a: 1, b: 2 }), digest({ b: 2, a: 1 }))
  assert.equal(digest({ a: 1 }).length, 16)
  assert.notEqual(digest({ a: 1 }), digest({ a: 2 }))
})
