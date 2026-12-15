import { randomUUID } from 'node:crypto'
import { createLlmState, emptyLlmSession, MAX_ALERTS } from './state.js'

const FEED_LIMIT = 20
const REASON_ORDER = ['no_progress', 'idle_burn', 'token_burn', 'stalled']

function nonNegative(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0
}

function usageNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.trunc(value) : 0
}

function stringValue(value) {
  return typeof value === 'string' && value.length > 0 ? value : null
}

export class LlmWatch {
  constructor({ config, state, now = () => Date.now(), newRequestId = () => randomUUID() }) {
    this.config = config?.llmWatch ?? config ?? {}
    this.state = state
    this.now = now
    this.newRequestId = newRequestId
    if (this.state.llm === undefined) this.state.llm = createLlmState()
    this.sessions = new Map()
    this.openRequests = new Map()
  }

  ensureRuntime(sessionId) {
    let runtime = this.sessions.get(sessionId)
    if (runtime === undefined) {
      runtime = { attempts: [], open: new Map(), running: false, lastProgressAt: null }
      this.sessions.set(sessionId, runtime)
    }
    return runtime
  }

  ensureAggregate(sessionId) {
    if (this.state.llm.sessions[sessionId] === undefined) {
      this.state.llm.sessions[sessionId] = emptyLlmSession()
    }
    return this.state.llm.sessions[sessionId]
  }

  isPaused(sessionId) {
    return this.state.llm.pauses.some(pause => pause.sessionId === sessionId)
  }

  setSessionRunning(sessionId, running) {
    if (typeof sessionId !== 'string' || sessionId.length === 0) return
    this.ensureRuntime(sessionId).running = Boolean(running)
  }

  recordProgress(sessionId, at = this.now()) {
    if (typeof sessionId !== 'string' || sessionId.length === 0) return
    this.ensureRuntime(sessionId).lastProgressAt = nonNegative(at)
  }

  forgetSession(sessionId) {
    if (typeof sessionId !== 'string') return
    const runtime = this.sessions.get(sessionId)
    if (runtime !== undefined) {
      for (const requestId of runtime.open.keys()) this.openRequests.delete(requestId)
    }
    this.sessions.delete(sessionId)
  }

  startRequest({ sessionId, provider, model, purpose } = {}) {
    if (typeof sessionId !== 'string' || sessionId.length === 0) return null
    if (this.isPaused(sessionId)) return null
    const now = this.now()
    const runtime = this.ensureRuntime(sessionId)
    const aggregate = this.ensureAggregate(sessionId)
    const requestId = this.newRequestId()
    const providerName = stringValue(provider)
    const modelName = stringValue(model)
    const providerModel = providerName !== null && modelName !== null
      ? `${providerName}/${modelName}`
      : (modelName ?? providerName)
    const attempt = {
      id: requestId,
      sessionId,
      startedAt: now,
      endedAt: null,
      error: false,
      aborted: false,
      finishKind: null,
      usageKnown: false,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      providerModel,
      purpose: stringValue(purpose),
      idle: !runtime.running,
      stallAlerted: false,
    }
    runtime.attempts.push(attempt)
    runtime.open.set(requestId, attempt)
    this.openRequests.set(requestId, { sessionId, attempt })
    aggregate.attempts += 1
    aggregate.lastCallAt = now
    aggregate.lastUsedAt = now
    this.evaluate(sessionId, now)
    return requestId
  }

  observeChunk(requestId, chunk) {
    const entry = this.openRequests.get(requestId)
    if (entry === undefined) return
    if (chunk?.type === 'finish') {
      if (typeof chunk.reason?.kind === 'string') entry.attempt.finishKind = chunk.reason.kind
      return
    }
    if (chunk?.type !== 'usage' || chunk.usage === null || typeof chunk.usage !== 'object') return
    const attempt = entry.attempt
    const aggregate = this.ensureAggregate(entry.sessionId)
    const nextInput = Math.max(attempt.inputTokens, usageNumber(chunk.usage.inputTokens))
    const nextOutput = Math.max(attempt.outputTokens, usageNumber(chunk.usage.outputTokens))
    const reportedTotal = chunk.usage.totalTokens === undefined ? null : usageNumber(chunk.usage.totalTokens)
    const nextTotal = Math.max(attempt.totalTokens, reportedTotal ?? (nextInput + nextOutput))
    aggregate.inputTokens += nextInput - attempt.inputTokens
    aggregate.outputTokens += nextOutput - attempt.outputTokens
    aggregate.totalTokens += nextTotal - attempt.totalTokens
    attempt.inputTokens = nextInput
    attempt.outputTokens = nextOutput
    attempt.totalTokens = nextTotal
    if (!attempt.usageKnown) {
      attempt.usageKnown = true
      aggregate.usageKnownCalls += 1
    }
  }

