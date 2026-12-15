import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeConfig } from '../lib/config.js'

test('fills defaults and keeps valid overrides', () => {
  const c = normalizeConfig({ autoBrake: { consecutiveErrors: 5 }, toolOwners: { compress: 'billion-context' }, retentionDays: 7 })
  assert.equal(c.autoBrake.consecutiveErrors, 5)
  assert.equal(c.autoBrake.identicalRepeats, 4)
  assert.equal(c.autoBrake.cooldownMs, 600000)
  assert.equal(c.retentionDays, 7)
  assert.deepEqual(c.toolOwners, { compress: 'billion-context' })
})

test('clamps invalid numbers and ignores non-string owners', () => {
  const c = normalizeConfig({ autoBrake: { consecutiveErrors: 0, cooldownMs: -1 }, retentionDays: 999, alerts: { errorRatePercent: 300 }, toolOwners: { a: 1, b: 'pkg' } })
  assert.equal(c.autoBrake.consecutiveErrors, 1)
  assert.equal(c.autoBrake.cooldownMs, 1000)
  assert.equal(c.retentionDays, 365)
  assert.equal(c.alerts.errorRatePercent, 100)
  assert.deepEqual(c.toolOwners, { b: 'pkg' })
})
