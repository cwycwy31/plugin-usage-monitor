import { addAlert, recordCall as recordStateCall, pruneState } from './state.js'
import { LoopTracker } from './loops.js'

export function summarizeRecent(recent) {
  const items = Array.isArray(recent) ? recent.slice(-20) : []
  const calls = items.length
  const errors = items.filter(item => !item.ok).length
  const totalMs = items.reduce((sum, item) => sum + (Number.isFinite(item.ms) ? item.ms : 0), 0)
  return {
    calls,
    errors,
    errorRate: calls > 0 ? errors / calls : 0,
    avgMs: calls > 0 ? totalMs / calls : 0,
  }
}

export function brakeDenialMessage(brake) {
  const reason = brake.reason === 'identical_repeats'
    ? 'identical repeated calls with the same arguments and result'
    : 'consecutive errors'
  const remainingMs = Math.max(0, (brake.until ?? 0) - (brake.triggeredAt ?? 0))
  const minutes = remainingMs / 60000
  const duration = minutes >= 1
    ? `${Number.isInteger(minutes) ? minutes : minutes.toFixed(1)} min`
    : `${Math.max(1, Math.round(remainingMs / 1000))} s`
  return `Tool "${brake.tool}" was paused for this session by Plugin Usage Monitor after ${reason}. It will resume in about ${duration}, or the user can resume it sooner in Plugins → Usage (使用情况).`
}

export class Monitor {
  constructor({ config, state, now = () => Date.now(), alertCooldownMs = 600000 }) {
    this.config = config
    this.state = state
    this.now = now
    this.alertCooldownMs = alertCooldownMs
    this.tracker = new LoopTracker()
    this.alertTimes = new Map()
  }

  alert(kind, tool, sessionId, extra, now) {
    const key = `${kind}:${sessionId ?? ''}:${tool}`
    const previous = this.alertTimes.get(key)
    if (previous !== undefined && now - previous < this.alertCooldownMs) return undefined
    this.alertTimes.set(key, now)
    return addAlert(this.state, {
      kind,
      tool,
      ...(sessionId ? { sessionId } : {}),
      ...extra,
      at: now,
    })
  }

  recordCall({ sessionId, tool, args, result, durationMs, error, deniedByMonitor = false }) {
    if (deniedByMonitor) return { alerts: [] }
    const now = this.now()
    const toolName = typeof tool === 'string' && tool.length > 0 ? tool : '(unknown)'
    const session = typeof sessionId === 'string' && sessionId.length > 0 ? sessionId : undefined
    const stats = recordStateCall(this.state, { tool: toolName, at: now, durationMs, error: Boolean(error) })
    const alerts = []

    if (session !== undefined) {
      const loop = this.tracker.observe({
        sessionId: session,
        tool: toolName,
        args,
        result,
        error: Boolean(error),
        errorLimit: this.config.autoBrake.consecutiveErrors,
        repeatLimit: this.config.autoBrake.identicalRepeats,
      })
      if (loop.trigger !== null) {
        const alert = this.alert('loop', toolName, session, { reason: loop.trigger }, now)
        if (alert !== undefined) alerts.push(alert)
        if (this.config.autoBrake.enabled) {
          this.tracker.clear(session, toolName)
          const brake = {
            sessionId: session,
            tool: toolName,
            reason: loop.trigger,
            triggeredAt: now,
            until: now + this.config.autoBrake.cooldownMs,
          }
          this.state.brakes = this.state.brakes.filter(item => !(item.sessionId === session && item.tool === toolName))
          this.state.brakes.push(brake)
          return { brake, alerts }
        }
      }
    }

    const health = summarizeRecent(stats.recent)
    if (
      health.calls >= this.config.alerts.minCalls
      && health.errorRate * 100 > this.config.alerts.errorRatePercent
    ) {
      const alert = this.alert('error_rate', toolName, undefined, {}, now)
      if (alert !== undefined) alerts.push(alert)
    }
    if (Number.isFinite(durationMs) && durationMs > this.config.alerts.slowMs) {
      const alert = this.alert('slow', toolName, undefined, { durationMs }, now)
      if (alert !== undefined) alerts.push(alert)
    }
    return { alerts }
  }

  isBraking(sessionId, tool) {
    if (!this.config.autoBrake.enabled) return undefined
    const index = this.state.brakes.findIndex(item => item.sessionId === sessionId && item.tool === tool)
    if (index === -1) return undefined
    const brake = this.state.brakes[index]
    if (brake.until <= this.now()) {
      this.state.brakes.splice(index, 1)
      return undefined
    }
    return { ...brake }
  }

  listBrakes() {
    const now = this.now()
    this.state.brakes = this.state.brakes.filter(item => item.until > now)
    if (!this.config.autoBrake.enabled) return []
    return this.state.brakes.map(item => ({ ...item }))
  }

  resume(sessionId, tool) {
    const before = this.state.brakes.length
    this.state.brakes = this.state.brakes.filter(item => !(item.sessionId === sessionId && item.tool === tool))
    this.tracker.clear(sessionId, tool)
    return this.state.brakes.length !== before
  }

  forgetSession(sessionId) {
    this.tracker.forgetSession(sessionId)
  }

  recentHealth(stats) {
    return summarizeRecent(stats?.recent)
  }

  prune() {
    const now = this.now()
    pruneState(this.state, { retentionDays: this.config.retentionDays }, now)
    this.state.brakes = this.state.brakes.filter(item => item.until > now)
  }
}
