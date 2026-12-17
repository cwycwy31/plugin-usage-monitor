import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeConfig } from '../lib/config.js'
import { createState } from '../lib/state.js'
import {
  LlmWatch,
  wrapLlmStream,
  isLlmProgressEvent,
  agentRunning,
} from '../lib/llm-watch.js'

function setup(llmWatch = {}, start = 1000) {
  const config = normalizeConfig({ llmWatch })
  const state = createState(start)
  const clock = { now: start }
  let nextId = 0
  const watch = new LlmWatch({
    config,
    state,
    now: () => clock.now,
    newRequestId: () => `r${++nextId}`,
  })
  return { watch, state, clock, config }
}

function quiet(extra = {}) {
  return {
    loopCalls: 1000,
    idleCalls: 1000,
    tokenCalls: 1000,
    tokenBudget: 1000000,
    stallMs: 1000000,
    cooldownMs: 600000,
    ...extra,
  }
}

function request(watch, sessionId = 's1') {
  return watch.startRequest({ sessionId, provider: 'deepseek', model: 'chat', purpose: 'p' })
}

async function drain(iterable) {
  const chunks = []
  for await (const chunk of iterable) chunks.push(chunk)
  return chunks
}

function llmAlert(id, createdAt, sessionId = 's1') {
  return {
    id,
    createdAt,
    sessionId,
    reasons: ['idle_burn'],
    attempts: 1,
    completed: 1,
    failed: 0,
    aborted: 0,
    inputTokens: 1,
    outputTokens: 1,
    totalTokens: 2,
    usageKnownCalls: 1,
    partialUsage: false,
    providerModels: ['deepseek/chat'],
    purposes: ['p'],
    windowMs: 300000,
  }
}

test('a started request records attempts, usage, and completion', () => {
  const { watch, state } = setup(quiet())
  const id = request(watch)
  assert.equal(typeof id, 'string')
  watch.observeChunk(id, { type: 'usage', usage: { inputTokens: 10, outputTokens: 5 } })
  watch.endRequest(id)
  const stats = state.llm.sessions.s1
  assert.equal(stats.attempts, 1)
  assert.equal(stats.completed, 1)
  assert.equal(stats.failed, 0)
  assert.equal(stats.aborted, 0)
  assert.equal(stats.inputTokens, 10)
  assert.equal(stats.outputTokens, 5)
  assert.equal(stats.totalTokens, 15)
  assert.equal(stats.usageKnownCalls, 1)
})

test('cumulative usage chunks use the maximum, not a sum', () => {
  const { watch, state } = setup(quiet())
  const id = request(watch)
  watch.observeChunk(id, { type: 'usage', usage: { inputTokens: 10, outputTokens: 5, totalTokens: 20 } })
  watch.observeChunk(id, { type: 'usage', usage: { inputTokens: 12, outputTokens: 7, totalTokens: 25 } })
  watch.endRequest(id)
  const stats = state.llm.sessions.s1
  assert.equal(stats.inputTokens, 12)
  assert.equal(stats.outputTokens, 7)
  assert.equal(stats.totalTokens, 25)
  assert.equal(stats.usageKnownCalls, 1)
})

test('failed and aborted attempts still count and keep reported usage', () => {
  const { watch, state } = setup(quiet())
  const first = request(watch)
  watch.observeChunk(first, { type: 'usage', usage: { inputTokens: 4, outputTokens: 0 } })
  watch.endRequest(first, { error: new Error('boom') })
  const second = request(watch)
  watch.observeChunk(second, { type: 'usage', usage: { inputTokens: 6, outputTokens: 0 } })
  watch.endRequest(second, { aborted: true })
  const third = request(watch)
  watch.endRequest(third)
  const stats = state.llm.sessions.s1
  assert.equal(stats.attempts, 3)
  assert.equal(stats.completed, 1)
  assert.equal(stats.failed, 1)
  assert.equal(stats.aborted, 1)
  assert.equal(stats.inputTokens, 10)
  assert.equal(stats.usageKnownCalls, 2)
})

