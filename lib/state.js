import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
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

export function createState(now = Date.now()) {
  return {
    version: STATE_VERSION,
    startedAt: nonNegative(now, Date.now()),
    tools: {},
    alerts: [],
    brakes: [],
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
