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

test('llmWatch has the agreed defaults', () => {
  assert.deepEqual(normalizeConfig({}).llmWatch, {
    enabled: true,
    windowMs: 300000,
    loopCalls: 5,
    idleCalls: 3,
    tokenCalls: 8,
    tokenBudget: 300000,
    stallMs: 120000,
    cooldownMs: 600000,
  })
})

test('llmWatch clamps numeric values and falls back on invalid types', () => {
  const c = normalizeConfig({
    llmWatch: {
      enabled: 'yes',
      windowMs: 1,
      loopCalls: 'many',
      idleCalls: 0,
      tokenCalls: 0,
      tokenBudget: -5,
      stallMs: 1,
      cooldownMs: 1,
    },
  })
  assert.equal(c.llmWatch.enabled, true)
  assert.equal(c.llmWatch.windowMs, 10000)
  assert.equal(c.llmWatch.loopCalls, 5)
  assert.equal(c.llmWatch.idleCalls, 1)
  assert.equal(c.llmWatch.tokenCalls, 1)
  assert.equal(c.llmWatch.tokenBudget, 1)
  assert.equal(c.llmWatch.stallMs, 1000)
  assert.equal(c.llmWatch.cooldownMs, 1000)
})