test('a loop of attempted calls with no durable progress creates one alert', () => {
  const { watch, state } = setup(quiet({ loopCalls: 2 }))
  watch.setSessionRunning('s1', true)
  const first = request(watch)
  watch.endRequest(first)
  request(watch)
  assert.equal(state.llm.alerts.length, 1)
  const alert = state.llm.alerts[0]
  assert.equal(alert.sessionId, 's1')
  assert.ok(alert.reasons.includes('no_progress'))
  assert.equal(alert.attempts, 2)
})

test('durable progress since the first call suppresses the loop alert', () => {
  const { watch, state, clock } = setup(quiet({ loopCalls: 2 }))
  watch.setSessionRunning('s1', true)
  const first = request(watch)
  watch.endRequest(first)
  clock.now += 1
  watch.recordProgress('s1')
  clock.now += 1
  request(watch)
  assert.equal(state.llm.alerts.length, 0)
})

test('failed and aborted attempts do not count toward the no-progress loop', () => {
  const { watch, state } = setup(quiet({ loopCalls: 2 }))
  watch.setSessionRunning('s1', true)
  const failed = request(watch)
  watch.endRequest(failed, { error: new Error('TRANSPORT') })
  const aborted = request(watch)
  watch.endRequest(aborted, { aborted: true })
  assert.equal(state.llm.alerts.length, 0)
  const completed = request(watch)
  watch.endRequest(completed)
  assert.equal(state.llm.alerts.length, 0)
  request(watch)
  assert.equal(state.llm.alerts.length, 1)
  const alert = state.llm.alerts[0]
  assert.ok(alert.reasons.includes('no_progress'))
  assert.equal(alert.attempts, 4)
  assert.equal(alert.completed, 1)
  assert.equal(alert.failed, 1)
  assert.equal(alert.aborted, 1)
})

test('calls started while the agent was running do not become idle burn after it stops', () => {
  const { watch, state } = setup(quiet({ idleCalls: 2 }))
  watch.setSessionRunning('s1', true)
  const first = request(watch)
  watch.endRequest(first)
  const second = request(watch)
  watch.endRequest(second)
  watch.setSessionRunning('s1', false)
  watch.tick()
  assert.equal(state.llm.alerts.length, 0)
})

test('calls started with no running agent trigger idle burn', () => {
  const { watch, state } = setup(quiet({ idleCalls: 2 }))
  const first = request(watch)
  watch.endRequest(first)
  const second = request(watch)
  watch.endRequest(second)
  assert.equal(state.llm.alerts.length, 1)
  assert.ok(state.llm.alerts[0].reasons.includes('idle_burn'))
})

test('token burn uses reported tokens as a partial lower bound', () => {
  const { watch, state } = setup(quiet({ tokenCalls: 2, tokenBudget: 10 }))
  watch.setSessionRunning('s1', true)
  const first = request(watch)
  watch.observeChunk(first, { type: 'usage', usage: { inputTokens: 10, outputTokens: 0 } })
  watch.endRequest(first)
  request(watch)
  const alert = state.llm.alerts[0]
  assert.ok(alert.reasons.includes('token_burn'))
  assert.equal(alert.totalTokens, 10)
  assert.equal(alert.freshTokens, 10)
  assert.equal(alert.tokenBasis, 'fresh')
  assert.equal(alert.usageKnownCalls, 1)
  assert.equal(alert.partialUsage, true)
  assert.deepEqual(alert.thresholds, {
    windowMs: 300000,
    loopCalls: 1000,
    idleCalls: 1000,
    tokenCalls: 2,
    tokenBudget: 10,
    stallMs: 1000000,
    cooldownMs: 600000,
  })
})

