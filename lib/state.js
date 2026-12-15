import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'

export const STATE_VERSION = 1
export const MAX_ALERTS = 200
export const RECENT_LIMIT = 20

let alertSequence = 0

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function nonNegative(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback
}

function safeProfile(value) {
  const text = String(value || 'default').replace(/[^A-Za-z0-9._-]/g, '_')
  return text.length > 0 ? text : 'default'
}

export function resolveStatePath(env = process.env) {
  const home = typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim().length > 0
    ? env.DSH_HOME
    : join(homedir(), '.dsh')
  let profile = typeof env.DSH_PROFILE === 'string' ? env.DSH_PROFILE.trim() : ''
  if (profile.length === 0 && typeof env.DSH_PROFILE_DIR === 'string' && env.DSH_PROFILE_DIR.trim().length > 0) {
    profile = basename(env.DSH_PROFILE_DIR.trim())
  }
  return join(home, 'plugin-usage-monitor', `${safeProfile(profile)}.json`)
}

export function localDay(now) {
  const date = new Date(now)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function emptyToolStats() {
  return {
    calls: 0,
    errors: 0,
    totalMs: 0,
    maxMs: 0,
    lastUsedAt: null,
    lastErrorAt: null,
    days: {},
    recent: [],
  }
}

export function emptyLlmSession() {
  return {
    attempts: 0,
    completed: 0,
    failed: 0,
    aborted: 0,
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    usageKnownCalls: 0,
    lastCallAt: null,
    lastUsedAt: null,
    cooldownClearedAt: 0,
  }
}

export function createLlmState(feedId = randomUUID()) {
  return {
    feedId,
    nextAlertId: 1,
    sessions: {},
    alerts: [],
    pauses: [],
    preferences: { autoPause: false },
  }
}

export function createState(now = Date.now()) {
  return {
    version: STATE_VERSION,
    startedAt: nonNegative(now, Date.now()),
    tools: {},
    alerts: [],
    brakes: [],
    ignoredSuspiciousPlugins: [],
    llm: createLlmState(),
  }
}

function normalizeStats(raw) {
  const source = isObject(raw) ? raw : {}
  const stats = emptyToolStats()
  stats.calls = Math.trunc(nonNegative(source.calls))
  stats.errors = Math.trunc(nonNegative(source.errors))
  stats.totalMs = nonNegative(source.totalMs)
  stats.maxMs = nonNegative(source.maxMs)
  stats.lastUsedAt = typeof source.lastUsedAt === 'number' && Number.isFinite(source.lastUsedAt) ? source.lastUsedAt : null
  stats.lastErrorAt = typeof source.lastErrorAt === 'number' && Number.isFinite(source.lastErrorAt) ? source.lastErrorAt : null
  if (isObject(source.days)) {
    for (const [day, rawBucket] of Object.entries(source.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isObject(rawBucket)) continue
      stats.days[day] = {
        calls: Math.trunc(nonNegative(rawBucket.calls)),
        errors: Math.trunc(nonNegative(rawBucket.errors)),
        totalMs: nonNegative(rawBucket.totalMs),
      }
    }
  }
  if (Array.isArray(source.recent)) {
    for (const item of source.recent) {
      if (!isObject(item)) continue
      stats.recent.push({
        at: nonNegative(item.at),
        ok: Boolean(item.ok),
        ms: nonNegative(item.ms),
      })
    }
    if (stats.recent.length > RECENT_LIMIT) stats.recent.splice(0, stats.recent.length - RECENT_LIMIT)
  }
  return stats
}

function normalizeAlert(raw) {
  if (!isObject(raw) || typeof raw.kind !== 'string') return undefined
  const at = nonNegative(raw.at)
  return {
    ...raw,
    at,
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : `${at}-${++alertSequence}`,
  }
}

function normalizeBrakes(raw) {
  if (!Array.isArray(raw)) return []
  const brakes = []
  for (const item of raw) {
    if (!isObject(item)) continue
    if (typeof item.sessionId !== 'string' || typeof item.tool !== 'string' || typeof item.reason !== 'string') continue
    const triggeredAt = nonNegative(item.triggeredAt)
    const until = nonNegative(item.until)
    if (!item.sessionId || !item.tool || until <= triggeredAt) continue
    brakes.push({ sessionId: item.sessionId, tool: item.tool, reason: item.reason, triggeredAt, until })
  }
  return brakes
}

function timestampOrNull(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

function normalizeLlmSession(raw) {
  const source = isObject(raw) ? raw : {}
  const session = emptyLlmSession()
  session.attempts = Math.trunc(nonNegative(source.attempts))
  session.completed = Math.trunc(nonNegative(source.completed))
  session.failed = Math.trunc(nonNegative(source.failed))
  session.aborted = Math.trunc(nonNegative(source.aborted))
  session.inputTokens = Math.trunc(nonNegative(source.inputTokens))
  session.outputTokens = Math.trunc(nonNegative(source.outputTokens))
  session.totalTokens = Math.trunc(nonNegative(source.totalTokens))
  session.usageKnownCalls = Math.trunc(nonNegative(source.usageKnownCalls))
  session.lastCallAt = timestampOrNull(source.lastCallAt)
  session.lastUsedAt = timestampOrNull(source.lastUsedAt)
  session.cooldownClearedAt = nonNegative(source.cooldownClearedAt)
  return session
}

function stringList(value) {
  return Array.isArray(value) ? value.filter(item => typeof item === 'string') : []
}

function normalizeLlmAlert(raw) {
  if (!isObject(raw) || typeof raw.sessionId !== 'string' || raw.sessionId.length === 0) return undefined
  const createdAt = nonNegative(raw.createdAt ?? raw.at)
  const id = typeof raw.id === 'number' && Number.isFinite(raw.id) && raw.id > 0 ? Math.trunc(raw.id) : null
  if (id === null) return undefined
  const reasons = stringList(raw.reasons)
  if (reasons.length === 0) return undefined
  const thresholds = isObject(raw.thresholds)
    ? {
      windowMs: Math.trunc(nonNegative(raw.thresholds.windowMs)),
      loopCalls: Math.trunc(nonNegative(raw.thresholds.loopCalls)),
      idleCalls: Math.trunc(nonNegative(raw.thresholds.idleCalls)),
      tokenCalls: Math.trunc(nonNegative(raw.thresholds.tokenCalls)),
      tokenBudget: Math.trunc(nonNegative(raw.thresholds.tokenBudget)),
      stallMs: Math.trunc(nonNegative(raw.thresholds.stallMs)),
      cooldownMs: Math.trunc(nonNegative(raw.thresholds.cooldownMs)),
    }
    : null
  const stall = isObject(raw.stall)
    ? {
      openCalls: Math.trunc(nonNegative(raw.stall.openCalls)),
      longestMs: Math.trunc(nonNegative(raw.stall.longestMs)),
      thresholdMs: Math.trunc(nonNegative(raw.stall.thresholdMs)),
    }
    : null
  const inputTokens = Math.trunc(nonNegative(raw.inputTokens))
  const outputTokens = Math.trunc(nonNegative(raw.outputTokens))
  const freshTokens = Math.trunc(nonNegative(raw.freshTokens ?? (inputTokens + outputTokens)))
  const tokenBasis = typeof raw.tokenBasis === 'string' ? raw.tokenBasis : null
  return {
    id,
    createdAt,
    sessionId: raw.sessionId,
    reasons,
    attempts: Math.trunc(nonNegative(raw.attempts)),
    completed: Math.trunc(nonNegative(raw.completed)),
    failed: Math.trunc(nonNegative(raw.failed)),
    aborted: Math.trunc(nonNegative(raw.aborted)),
    inputTokens,
    outputTokens,
    totalTokens: Math.trunc(nonNegative(raw.totalTokens)),
    freshTokens,
    tokenBasis,
    usageKnownCalls: Math.trunc(nonNegative(raw.usageKnownCalls)),
    partialUsage: Boolean(raw.partialUsage),
    providerModels: stringList(raw.providerModels),
    purposes: stringList(raw.purposes),
    agentLoopCalls: Math.trunc(nonNegative(raw.agentLoopCalls)),
    windowMs: Math.trunc(nonNegative(raw.windowMs)),
    thresholds,
    stall,
  }
}

function normalizeLlmPauses(raw) {
  if (!Array.isArray(raw)) return []
  const pauses = []
  for (const item of raw) {
    if (!isObject(item) || typeof item.sessionId !== 'string' || item.sessionId.length === 0) continue
    pauses.push({
      sessionId: item.sessionId,
      pausedAt: nonNegative(item.pausedAt),
      alertId: typeof item.alertId === 'number' && Number.isFinite(item.alertId) ? Math.trunc(item.alertId) : null,
      reasons: stringList(item.reasons),
    })
  }
  return pauses
}

function normalizeLlmState(raw) {
  const source = isObject(raw) ? raw : {}
  const state = createLlmState(
    typeof source.feedId === 'string' && source.feedId.length > 0 ? source.feedId : randomUUID(),
  )
  let highestAlertId = 0
  if (isObject(source.sessions)) {
    for (const [sessionId, info] of Object.entries(source.sessions)) {
      if (typeof sessionId === 'string' && sessionId.length > 0 && isObject(info)) {
        state.sessions[sessionId] = normalizeLlmSession(info)
      }
    }
  }
  if (Array.isArray(source.alerts)) {
    for (const rawAlert of source.alerts) {
      const alert = normalizeLlmAlert(rawAlert)
      if (alert === undefined) continue
      state.alerts.push(alert)
      highestAlertId = Math.max(highestAlertId, alert.id)
      if (state.alerts.length >= MAX_ALERTS) break
    }
  }
  state.pauses = normalizeLlmPauses(source.pauses)
  if (isObject(source.preferences)) state.preferences.autoPause = Boolean(source.preferences.autoPause)
  const proposedNext = typeof source.nextAlertId === 'number' && Number.isFinite(source.nextAlertId)
    ? Math.trunc(source.nextAlertId)
    : 1
  state.nextAlertId = Math.max(1, proposedNext, highestAlertId + 1)
  return state
}

function stateShapeProblems(raw) {
  if (!isObject(raw)) return ['root is not an object']
  const problems = []
  if (raw.version !== STATE_VERSION) problems.push('version is missing or unsupported')
  if (typeof raw.startedAt !== 'number' || !Number.isFinite(raw.startedAt) || raw.startedAt < 0) {
    problems.push('startedAt is invalid')
  }
  if (!isObject(raw.tools)) {
    problems.push('tools is invalid')
  } else {
    for (const [tool, stats] of Object.entries(raw.tools)) {
      if (!isObject(stats)) {
        problems.push(`tools.${tool} is invalid`)
        continue
      }
      if (!['calls', 'errors', 'totalMs', 'maxMs'].every(key =>
        typeof stats[key] === 'number' && Number.isFinite(stats[key]) && stats[key] >= 0)) {
        problems.push(`tools.${tool} has invalid counters`)
      }
      if (!isObject(stats.days)) problems.push(`tools.${tool}.days is invalid`)
      if (!Array.isArray(stats.recent)) problems.push(`tools.${tool}.recent is invalid`)
    }
  }
  if (!Array.isArray(raw.alerts)) problems.push('alerts is invalid')
  if (!Array.isArray(raw.brakes)) problems.push('brakes is invalid')
  if (raw.llm !== undefined) {
    if (!isObject(raw.llm)) {
      problems.push('llm is invalid')
    } else {
      if (!isObject(raw.llm.sessions)) problems.push('llm.sessions is invalid')
      if (!Array.isArray(raw.llm.alerts)) problems.push('llm.alerts is invalid')
      if (!Array.isArray(raw.llm.pauses)) problems.push('llm.pauses is invalid')
      if (!isObject(raw.llm.preferences)) problems.push('llm.preferences is invalid')
    }
  }
  return problems
}

export function normalizeState(raw, now = Date.now()) {
  if (!isObject(raw)) throw new Error('Invalid usage monitor state')
  const state = createState(now)
  state.startedAt = nonNegative(raw.startedAt, now)
  if (isObject(raw.tools)) {
    for (const [tool, stats] of Object.entries(raw.tools)) {
      if (typeof tool === 'string' && tool.length > 0) state.tools[tool] = normalizeStats(stats)
    }
  }
  if (Array.isArray(raw.alerts)) {
    for (const rawAlert of raw.alerts) {
      const alert = normalizeAlert(rawAlert)
      if (alert !== undefined) state.alerts.push(alert)
      if (state.alerts.length >= MAX_ALERTS) break
    }
  }
  state.brakes = normalizeBrakes(raw.brakes)
  if (Array.isArray(raw.ignoredSuspiciousPlugins)) {
    const names = raw.ignoredSuspiciousPlugins.filter(name => typeof name === 'string' && name.length > 0)
    state.ignoredSuspiciousPlugins = [...new Set(names)].sort()
  }
  state.llm = normalizeLlmState(raw.llm)
  return state
}

export async function loadState(filePath, now = Date.now()) {
  let text
  try {
    text = await readFile(filePath, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') return { state: createState(now) }
    return {
      state: createState(now),
      warning: `Usage monitor state could not be read (${error?.code ?? error?.message ?? 'read error'}); starting fresh.`,
    }
  }
  try {
    const parsed = JSON.parse(text)
    const problems = stateShapeProblems(parsed)
    const state = normalizeState(parsed, now)
    if (problems.length > 0) {
      const detail = problems.slice(0, 5).join('; ')
      const suffix = problems.length > 5 ? `; +${problems.length - 5} more` : ''
      return { state, warning: `Usage monitor state was repaired (${detail}${suffix}).` }
    }
    return { state }
  } catch (error) {
    return {
      state: createState(now),
      warning: `Usage monitor state could not be read (${error?.message ?? 'invalid JSON'}); starting fresh.`,
    }
  }
}

export async function saveState(filePath, state) {
  await mkdir(dirname(filePath), { recursive: true })
  const temporary = `${filePath}.tmp`
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
  await rename(temporary, filePath)
}

export function recordCall(state, { tool, at, durationMs, error }) {
  const name = typeof tool === 'string' && tool.length > 0 ? tool : '(unknown)'
  const time = nonNegative(at, Date.now())
  const ms = nonNegative(durationMs)
  const stats = (state.tools[name] ??= emptyToolStats())
  stats.calls += 1
  if (error) stats.errors += 1
  stats.totalMs += ms
  stats.maxMs = Math.max(stats.maxMs, ms)
  stats.lastUsedAt = time
  if (error) stats.lastErrorAt = time
  const day = localDay(time)
  const bucket = (stats.days[day] ??= { calls: 0, errors: 0, totalMs: 0 })
  bucket.calls += 1
  if (error) bucket.errors += 1
  bucket.totalMs += ms
  stats.recent.push({ at: time, ok: !error, ms })
  if (stats.recent.length > RECENT_LIMIT) stats.recent.splice(0, stats.recent.length - RECENT_LIMIT)
  return stats
}

export function pruneState(state, { retentionDays = 30 } = {}, now = Date.now()) {
  const days = Number.isFinite(retentionDays) && retentionDays > 0 ? Math.trunc(retentionDays) : 30
  const cutoffMs = now - days * 86400000
  const cutoffDay = localDay(cutoffMs)
  for (const stats of Object.values(state.tools ?? {})) {
    if (!isObject(stats.days)) continue
    for (const day of Object.keys(stats.days)) {
      if (day < cutoffDay) delete stats.days[day]
    }
  }
  if (Array.isArray(state.alerts)) {
    state.alerts = state.alerts.filter(alert => nonNegative(alert?.at) >= cutoffMs)
  }
  if (isObject(state.llm)) {
    if (Array.isArray(state.llm.alerts)) {
      state.llm.alerts = state.llm.alerts.filter(alert => nonNegative(alert?.createdAt) >= cutoffMs)
    }
    if (isObject(state.llm.sessions)) {
      for (const [sessionId, stats] of Object.entries(state.llm.sessions)) {
        if (nonNegative(stats?.lastUsedAt) < cutoffMs) delete state.llm.sessions[sessionId]
      }
    }
    if (Array.isArray(state.llm.pauses) && isObject(state.llm.sessions)) {
      state.llm.pauses = state.llm.pauses.filter(pause => state.llm.sessions[pause?.sessionId] !== undefined)
    }
  }
}

export function addAlert(state, alert) {
  const at = nonNegative(alert?.at, Date.now())
  const entry = {
    ...alert,
    at,
    id: typeof alert?.id === 'string' && alert.id.length > 0 ? alert.id : `${at}-${++alertSequence}`,
  }
  if (!Array.isArray(state.alerts)) state.alerts = []
  state.alerts.unshift(entry)
  if (state.alerts.length > MAX_ALERTS) state.alerts.splice(MAX_ALERTS)
  return entry
}
