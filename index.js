import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { normalizeConfig } from './lib/config.js'
import { loadState, resolveStatePath, saveState } from './lib/state.js'
import { Monitor, brakeDenialMessage } from './lib/monitor.js'
import { LlmWatch, wrapLlmStream, isLlmProgressEvent, agentRunning } from './lib/llm-watch.js'
import { mergeToolOwners, scanPackageTools } from './lib/ownership.js'
import { buildPluginViews } from './lib/views.js'
import { translatePluginDescriptions } from './lib/translate-plugin-descriptions.js'
import {
  createOverviewHandler,
  createResumeHandler,
  createToggleHandler,
  createIgnoreHandler,
  createUninstallHandler,
  createLlmFeedHandler,
  createLlmSettingsHandler,
  createLlmResumeHandler,
} from './lib/http.js'
import { buildInventoryBundles, bundleScanPackageNames, selectLlmCandidates } from './lib/inventory.js'
import { RefreshCoalescer } from './lib/refresh.js'

export const name = 'plugin-usage-monitor'
export const inject = ['tools']

const SHORT_SESSION_ID = 8
const EMPTY_SUMMARY = { bundles: 0, enabled: 0, failed: 0, unused: 0, suspicious: 0, unknown: 0 }
const PACKAGE_SCAN_OPTIONS = { maxTotalBytes: 8 * 1024 * 1024 }

function profileDirFromEnv(env) {
  if (typeof env.DSH_PROFILE_DIR === 'string' && env.DSH_PROFILE_DIR.trim().length > 0) {
    return env.DSH_PROFILE_DIR
  }
  const home = typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim().length > 0
    ? env.DSH_HOME
    : join(homedir(), '.dsh')
  const profile = typeof env.DSH_PROFILE === 'string' && env.DSH_PROFILE.trim().length > 0
    ? env.DSH_PROFILE
    : 'desktop'
  return join(home, 'profiles', profile)
}

function packageDirectory(profileDir, packageName) {
  if (typeof packageName !== 'string' || packageName.length === 0) return undefined
  const parts = packageName.split('/')
  if (parts.some(part => part.length === 0 || part === '.' || part === '..')) return undefined
  const directory = join(profileDir, 'node_modules', ...parts)
  return existsSync(directory) ? directory : undefined
}

function emptyInventory() {
  return {
    plugins: [],
    unattributedTools: [],
    summary: { ...EMPTY_SUMMARY },
    llmCandidates: [],
    usageLeaderboard: [],
    featureOverlaps: [],
  }
}