test('token burn ignores cache-read tokens in the provider total', () => {
  const { watch, state } = setup(quiet({ tokenCalls: 1, tokenBudget: 1000 }))
  watch.setSessionRunning('s1', true)
  const id = request(watch)
  watch.observeChunk(id, {
    type: 'usage',
    usage: { inputTokens: 10, outputTokens: 10, totalTokens: 1000000, cacheReadTokens: 999980 },
  })
  watch.endRequest(id)
  assert.equal(state.llm.alerts.length, 0)
})

test('token burn triggers on effective tokens and records both totals', () => {
  const { watch, state } = setup(quiet({ tokenCalls: 1, tokenBudget: 15 }))
  watch.setSessionRunning('s1', true)
  const id = request(watch)
  watch.observeChunk(id, {
    type: 'usage',
    usage: { inputTokens: 10, outputTokens: 10, totalTokens: 1000000 },
  })
  watch.endRequest(id)
  const alert = state.llm.alerts[0]
  assert.ok(alert.reasons.includes('token_burn'))
  assert.equal(alert.freshTokens, 20)
  assert.equal(alert.totalTokens, 1000000)
  assert.equal(alert.tokenBasis, 'fresh')
})

test('legacy token alerts are revalidated against effective tokens on load', () => {
  const { config, state } = setup(quiet({ tokenCalls: 8, tokenBudget: 1000 }))
  state.llm.alerts = [
    {
      ...llmAlert(3, 3000, 's3'),
      reasons: ['stalled', 'token_burn'],
      attempts: 8,
      inputTokens: 10,
      outputTokens: 10,
      totalTokens: 9000000,
    },
    {
      ...llmAlert(1, 1000, 's1'),
      reasons: ['token_burn'],
      attempts: 8,
      inputTokens: 400,
      outputTokens: 700,
      totalTokens: 5000000,
    },
    {
      ...llmAlert(2, 2000, 's2'),
      reasons: ['token_burn'],
      attempts: 8,
      inputTokens: 10,
      outputTokens: 10,
      totalTokens: 9000000,
    },
  ]
  const watch = new LlmWatch({ config, state, now: () => 5000 })
  assert.deepEqual(state.llm.alerts.map(alert => alert.id), [3, 1])
  assert.deepEqual(state.llm.alerts[0].reasons, ['stalled'])
  assert.deepEqual(state.llm.alerts[1].reasons, ['token_burn'])
  assert.equal(state.llm.alerts[1].freshTokens, 1100)
  assert.equal(state.llm.alerts[0].tokenBasis, 'fresh')
  assert.equal(watch.alertsMigrated, true)
})

test('a stalled open call creates an alert and a sticky auto-pause', () => {
  const { watch, state, clock } = setup(quiet({ stallMs: 1000 }))
  watch.setAutoPause(true)
  request(watch)
  assert.equal(watch.tick(), false)
  clock.now += 1001
  assert.equal(watch.tick(), true)
  assert.equal(state.llm.alerts.length, 1)
  assert.ok(state.llm.alerts[0].reasons.includes('stalled'))
  assert.deepEqual(state.llm.alerts[0].stall, { openCalls: 1, longestMs: 1001, thresholdMs: 1000 })
  assert.equal(state.llm.alerts[0].thresholds.stallMs, 1000)
  assert.equal(watch.isPaused('s1'), true)
  assert.equal(state.llm.pauses.length, 1)
  assert.equal(request(watch), null)
  assert.equal(watch.tick(), false)
})

test('chunks reset the stalled inactivity timer', () => {
  const { watch, state, clock } = setup(quiet({ stallMs: 1000 }))
  const id = request(watch)
  clock.now += 900
  watch.observeChunk(id, { type: 'text', text: 'still generating' })
  clock.now += 900
  assert.equal(watch.tick(), false)
  clock.now += 101
  assert.equal(watch.tick(), true)
  assert.ok(state.llm.alerts[0].reasons.includes('stalled'))
  assert.equal(state.llm.alerts[0].stall.longestMs, 1001)
})