  endRequest(requestId, { error = null, aborted = false } = {}) {
    const entry = this.openRequests.get(requestId)
    if (entry === undefined) return
    this.openRequests.delete(requestId)
    const runtime = this.sessions.get(entry.sessionId)
    runtime?.open.delete(requestId)
    const attempt = entry.attempt
    const now = this.now()
    attempt.endedAt = now
    attempt.error = Boolean(error) || attempt.finishKind === 'error'
    attempt.aborted = !attempt.error && (Boolean(aborted) || attempt.finishKind === 'aborted')
    const aggregate = this.ensureAggregate(entry.sessionId)
    if (attempt.error) aggregate.failed += 1
    else if (attempt.aborted) aggregate.aborted += 1
    else aggregate.completed += 1
    aggregate.lastUsedAt = now
    this.evaluate(entry.sessionId, now)
  }

  tick() {
    const now = this.now()
    let created = false
    for (const sessionId of [...this.sessions.keys()]) {
      if (this.evaluate(sessionId, now)) created = true
    }
    return created
  }

  activeSessionWindow(sessionId, now) {
    const runtime = this.sessions.get(sessionId)
    const windowStart = now - this.config.windowMs
    let calls = 0
    let tokens = 0
    if (runtime !== undefined) {
      runtime.attempts = runtime.attempts.filter(attempt =>
        attempt.endedAt === null || attempt.startedAt >= windowStart,
      )
      for (const attempt of runtime.attempts) {
        if (attempt.startedAt < windowStart || attempt.startedAt > now) continue
        calls += 1
        tokens += attempt.totalTokens
      }
    }
    return { calls, tokens }
  }

  evaluate(sessionId, now) {
    if (this.isPaused(sessionId)) return false
    const runtime = this.sessions.get(sessionId)
    if (runtime === undefined) return false
    const config = this.config
    const windowStart = now - config.windowMs
    runtime.attempts = runtime.attempts.filter(attempt =>
      attempt.endedAt === null || attempt.startedAt >= windowStart,
    )
    const attempts = runtime.attempts.filter(attempt =>
      attempt.startedAt >= windowStart && attempt.startedAt <= now,
    )
    const stalledAttempts = [...runtime.open.values()].filter(attempt =>
      now - attempt.startedAt >= config.stallMs && !attempt.stallAlerted,
    )
    const aggregate = this.state.llm.sessions[sessionId]
    const clearedAt = aggregate?.cooldownClearedAt ?? 0
    const latestAlert = this.state.llm.alerts.find(alert => alert.sessionId === sessionId)
    if (latestAlert !== undefined && latestAlert.createdAt >= clearedAt
      && now - latestAlert.createdAt < config.cooldownMs) {
      return false
    }

    const firstStartedAt = attempts.length > 0 ? Math.min(...attempts.map(attempt => attempt.startedAt)) : null
    const hasProgress = firstStartedAt !== null && runtime.lastProgressAt !== null
      && runtime.lastProgressAt >= firstStartedAt
    const reasons = []
    if (attempts.length >= config.loopCalls && !hasProgress) reasons.push('no_progress')
    if (attempts.filter(attempt => attempt.idle).length >= config.idleCalls) reasons.push('idle_burn')
    const tokens = attempts.reduce((sum, attempt) => sum + attempt.totalTokens, 0)
    if (attempts.length >= config.tokenCalls && tokens >= config.tokenBudget) reasons.push('token_burn')
    if (stalledAttempts.length > 0) reasons.push('stalled')
    if (reasons.length === 0) return false
    reasons.sort((a, b) => REASON_ORDER.indexOf(a) - REASON_ORDER.indexOf(b))

    const id = Math.max(1, this.state.llm.nextAlertId)
    this.state.llm.nextAlertId = id + 1
    const inputTokens = attempts.reduce((sum, attempt) => sum + attempt.inputTokens, 0)
    const outputTokens = attempts.reduce((sum, attempt) => sum + attempt.outputTokens, 0)
    const usageKnownCalls = attempts.filter(attempt => attempt.usageKnown).length
    const providerModels = [...new Set(attempts.map(attempt => attempt.providerModel).filter(Boolean))]
    const purposes = [...new Set(attempts.map(attempt => attempt.purpose).filter(Boolean))]
    const alert = {
      id,
      createdAt: now,
      sessionId,
      reasons,
      attempts: attempts.length,
      completed: attempts.filter(attempt => attempt.endedAt !== null && !attempt.error && !attempt.aborted).length,
      failed: attempts.filter(attempt => attempt.error).length,
      aborted: attempts.filter(attempt => attempt.aborted).length,
      inputTokens,
      outputTokens,
      totalTokens: tokens,
      usageKnownCalls,
      partialUsage: usageKnownCalls < attempts.length,
      providerModels,
      purposes,
      windowMs: config.windowMs,
    }
    this.state.llm.alerts.unshift(alert)
    if (this.state.llm.alerts.length > MAX_ALERTS) this.state.llm.alerts.splice(MAX_ALERTS)
    for (const attempt of stalledAttempts) attempt.stallAlerted = true
    if (this.state.llm.preferences.autoPause) {
      this.state.llm.pauses.push({
        sessionId,
        pausedAt: now,
        alertId: id,
        reasons: [...reasons],
      })
    }
    return true
  }

