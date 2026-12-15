export const DEFAULT_CONFIG = {
  autoBrake: {
    enabled: true,
    consecutiveErrors: 3,
    identicalRepeats: 4,
    cooldownMs: 600000,
  },
  alerts: {
    minCalls: 5,
    errorRatePercent: 30,
    slowMs: 10000,
  },
  retentionDays: 30,
  toolOwners: {},
}

function objectOrEmpty(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function intInRange(value, min, max, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(value)))
}

function ownerMap(value) {
  const owners = {}
  for (const [tool, bundle] of Object.entries(objectOrEmpty(value))) {
    if (typeof bundle !== 'string') continue
    const key = tool.trim()
    const name = bundle.trim()
    if (key.length > 0 && name.length > 0) owners[key] = name
  }
  return owners
}

export function normalizeConfig(raw) {
  const source = objectOrEmpty(raw)
  const autoBrake = objectOrEmpty(source.autoBrake)
  const alerts = objectOrEmpty(source.alerts)
  return {
    autoBrake: {
      enabled: typeof autoBrake.enabled === 'boolean' ? autoBrake.enabled : DEFAULT_CONFIG.autoBrake.enabled,
      consecutiveErrors: intInRange(autoBrake.consecutiveErrors, 1, 100, DEFAULT_CONFIG.autoBrake.consecutiveErrors),
      identicalRepeats: intInRange(autoBrake.identicalRepeats, 1, 100, DEFAULT_CONFIG.autoBrake.identicalRepeats),
      cooldownMs: intInRange(autoBrake.cooldownMs, 1000, 86400000, DEFAULT_CONFIG.autoBrake.cooldownMs),
    },
    alerts: {
      minCalls: intInRange(alerts.minCalls, 1, 100, DEFAULT_CONFIG.alerts.minCalls),
      errorRatePercent: intInRange(alerts.errorRatePercent, 0, 100, DEFAULT_CONFIG.alerts.errorRatePercent),
      slowMs: intInRange(alerts.slowMs, 1, 3600000, DEFAULT_CONFIG.alerts.slowMs),
    },
    retentionDays: intInRange(source.retentionDays, 1, 365, DEFAULT_CONFIG.retentionDays),
    toolOwners: ownerMap(source.toolOwners),
  }
}