test('a stalled call can alert again after the alert cooldown', () => {
  const { watch, state, clock } = setup(quiet({ stallMs: 1000, cooldownMs: 2000 }))
  request(watch)
  clock.now += 1001
  assert.equal(watch.tick(), true)
  assert.equal(state.llm.alerts.length, 1)
  clock.now += 1000
  assert.equal(watch.tick(), false)
  clock.now += 1001
  assert.equal(watch.tick(), true)
  assert.equal(state.llm.alerts.length, 2)
  assert.ok(state.llm.alerts[0].reasons.includes('stalled'))
})

test('manual resume clears old windows and cooldown and ignores in-flight results', () => {
  const { watch, state, clock } = setup(quiet({ loopCalls: 2 }))
  watch.setAutoPause(true)
  watch.setSessionRunning('s1', true)
  const first = request(watch)
  watch.endRequest(first)
  const second = request(watch)
  assert.equal(state.llm.alerts.length, 1)
  assert.equal(watch.isPaused('s1'), true)
  clock.now += 2
  assert.equal(watch.resumeSession('s1'), true)
  assert.equal(watch.isPaused('s1'), false)
  watch.endRequest(second)
  const third = request(watch)
  watch.endRequest(third)
  assert.equal(state.llm.alerts.length, 1)
  clock.now += 2
  const fourth = request(watch)
  watch.endRequest(fourth)
  assert.equal(state.llm.alerts.length, 2)
  assert.equal(watch.resumeSession('missing'), false)
})

test('switching auto-pause off clears pauses', () => {
  const { watch, state, clock } = setup(quiet({ stallMs: 1000 }))
  watch.setAutoPause(true)
  request(watch)
  clock.now += 1001
  watch.tick()
  assert.equal(watch.isPaused('s1'), true)
  assert.equal(watch.setAutoPause(false), false)
  assert.equal(watch.isPaused('s1'), false)
  assert.deepEqual(state.llm.pauses, [])
  assert.equal(state.llm.preferences.autoPause, false)
})

test('feed baselines, returns newer alerts with labels, and ignores a different feed', () => {
  const { watch, state } = setup(quiet())
  state.llm.feedId = 'feed-a'
  state.llm.nextAlertId = 4
  state.llm.alerts = [
    llmAlert(3, 3000, 's1'),
    llmAlert(2, 2000, 's2'),
    llmAlert(1, 1000, 's1'),
  ]
  const label = id => id.toUpperCase()
  assert.deepEqual(watch.feed({ sessionLabel: label }), {
    feedId: 'feed-a',
    latestAlertId: 3,
    newCount: 0,
    truncated: false,
    alerts: [],
  })
  const backlog = watch.feed({ feedId: 'feed-a', after: 1, sessionLabel: label })
  assert.equal(backlog.newCount, 2)
  assert.equal(backlog.truncated, false)
  assert.deepEqual(backlog.alerts.map(alert => alert.id), [2, 3])
  assert.equal(backlog.alerts[0].sessionLabel, 'S2')
  const reset = watch.feed({ feedId: 'other-feed', after: 1, sessionLabel: label })
  assert.deepEqual(reset.alerts, [])
  assert.equal(reset.latestAlertId, 3)
  assert.equal(reset.newCount, 0)
})

test('feed truncates a large backlog to the newest alerts', () => {
  const { watch, state } = setup(quiet())
  state.llm.feedId = 'feed-b'
  state.llm.nextAlertId = 26
  state.llm.alerts = Array.from({ length: 25 }, (_, index) => {
    const id = 25 - index
    return llmAlert(id, 3000 - index, 's1')
  })
  const result = watch.feed({ feedId: 'feed-b', after: 0 })
  assert.equal(result.newCount, 25)
  assert.equal(result.truncated, true)
  assert.equal(result.alerts.length, 20)
  assert.equal(result.alerts[0].id, 6)
  assert.equal(result.alerts[19].id, 25)
})