  resumeSession(sessionId) {
    const before = this.state.llm.pauses.length
    this.state.llm.pauses = this.state.llm.pauses.filter(pause => pause.sessionId !== sessionId)
    if (this.state.llm.pauses.length === before) return false
    const runtime = this.sessions.get(sessionId)
    if (runtime !== undefined) {
      for (const requestId of runtime.open.keys()) this.openRequests.delete(requestId)
      runtime.open.clear()
      runtime.attempts = []
      runtime.lastProgressAt = null
    }
    const aggregate = this.ensureAggregate(sessionId)
    aggregate.cooldownClearedAt = this.now() + 1
    return true
  }

  setAutoPause(enabled) {
    const value = Boolean(enabled)
    this.state.llm.preferences.autoPause = value
    if (!value) this.state.llm.pauses = []
    return value
  }

  feed({ after, feedId, sessionLabel = value => value } = {}) {
    const latestAlertId = Math.max(0, this.state.llm.nextAlertId - 1)
    if (!Number.isInteger(after) || after < 0 || feedId !== this.state.llm.feedId) {
      return { feedId: this.state.llm.feedId, latestAlertId, newCount: 0, truncated: false, alerts: [] }
    }
    const matches = this.state.llm.alerts
      .filter(alert => alert.id > after)
      .sort((a, b) => a.id - b.id)
    const truncated = matches.length > FEED_LIMIT
    const delivered = truncated ? matches.slice(-FEED_LIMIT) : matches
    return {
      feedId: this.state.llm.feedId,
      latestAlertId,
      newCount: matches.length,
      truncated,
      alerts: delivered.map(alert => ({ ...alert, sessionLabel: sessionLabel(alert.sessionId) })),
    }
  }

  overview({ sessionLabel = value => value, available = true, enabled = true } = {}) {
    const now = this.now()
    const sessionViews = Object.entries(this.state.llm.sessions)
      .map(([sessionId, stats]) => {
        const runtime = this.sessions.get(sessionId)
        const window = this.activeSessionWindow(sessionId, now)
        return {
          sessionId,
          sessionLabel: sessionLabel(sessionId),
          attempts: stats.attempts,
          completed: stats.completed,
          failed: stats.failed,
          aborted: stats.aborted,
          inputTokens: stats.inputTokens,
          outputTokens: stats.outputTokens,
          totalTokens: stats.totalTokens,
          usageKnownCalls: stats.usageKnownCalls,
          partialUsage: stats.usageKnownCalls < stats.attempts,
          lastCallAt: stats.lastCallAt,
          lastUsedAt: stats.lastUsedAt,
          running: runtime?.running ?? false,
          paused: this.isPaused(sessionId),
          windowCalls: window.calls,
          windowTokens: window.tokens,
        }
      })
      .sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0))
      .slice(0, 20)
    const window = sessionViews.reduce(
      (total, session) => ({
        calls: total.calls + session.windowCalls,
        tokens: total.tokens + session.windowTokens,
      }),
      { calls: 0, tokens: 0 },
    )
    return {
      available: Boolean(available),
      enabled: Boolean(enabled),
      windowMs: this.config.windowMs,
      thresholds: {
        loopCalls: this.config.loopCalls,
        idleCalls: this.config.idleCalls,
        tokenCalls: this.config.tokenCalls,
        tokenBudget: this.config.tokenBudget,
        stallMs: this.config.stallMs,
        cooldownMs: this.config.cooldownMs,
      },
      window,
      sessions: sessionViews,
      alerts: this.state.llm.alerts.slice(0, 50).map(alert => ({ ...alert, sessionLabel: sessionLabel(alert.sessionId) })),
      pauses: this.state.llm.pauses.map(pause => ({ ...pause, sessionLabel: sessionLabel(pause.sessionId) })),
      preferences: { ...this.state.llm.preferences },
    }
  }
}

export function wrapLlmStream(watch) {
  return async function* (options, next) {
    const sessionId = typeof options?.sessionId === 'string' && options.sessionId.length > 0
      ? options.sessionId
      : null
    if (sessionId === null) {
      yield* next()
      return
    }
    if (watch.isPaused(sessionId)) {
      yield {
        type: 'finish',
        reason: {
          kind: 'error',
          failure: {
            message: 'Model calls for this session are paused by plugin-usage-monitor.',
            code: 'PAUSED_BY_USAGE_MONITOR',
          },
        },
      }
      return
    }
    const requestId = watch.startRequest({
      sessionId,
      provider: options.provider,
      model: options.model,
      purpose: options.purpose,
    })
    if (requestId === null) {
      yield* next()
      return
    }
    let sawFinish = false
    let ended = false
    try {
      for await (const chunk of next()) {
        if (chunk?.type === 'finish') sawFinish = true
        watch.observeChunk(requestId, chunk)
        yield chunk
      }
      ended = true
      watch.endRequest(requestId, sawFinish ? {} : { aborted: true })
    } catch (error) {
      ended = true
      watch.endRequest(requestId, { error })
      throw error
    } finally {
      if (!ended) watch.endRequest(requestId, { aborted: true })
    }
  }
}