export async function apply(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig)
  const statePath = resolveStatePath(process.env)
  const loaded = await loadState(statePath, Date.now())
  const state = loaded.state
  const monitor = new Monitor({ config, state })
  const llmWatch = new LlmWatch({ config, state })
  let llmAvailable = false
  const profileDir = profileDirFromEnv(process.env)
  const warnings = []
  let saveErrorLogged = false
  if (loaded.warning) warnings.push(loaded.warning)

  const addWarning = message => {
    if (typeof message !== 'string' || message.length === 0) return
    if (!warnings.includes(message) && warnings.length < 3) warnings.push(message)
  }

  let alive = true
  let saveTimer = null
  let pendingSave = false
  let saveChain = Promise.resolve()
  let refreshTimer = null
  let inventoryReady = false
  let inventory = emptyInventory()
  const durations = new Map()
  const blockedCalls = new Set()
  if (llmWatch.alertsMigrated) queueSave()

  const watchedLlm = {
    isPaused: sessionId => llmWatch.isPaused(sessionId),
    startRequest: input => {
      const requestId = llmWatch.startRequest(input)
      if (requestId !== null) queueSave()
      return requestId
    },
    observeChunk: (requestId, chunk) => {
      llmWatch.observeChunk(requestId, chunk)
      if (chunk?.type === 'usage' || chunk?.type === 'finish') queueSave()
    },
    endRequest: (requestId, outcome = {}) => {
      llmWatch.endRequest(requestId, outcome)
      queueSave()
    },
  }

  function writeState() {
    if (!pendingSave) return saveChain
    pendingSave = false
    saveChain = saveChain.then(async () => {
      try {
        await saveState(statePath, state)
      } catch (error) {
        if (!saveErrorLogged) {
          saveErrorLogged = true
          addWarning(`Saving usage stats failed (${error?.message ?? error}).`)
          console.warn('[plugin-usage-monitor] saving usage stats failed:', error)
        }
      }
    })
    return saveChain
  }

  function queueSave() {
    if (!alive) return
    pendingSave = true
    if (saveTimer !== null) return
    saveTimer = setTimeout(() => {
      saveTimer = null
      void writeState()
    }, 500)
  }

  function sessionLabel(sessionId) {
    try {
      const agents = ctx.get('agents')
      const session = agents?.get?.(sessionId)?.session
      const titles = ctx.get('sessionTitle')
      const title = session !== undefined && titles?.get !== undefined ? titles.get(session)?.title : undefined
      if (typeof title === 'string' && title.length > 0) return title
    } catch {
      // The Session title is optional; fall back to the short id.
    }
    return sessionId.length > SHORT_SESSION_ID ? `${sessionId.slice(0, SHORT_SESSION_ID)}…` : sessionId
  }

  async function buildOverview() {
    if (inventoryRefresher.current !== null) await inventoryRefresher.current
    else if (!inventoryReady) await refreshInventory()
    const brakes = monitor.listBrakes().map(brake => ({
      ...brake,
      sessionLabel: sessionLabel(brake.sessionId),
    }))
    const llm = llmWatch.overview({ sessionLabel, available: llmAvailable, enabled: config.llmWatch.enabled })
    return {
      generatedAt: Date.now(),
      startedAt: state.startedAt,
      plugins: inventory.plugins,
      unattributedTools: inventory.unattributedTools,
      usageLeaderboard: Array.isArray(inventory.usageLeaderboard) ? inventory.usageLeaderboard : [],
      featureOverlaps: Array.isArray(inventory.featureOverlaps) ? inventory.featureOverlaps : [],
      activeBrakes: brakes,
      alerts: state.alerts.slice(0, 50),
      llm: {
        ...llm,
        candidates: Array.isArray(inventory.llmCandidates) ? inventory.llmCandidates : [],
      },
      summary: inventory.summary,
      config: {
        autoBrake: { ...config.autoBrake },
        alerts: { ...config.alerts },
      },
      ...(warnings.length > 0 ? { stateWarning: warnings.join(' ') } : {}),
    }
  }

  async function rebuildInventory() {
    const pluginManager = ctx.get('pluginManager')
    if (pluginManager === undefined) {
      addWarning('Plugin manager is not available, so the plugin inventory cannot be read.')
      inventory = emptyInventory()
      return
    }
    const allBundles = typeof pluginManager.listBundles === 'function' ? await pluginManager.listBundles() : []
    const plugins = typeof pluginManager.listPlugins === 'function' ? await pluginManager.listPlugins() : []
    const boundedBundles = Array.isArray(allBundles) ? allBundles : []
    const livePlugins = Array.isArray(plugins) ? plugins : []

    let toolNames = []
    try {
      toolNames = ctx.tools.getAll().map(tool => tool.name)
    } catch {
      toolNames = []
    }
    const toolSet = new Set([...toolNames, ...Object.keys(state.tools)])
    const installedProfileBundles = boundedBundles.filter(bundle =>
      bundle.installed === true && bundle.availability === 'profile',
    )
    const bundles = buildInventoryBundles({
      allBundles: boundedBundles,
      shownBundles: installedProfileBundles,
      plugins: livePlugins,
      hasPackage: packageName => packageDirectory(profileDir, packageName) !== undefined,
    })
    const scanned = []
    const toolCapability = new Map()
    const llmCandidateNames = new Set()
    const scanCache = new Map()
    const scanDirectory = directory => {
      if (!scanCache.has(directory)) {
        scanCache.set(directory, scanPackageTools(directory, toolSet, PACKAGE_SCAN_OPTIONS).catch(error => {
          console.warn(`[plugin-usage-monitor] scanning ${directory} failed:`, error)
          return null
        }))
      }
      return scanCache.get(directory)
    }
    await Promise.all(bundles.map(async bundle => {
      const found = new Set()
      let hasRegistration = false
      let usesLlm = false
      let foundDirectory = false
      const rootDirectory = packageDirectory(profileDir, bundle.name)
      for (const packageName of bundleScanPackageNames(bundle, livePlugins)) {
        let directory = packageDirectory(profileDir, packageName)
        if (directory === undefined && rootDirectory !== undefined) {
          directory = packageDirectory(rootDirectory, packageName)
        }
        if (directory === undefined) continue
        foundDirectory = true
        const result = await scanDirectory(directory)
        if (result === null) continue
        if (result.hasRegistration) hasRegistration = true
        if (result.usesLlm) usesLlm = true
        for (const tool of result.tools) found.add(tool)
      }
      if (found.size > 0) scanned.push([bundle.name, [...found].sort()])
      toolCapability.set(bundle.name, foundDirectory ? (hasRegistration || found.size > 0) : undefined)
      if (usesLlm) llmCandidateNames.add(bundle.name)
    }))
    const { owners } = mergeToolOwners(scanned, config.toolOwners)
    const capableBundles = bundles.map(bundle => {
      const capability = toolCapability.get(bundle.name)
      return typeof capability === 'boolean' ? { ...bundle, toolCapable: capability } : bundle
    })
    await translatePluginDescriptions({ bundles: capableBundles, translator: ctx.get('translator') })
    const views = buildPluginViews({
      bundles: capableBundles,
      plugins: livePlugins,
      owners,
      toolNames,
      state,
      config,
      now: Date.now(),
      ignoredSuspiciousPlugins: state.ignoredSuspiciousPlugins,
    })
    const llmCandidates = selectLlmCandidates(views.plugins, llmCandidateNames, {
      exclude: ['plugin-usage-monitor', '@local/plugin-usage-monitor'],
      limit: 12,
    })
    inventory = {
      plugins: views.plugins,
      unattributedTools: views.unattributedTools,
      summary: views.summary,
      llmCandidates,
      usageLeaderboard: views.usageLeaderboard ?? [],
      featureOverlaps: views.featureOverlaps ?? [],
    }
  }

  const inventoryRefresher = new RefreshCoalescer(async () => {
    try {
      await rebuildInventory()
    } catch (error) {
      addWarning(`Plugin inventory refresh failed (${error?.message ?? error}).`)
      console.warn('[plugin-usage-monitor] inventory refresh failed:', error)
    } finally {
      inventoryReady = true
    }
  })

  function refreshInventory() {
    return inventoryRefresher.trigger()
  }

  function scheduleRefresh() {
    if (!alive || refreshTimer !== null) return
    refreshTimer = setTimeout(() => {
      refreshTimer = null
      void refreshInventory()
    }, 800)
  }

  async function toggleBundle(name, enabled) {
    const pluginManager = ctx.get('pluginManager')
    if (pluginManager === undefined || typeof pluginManager.setBundleEnabled !== 'function') {
      throw new Error('Plugin manager is not available')
    }
    if (!inventory.plugins.some(plugin => plugin.name === name)) {
      throw new Error('Unknown plugin bundle')
    }
    const result = await pluginManager.setBundleEnabled(name, enabled)
    scheduleRefresh()
    return result
  }

  async function uninstallBundle(name) {
    const pluginManager = ctx.get('pluginManager')
    if (pluginManager === undefined || typeof pluginManager.removeBundle !== 'function') {
      throw new Error('Plugin manager is not available')
    }
    if (name === '@local/plugin-usage-monitor') {
      throw new Error('The monitor cannot uninstall itself from its own page')
    }
    const target = inventory.plugins.find(plugin => plugin.name === name)
    if (target === undefined) throw new Error('Unknown plugin bundle')
    if (target.removable !== true) throw new Error('Plugin bundle is not removable')
    const result = await pluginManager.removeBundle(name)
    await refreshInventory()
    return result
  }

  async function setPluginIgnored(name, ignored) {
    if (!inventory.plugins.some(plugin => plugin.name === name)) throw new Error('Unknown plugin bundle')
    const names = new Set(Array.isArray(state.ignoredSuspiciousPlugins) ? state.ignoredSuspiciousPlugins : [])
    if (ignored) names.add(name)
    else names.delete(name)
    state.ignoredSuspiciousPlugins = [...names].sort()
    queueSave()
    await refreshInventory()
  }

  ctx.effect(() => {
    return async () => {
      alive = false
      if (refreshTimer !== null) {
        clearTimeout(refreshTimer)
        refreshTimer = null
      }
      if (saveTimer !== null) {
        clearTimeout(saveTimer)
        saveTimer = null
      }
      pendingSave = true
      await writeState()
      await saveChain
    }
  }, 'plugin-usage-monitor: persistence')

  ctx.effect(() => ctx.tools.guard(exec => {
    const sessionId = exec.agent?.id
    if (sessionId === undefined) return undefined
    const brake = monitor.isBraking(String(sessionId), exec.name)
    if (brake === undefined) return undefined
    blockedCalls.add(exec.callId)
    if (blockedCalls.size > 500) blockedCalls.delete(blockedCalls.values().next().value)
    return {
      reason: brakeDenialMessage(brake),
      info: { name: 'plugin-usage-monitor', code: 'PAUSED_BY_USAGE_MONITOR' },
    }
  }), 'plugin-usage-monitor: tool guard')

  ctx.on('tools/execute', async (exec, next) => {
    const started = performance.now()
    try {
      return await next()
    } finally {
      durations.set(exec.callId, performance.now() - started)
      if (durations.size > 500) durations.delete(durations.keys().next().value)
    }
  })

  ctx.on('tools/result', (exec, result) => {
    const durationMs = durations.get(exec.callId)
    durations.delete(exec.callId)
    if (blockedCalls.delete(exec.callId)) return
    let outcome
    try {
      outcome = monitor.recordCall({
        sessionId: exec.agent?.id === undefined ? undefined : String(exec.agent.id),
        tool: exec.name,
        args: exec.arguments,
        result: result?.content ?? result?.value,
        durationMs: durationMs ?? 0,
        error: Boolean(result?.isError),
      })
    } catch (error) {
      addWarning(`Recording a tool call failed (${error?.message ?? error}).`)
      return
    }
    queueSave()
    if (outcome.brake !== undefined) scheduleRefresh()
  })

  if (config.llmWatch.enabled) {
    try {
      const listed = ctx.get('agents')?.list?.()
      const agents = typeof listed?.then === 'function' ? await listed : listed
      for (const agent of Array.isArray(agents) ? agents : []) {
        if (typeof agent?.id === 'string') llmWatch.setSessionRunning(agent.id, agentRunning(agent))
      }
    } catch {
      // The agents service is optional; status events still maintain the state.
    }
    ctx.on('agent/created', payload => {
      if (typeof payload?.agent?.id === 'string') {
        llmWatch.setSessionRunning(payload.agent.id, agentRunning(payload.agent))
      }
    })
    ctx.on('agent/status', payload => {
      if (typeof payload?.agent?.id !== 'string') return
      llmWatch.setSessionRunning(payload.agent.id, payload.status === 'running')
    })
    ctx.on('agent/disposed', payload => {
      if (typeof payload?.agent?.id === 'string') llmWatch.setSessionRunning(payload.agent.id, false)
    })
    ctx.on('session/event', (session, event) => {
      if (typeof session?.id === 'string' && isLlmProgressEvent(event)) {
        llmWatch.recordProgress(session.id)
      }
    })
    if (typeof ctx.inject === 'function') {
      ctx.inject(['llm'], sub => {
        llmAvailable = true
        sub.on('llm/stream', wrapLlmStream(watchedLlm))
      })
    } else {
      try {
        if (ctx.get('llm') !== undefined) {
          llmAvailable = true
          ctx.on('llm/stream', wrapLlmStream(watchedLlm))
        }
      } catch {
        // Without the llm service the watchdog remains unavailable.
      }
    }
  }

  ctx.on('plugin-manager/changed', scheduleRefresh)
  ctx.on('tools/change', scheduleRefresh)
  ctx.on('session/disposed', session => {
    if (session?.id !== undefined) {
      monitor.forgetSession(String(session.id))
      llmWatch.forgetSession(String(session.id))
    }
  })

  const webServer = ctx.get('webServer')
  if (webServer !== undefined && typeof webServer.register === 'function') {
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: '/__plugin-usage/overview',
      auth: 'required',
      handler: createOverviewHandler(buildOverview),
    }), 'plugin-usage-monitor: overview route')
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: '/__plugin-usage/resume',
      auth: 'required',
      handler: createResumeHandler(monitor, () => {
        queueSave()
        scheduleRefresh()
      }),
    }), 'plugin-usage-monitor: resume route')
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: '/__plugin-usage/toggle',
      auth: 'required',
      handler: createToggleHandler(toggleBundle),
    }), 'plugin-usage-monitor: toggle route')
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: '/__plugin-usage/ignore',
      auth: 'required',
      handler: createIgnoreHandler(setPluginIgnored),
    }), 'plugin-usage-monitor: ignore route')
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: '/__plugin-usage/uninstall',
      auth: 'required',
      handler: createUninstallHandler(uninstallBundle),
    }), 'plugin-usage-monitor: uninstall route')
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: '/__plugin-usage/llm/feed',
      auth: 'required',
      handler: createLlmFeedHandler(query => llmWatch.feed({ ...query, sessionLabel })),
    }), 'plugin-usage-monitor: llm feed route')
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: '/__plugin-usage/llm/settings',
      auth: 'required',
      handler: createLlmSettingsHandler(async enabled => {
        const value = llmWatch.setAutoPause(enabled)
        queueSave()
        return value
      }),
    }), 'plugin-usage-monitor: llm settings route')
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: '/__plugin-usage/llm/resume',
      auth: 'required',
      handler: createLlmResumeHandler(async sessionId => {
        const resumed = llmWatch.resumeSession(sessionId)
        if (resumed) queueSave()
        return resumed
      }),
    }), 'plugin-usage-monitor: llm resume route')
  }

  function pruneSignature() {
    let days = 0
    for (const stats of Object.values(state.tools)) days += Object.keys(stats.days ?? {}).length
    return `${days}:${state.alerts.length}:${state.brakes.length}:${state.alerts[0]?.at ?? 0}:${state.llm.alerts.length}:${Object.keys(state.llm.sessions).length}:${state.llm.alerts[0]?.id ?? 0}:${state.llm.pauses.length}`
  }

  ctx.effect(() => {
    const timer = setInterval(() => {
      const before = pruneSignature()
      monitor.prune()
      if (pruneSignature() !== before) queueSave()
    }, 60000)
    return () => clearInterval(timer)
  }, 'plugin-usage-monitor: prune timer')

  if (config.llmWatch.enabled) {
    ctx.effect(() => {
      const timer = setInterval(() => {
        if (llmWatch.tick()) queueSave()
      }, 1000)
      return () => clearInterval(timer)
    }, 'plugin-usage-monitor: llm watchdog timer')
  }

  void refreshInventory()
}