test('overview exposes window totals, labeled sessions, thresholds, and pauses', () => {
  const { watch, state, clock } = setup(quiet({ tokenBudget: 12345 }))
  watch.setSessionRunning('s1', true)
  const id = request(watch)
  watch.observeChunk(id, { type: 'usage', usage: { inputTokens: 3, outputTokens: 4 } })
  watch.endRequest(id)
  state.llm.pauses = [{ sessionId: 's1', pausedAt: 1200, alertId: null, reasons: ['stalled'] }]
  const view = watch.overview({
    sessionLabel: sessionId => sessionId === 's1' ? 'Session One' : sessionId,
    available: true,
    enabled: true,
  })
  assert.equal(view.available, true)
  assert.equal(view.enabled, true)
  assert.deepEqual(view.window, { calls: 1, tokens: 7 })
  assert.equal(view.sessions[0].sessionLabel, 'Session One')
  assert.equal(view.sessions[0].running, true)
  assert.equal(view.sessions[0].paused, true)
  assert.equal(view.thresholds.tokenBudget, 12345)
  assert.equal(view.pauses[0].sessionLabel, 'Session One')
  assert.equal(view.preferences.autoPause, false)
  assert.ok(clock.now >= 1000)
})

test('overview totals include all sessions before limiting the visible list', () => {
  const { watch } = setup(quiet())
  for (let index = 0; index < 25; index += 1) {
    const id = request(watch, `s${index}`)
    watch.observeChunk(id, { type: 'usage', usage: { inputTokens: 1, outputTokens: 1 } })
    watch.endRequest(id)
  }
  const view = watch.overview()
  assert.equal(view.sessions.length, 20)
  assert.deepEqual(view.window, { calls: 25, tokens: 50 })
  assert.equal(view.leaderboard.length, 10)
})

test('overview ranks sessions by cumulative tokens and labels the leaderboard', () => {
  const { watch } = setup(quiet())
  const low = request(watch, 'low')
  watch.observeChunk(low, { type: 'usage', usage: { inputTokens: 1, outputTokens: 1 } })
  watch.endRequest(low)
  const high = request(watch, 'high')
  watch.observeChunk(high, { type: 'usage', usage: { inputTokens: 10, outputTokens: 10 } })
  watch.endRequest(high)
  const zero = request(watch, 'zero')
  watch.endRequest(zero)
  const view = watch.overview({ sessionLabel: id => `label-${id}` })
  assert.deepEqual(view.leaderboard.map(entry => entry.sessionId), ['high', 'low'])
  assert.equal(view.leaderboard[0].sessionLabel, 'label-high')
  assert.equal(view.leaderboard[0].totalTokens, 20)
  assert.equal(view.leaderboard[0].attempts, 1)
})

test('only genuine task progress events count as progress', () => {
  for (const type of ['user/message', 'tool/call', 'tool/result', 'goal/updated', 'task/progress']) {
    assert.equal(isLlmProgressEvent({ type }), true, type)
  }
  for (const type of [
    'assistant/message', 'assistant/attempt', 'step/start', 'step/end',
    'request/header', 'request/context', 'llm/retry', 'llm/retry-started',
    'compaction/summary', 'turn/start', 'turn/end', 'system/message', 'developer/message',
  ]) {
    assert.equal(isLlmProgressEvent({ type }), false, type)
  }
})

test('agentRunning reads the runtime status and defaults unknown agents to not running', () => {
  assert.equal(agentRunning({ status: 'running' }), true)
  assert.equal(agentRunning({ status: 'idle' }), false)
  assert.equal(agentRunning({}), false)
  assert.equal(agentRunning(undefined), false)
})

test('a frozen unlabelled request is marked as an inferred agent-loop call', async () => {
  const { watch, state } = setup(quiet({ idleCalls: 1 }))
  const options = Object.freeze({ sessionId: 's1', provider: 'deepseek', model: 'chat' })
  await drain(wrapLlmStream(watch)(options, async function* () {
    yield { type: 'finish', reason: { kind: 'stop' } }
  }))
  assert.equal(state.llm.alerts[0].agentLoopCalls, 1)
})

