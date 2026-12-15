import { emptyToolStats } from './state.js'
import { summarizeRecent } from './monitor.js'
import { localizedPluginDescription } from './plugin-descriptions.js'
import { detectFeatureOverlaps } from './feature-overlaps.js'

function toolView(name, stats, config) {
  const source = stats ?? emptyToolStats()
  const health = summarizeRecent(source.recent)
  const calls = Number.isFinite(source.calls) ? source.calls : 0
  const totalMs = Number.isFinite(source.totalMs) ? source.totalMs : 0
  const maxMs = Number.isFinite(source.maxMs) ? source.maxMs : 0
  return {
    name,
    calls,
    errors: Number.isFinite(source.errors) ? source.errors : 0,
    lastUsedAt: Number.isFinite(source.lastUsedAt) ? source.lastUsedAt : null,
    avgMs: calls > 0 ? totalMs / calls : 0,
    maxMs,
    recentCalls: health.calls,
    recentErrors: health.errors,
    recentErrorRate: health.errorRate,
    recentAvgMs: health.avgMs,
    slow: maxMs > config.alerts.slowMs,
    highErrors: health.calls >= config.alerts.minCalls
      && health.errorRate * 100 > config.alerts.errorRatePercent,
  }
}

export function buildPluginViews({
  bundles = [], plugins = [], owners = {}, toolNames = [], state, config, ignoredSuspiciousPlugins = [],
}) {
  const pluginByEntry = new Map(plugins.map(plugin => [plugin.entryId, plugin]))
  const ignoredSet = new Set(Array.isArray(ignoredSuspiciousPlugins) ? ignoredSuspiciousPlugins : [])
  const currentTools = [...new Set(toolNames)]
  const currentSet = new Set(currentTools)
  const allTools = [...new Set([...currentTools, ...Object.keys(state.tools ?? {})])]
  const knownBundles = new Set(bundles.map(bundle => bundle.name))
  const toolsByName = new Map()
  for (const name of allTools) {
    toolsByName.set(name, { ...toolView(name, state.tools?.[name], config), current: currentSet.has(name) })
  }

  const pluginViews = bundles.map(bundle => {
    const rows = (bundle.rows ?? []).map(row => {
      const live = pluginByEntry.get(row.entryId)
      return {
        rowId: row.rowId,
        moduleName: row.moduleName,
        entryId: row.entryId,
        enabled: live?.enabled ?? bundle.enabled ?? false,
        fiberPhase: live?.fiberPhase ?? null,
        diagnostic: live?.diagnostic ?? null,
      }
    })
    const diagnostics = []
    const errorCode = bundle.error !== null && typeof bundle.error === 'object' && typeof bundle.error.code === 'string'
      ? bundle.error.code
      : null
    if (bundle.error) {
      diagnostics.push(
        typeof bundle.error === 'string'
          ? bundle.error
          : bundle.error.diagnostic ?? bundle.error.code ?? 'Plugin error',
      )
    }
    for (const row of rows) {
      if (typeof row.diagnostic === 'string' && row.diagnostic.length > 0) diagnostics.push(row.diagnostic)
    }
    const issues = []
    if (bundle.error) {
      if (
        bundle.error !== null && typeof bundle.error === 'object'
        && bundle.error.code === 'incompatible-version'
        && Array.isArray(bundle.error.incompatible)
      ) {
        issues.push({
          kind: 'incompatible',
          entries: bundle.error.incompatible.map(entry => ({
            name: typeof entry?.name === 'string' ? entry.name : null,
            version: typeof entry?.version === 'string' ? entry.version : null,
            runtimeVersion: typeof entry?.runtimeVersion === 'string' ? entry.runtimeVersion : null,
            requirements: entry?.requirements !== null && typeof entry?.requirements === 'object' && !Array.isArray(entry.requirements)
              ? { ...entry.requirements }
              : {},
          })),
        })
      } else {
        issues.push({
          kind: 'bundle_error',
          code: errorCode,
          message: typeof bundle.error === 'string'
            ? bundle.error
            : (typeof bundle.error.diagnostic === 'string' ? bundle.error.diagnostic : null),
        })
      }
    }
    for (const row of rows) {
      if (row.fiberPhase === 'failed' || (typeof row.diagnostic === 'string' && row.diagnostic.length > 0)) {
        issues.push({
          kind: 'row_failed',
          moduleName: row.moduleName ?? null,
          diagnostic: typeof row.diagnostic === 'string' ? row.diagnostic : null,
        })
      }
    }

    const failed = Boolean(bundle.error) || rows.some(row => row.fiberPhase === 'failed')
    let status
    if (failed) status = 'failed'
    else if (bundle.enabled === false || (rows.length > 0 && rows.every(row => row.enabled === false))) status = 'disabled'
    else if (rows.some(row => row.fiberPhase === 'active')) status = 'enabled'
    else status = 'unknown'

    const ownedNames = allTools.filter(tool => owners[tool] === bundle.name)
    const tools = ownedNames.map(name => toolsByName.get(name)).filter(Boolean)
    const statsList = ownedNames.map(name => state.tools?.[name]).filter(Boolean)
    const calls = tools.reduce((sum, tool) => sum + tool.calls, 0)
    const errors = tools.reduce((sum, tool) => sum + tool.errors, 0)
    const totalMs = statsList.reduce((sum, stats) => sum + (stats.totalMs ?? 0), 0)
    const maxMs = tools.reduce((highest, tool) => Math.max(highest, tool.maxMs), 0)
    let lastUsedAt = null
    for (const stats of statsList) {
      if (Number.isFinite(stats.lastUsedAt) && (lastUsedAt === null || stats.lastUsedAt > lastUsedAt)) {
        lastUsedAt = stats.lastUsedAt
      }
    }
    const recentCalls = tools.reduce((sum, tool) => sum + tool.recentCalls, 0)
    const recentErrors = tools.reduce((sum, tool) => sum + tool.recentErrors, 0)
    const suspicious = status === 'failed' || tools.some(tool => tool.highErrors || tool.slow)
    for (const tool of tools) {
      if (tool.highErrors) {
        issues.push({
          kind: 'tool_high_errors',
          tool: tool.name,
          recentCalls: tool.recentCalls,
          recentErrors: tool.recentErrors,
          recentErrorRate: tool.recentErrorRate,
          threshold: config.alerts.errorRatePercent,
          minCalls: config.alerts.minCalls,
        })
      }
      if (tool.slow) {
        issues.push({
          kind: 'tool_slow',
          tool: tool.name,
          maxMs: tool.maxMs,
          threshold: config.alerts.slowMs,
        })
      }
    }

    let verdict
    if (status === 'failed') verdict = 'failed'
    else if (status === 'disabled') verdict = 'disabled'
    else if (tools.length === 0) verdict = bundle.toolCapable === false ? 'no_tools' : 'unknown'
    else if (calls === 0) verdict = 'unused'
    else verdict = 'used'

    return {
      name: bundle.name,
      title: typeof bundle.meta?.title === 'string' ? bundle.meta.title : bundle.name,
      description: localizedPluginDescription(bundle.name, bundle.description),
      version: bundle.version ?? null,
      enabled: bundle.enabled !== false,
      removable: bundle.removable === true,
      status,
      verdict,
      errorCode,
      suspicious,
      ignored: ignoredSet.has(bundle.name),
      rows,
      diagnostics,
      issues,
      tools,
      calls,
      errors,
      lastUsedAt,
      avgMs: calls > 0 ? totalMs / calls : 0,
      maxMs,
      recentCalls,
      recentErrors,
      recentErrorRate: recentCalls > 0 ? recentErrors / recentCalls : 0,
    }
  })

  const unattributedTools = allTools
    .filter(tool => !owners[tool] || !knownBundles.has(owners[tool]))
    .map(tool => toolsByName.get(tool))

  const summary = {
    bundles: pluginViews.length,
    enabled: pluginViews.filter(plugin => plugin.status === 'enabled').length,
    failed: pluginViews.filter(plugin => plugin.verdict === 'failed').length,
    unused: pluginViews.filter(plugin => plugin.verdict === 'unused').length,
    suspicious: pluginViews.filter(plugin => plugin.suspicious && !plugin.ignored).length,
    unknown: pluginViews.filter(plugin => plugin.verdict === 'unknown').length,
    noTools: pluginViews.filter(plugin => plugin.verdict === 'no_tools').length,
  }
  const usageLeaderboard = [...pluginViews]
    .filter(plugin => plugin.calls > 0)
    .sort((a, b) => b.calls - a.calls || a.name.localeCompare(b.name))
    .slice(0, 10)
    .map(plugin => ({ name: plugin.name, title: plugin.title, calls: plugin.calls }))
  const originalDescriptions = new Map(bundles.map(bundle => [
    bundle.name,
    typeof bundle.description === 'string' ? bundle.description : '',
  ]))
  const featureOverlaps = detectFeatureOverlaps(pluginViews, { originalDescriptions })
  return { plugins: pluginViews, unattributedTools, summary, usageLeaderboard, featureOverlaps }
}
