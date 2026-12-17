import { randomUUID } from 'node:crypto'
import { createLlmState, emptyLlmSession, MAX_ALERTS } from './state.js'

const FEED_LIMIT = 20
const LEADERBOARD_LIMIT = 10
const REASON_ORDER = ['no_progress', 'idle_burn', 'token_burn', 'stalled']
const PROGRESS_EVENT_TYPES = new Set(['user/message', 'tool/call', 'tool/result'])

export const PAUSED_FAILURE_CODE = 'PAUSED_BY_USAGE_MONITOR'

let llmErrorClassPromise = null

function loadLlmErrorClass() {
  if (llmErrorClassPromise === null) {
    llmErrorClassPromise = import('@deepseek-ai/dsh-llm')
      .then(module => typeof module.LlmError === 'function' ? module.LlmError : null)
      .catch(() => null)
  }
  return llmErrorClassPromise
}

async function pausedError() {
  const message = 'Model calls for this session are paused by plugin-usage-monitor. Open Plugins → Usage → Model calls and press Resume to continue.'
  try {
    const ErrorClass = await loadLlmErrorClass()
    if (typeof ErrorClass?.fromFailure === 'function') {
      return ErrorClass.fromFailure({ code: PAUSED_FAILURE_CODE, message })
    }
  } catch {
    // Fall through to a plain coded Error when the host class is unavailable.
  }
  const error = new Error(message)
  error.name = 'LlmError'
  error.code = PAUSED_FAILURE_CODE
  error.failure = { code: PAUSED_FAILURE_CODE, message }
  return error
}

export function isLlmProgressEvent(event) {
  const type = typeof event === 'string' ? event : event?.type
  if (typeof type !== 'string') return false
  if (PROGRESS_EVENT_TYPES.has(type)) return true
  return type.startsWith('goal/') || type.startsWith('task/')
}

export function agentRunning(agent) {
  return agent?.status === 'running'
}

export function requestAgentLoopHint(options) {
  if (typeof options?.purpose === 'string' && options.purpose.length > 0) return false
  return options !== null && typeof options === 'object' && Object.isFrozen(options) === true
}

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
    this.alertsMigrated = this.reconcileLegacyAlerts()
  }

  reconcileLegacyAlerts() {
    let changed = false
    const kept = []
    for (const alert of this.state.llm.alerts) {
      if (alert.tokenBasis === 'fresh') {
        kept.push(alert)
        continue
      }
      const fresh = Math.max(0, Number(alert.freshTokens ?? ((alert.inputTokens ?? 0) + (alert.outputTokens ?? 0)))) || 0
      alert.freshTokens = fresh
      alert.tokenBasis = 'fresh'
      changed = true
      if (Array.isArray(alert.reasons) && alert.reasons.includes('token_burn')) {
        if (fresh < this.config.tokenBudget || (alert.attempts ?? 0) < this.config.tokenCalls) {
          alert.reasons = alert.reasons.filter(reason => reason !== 'token_burn')
        }
      }
      if (!Array.isArray(alert.reasons) || alert.reasons.length > 0) kept.push(alert)
    }
    if (changed) this.state.llm.alerts = kept
    return changed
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

  startRequest({ sessionId, provider, model, purpose, agentLoop = false } = {}) {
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
      lastChunkAt: now,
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
      agentLoop: Boolean(agentLoop),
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
    entry.attempt.lastChunkAt = this.now()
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
    const countableAttempts = attempts.filter(attempt => !attempt.error && !attempt.aborted)
    const stalledAttempts = [...runtime.open.values()].filter(attempt =>
      now - (attempt.lastChunkAt ?? attempt.startedAt) >= config.stallMs,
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
    if (countableAttempts.length >= config.loopCalls && !hasProgress) reasons.push('no_progress')
    if (attempts.filter(attempt => attempt.idle).length >= config.idleCalls) reasons.push('idle_burn')
    const tokens = attempts.reduce((sum, attempt) => sum + attempt.totalTokens, 0)
    const freshTokens = attempts.reduce((sum, attempt) => sum + attempt.inputTokens + attempt.outputTokens, 0)
    if (attempts.length >= config.tokenCalls && freshTokens >= config.tokenBudget) reasons.push('token_burn')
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
    const longestStallMs = stalledAttempts.length > 0
      ? Math.max(...stalledAttempts.map(attempt => now - (attempt.lastChunkAt ?? attempt.startedAt)))
      : 0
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
      freshTokens,
      tokenBasis: 'fresh',
      usageKnownCalls,
      partialUsage: usageKnownCalls < attempts.length,
      providerModels,
      purposes,
      agentLoopCalls: attempts.filter(attempt => attempt.agentLoop).length,
      windowMs: config.windowMs,
      thresholds: {
        windowMs: config.windowMs,
        loopCalls: config.loopCalls,
        idleCalls: config.idleCalls,
        tokenCalls: config.tokenCalls,
        tokenBudget: config.tokenBudget,
        stallMs: config.stallMs,
        cooldownMs: config.cooldownMs,
      },
      stall: stalledAttempts.length > 0
        ? { openCalls: stalledAttempts.length, longestMs: longestStallMs, thresholdMs: config.stallMs }
        : null,
    }
    this.state.llm.alerts.unshift(alert)
    if (this.state.llm.alerts.length > MAX_ALERTS) this.state.llm.alerts.splice(MAX_ALERTS)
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
    const window = sessionViews.reduce(
      (total, session) => ({
        calls: total.calls + session.windowCalls,
        tokens: total.tokens + session.windowTokens,
      }),
      { calls: 0, tokens: 0 },
    )
    const leaderboard = [...sessionViews]
      .filter(session => session.totalTokens > 0)
      .sort((a, b) =>
        b.totalTokens - a.totalTokens
        || b.attempts - a.attempts
        || a.sessionId.localeCompare(b.sessionId))
      .slice(0, LEADERBOARD_LIMIT)
      .map(session => ({
        sessionId: session.sessionId,
        sessionLabel: session.sessionLabel,
        totalTokens: session.totalTokens,
        attempts: session.attempts,
        inputTokens: session.inputTokens,
        outputTokens: session.outputTokens,
        lastUsedAt: session.lastUsedAt,
        running: session.running,
        paused: session.paused,
      }))
    sessionViews.splice(20)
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
      leaderboard,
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
      throw await pausedError()
    }
    const requestId = watch.startRequest({
      sessionId,
      provider: options.provider,
      model: options.model,
      purpose: options.purpose,
      agentLoop: requestAgentLoopHint(options),
    })
    if (requestId === null) {
      throw await pausedError()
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
      const aborted = error?.name === 'AbortError' || options?.signal?.aborted === true
      watch.endRequest(requestId, aborted ? { aborted: true } : { error })
      throw error
    } finally {
      if (!ended) watch.endRequest(requestId, sawFinish ? {} : { aborted: true })
    }
  }
}