test('a purpose-labelled request is not counted as an inferred agent-loop call', async () => {
  const { watch, state } = setup(quiet({ idleCalls: 1 }))
  const options = Object.freeze({
    sessionId: 's1',
    provider: 'deepseek',
    model: 'chat',
    purpose: 'compaction',
  })
  await drain(wrapLlmStream(watch)(options, async function* () {
    yield { type: 'finish', reason: { kind: 'stop' } }
  }))
  assert.equal(state.llm.alerts[0].agentLoopCalls, 0)
  assert.deepEqual(state.llm.alerts[0].purposes, ['compaction'])
})

test('the stream wrapper passes original chunks and records usage', async () => {
  const { watch, state } = setup(quiet())
  let calls = 0
  async function* next() {
    calls += 1
    yield { type: 'usage', usage: { inputTokens: 3, outputTokens: 4 } }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
  const chunks = await drain(wrapLlmStream(watch)({ sessionId: 's1', provider: 'p', model: 'm' }, next))
  assert.equal(calls, 1)
  assert.equal(chunks.length, 2)
  assert.equal(chunks[0].type, 'usage')
  assert.equal(chunks[1].type, 'finish')
  assert.equal(state.llm.sessions.s1.completed, 1)
  assert.equal(state.llm.sessions.s1.totalTokens, 7)
})

test('the stream wrapper passes through calls without a session id', async () => {
  const { watch, state } = setup(quiet())
  let calls = 0
  async function* next() {
    calls += 1
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
  const chunks = await drain(wrapLlmStream(watch)({ provider: 'p', model: 'm' }, next))
  assert.equal(calls, 1)
  assert.equal(chunks.length, 1)
  assert.deepEqual(state.llm.sessions, {})
})

test('the stream wrapper blocks a paused session without calling next', async () => {
  const { watch, state } = setup(quiet())
  state.llm.pauses = [{ sessionId: 's1', pausedAt: 1000, alertId: null, reasons: ['idle_burn'] }]
  let calls = 0
  async function* next() {
    calls += 1
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
  await assert.rejects(async () => {
    for await (const chunk of wrapLlmStream(watch)({ sessionId: 's1', provider: 'p', model: 'm' }, next)) {
      assert.fail(`unexpected chunk: ${String(chunk?.type)}`)
    }
  }, error => {
    assert.equal(error?.failure?.code ?? error?.code, 'PAUSED_BY_USAGE_MONITOR')
    return true
  })
  assert.equal(calls, 0)
  assert.deepEqual(state.llm.sessions, {})
})

test('a consumer that stops after the finish chunk records a completed call', async () => {
  const { watch, state } = setup(quiet())
  async function* next() {
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
  const generator = wrapLlmStream(watch)({ sessionId: 's1', provider: 'p', model: 'm' }, next)
  const first = await generator.next()
  assert.equal(first.done, false)
  assert.equal(first.value.type, 'finish')
  await generator.return()
  assert.equal(state.llm.sessions.s1.completed, 1)
  assert.equal(state.llm.sessions.s1.aborted, 0)
  assert.equal(state.llm.sessions.s1.failed, 0)
})

test('the stream wrapper records a thrown AbortError as aborted', async () => {
  const { watch, state } = setup(quiet())
  async function* next() {
    const error = new Error('aborted')
    error.name = 'AbortError'
    throw error
  }
  await assert.rejects(async () => {
    for await (const chunk of wrapLlmStream(watch)({ sessionId: 's1', provider: 'p', model: 'm' }, next)) {
      assert.fail(`unexpected chunk: ${String(chunk?.type)}`)
    }
  }, /aborted/)
  assert.equal(state.llm.sessions.s1.aborted, 1)
  assert.equal(state.llm.sessions.s1.failed, 0)
})
