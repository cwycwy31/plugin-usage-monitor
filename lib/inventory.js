export function packageNameOf(specifier) {
  if (typeof specifier !== 'string' || specifier.length === 0) return undefined
  if (specifier.startsWith('.') || specifier.startsWith('/') || specifier.includes(':')) return undefined
  const parts = specifier.split('/')
  if (parts[0].startsWith('@')) return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : undefined
  return parts[0] || undefined
}

export function bundleScanPackageNames(bundle, plugins) {
  const names = new Set()
  if (typeof bundle?.name === 'string' && bundle.name.length > 0) names.add(bundle.name)
  const liveByEntry = Array.isArray(plugins)
    ? new Map(plugins.map(plugin => [plugin.entryId, plugin]))
    : null
  for (const row of bundle?.rows ?? []) {
    if (liveByEntry !== null) {
      const live = row.entryId === undefined ? undefined : liveByEntry.get(row.entryId)
      if (live === undefined || live.enabled !== true || live.fiberPhase !== 'active') continue
    }
    const packageName = packageNameOf(row.moduleName)
    if (packageName !== undefined) names.add(packageName)
  }
  return [...names]
}

export function selectLlmCandidates(plugins, names, { exclude = [], limit = 12 } = {}) {
  const nameSet = names instanceof Set ? names : new Set(names ?? [])
  const excluded = new Set(exclude)
  const seen = new Set()
  const cappedLimit = Number.isFinite(limit) && limit > 0 ? Math.trunc(limit) : 12
  const candidates = []
  const sorted = (Array.isArray(plugins) ? plugins : [])
    .filter(plugin => plugin !== null && typeof plugin === 'object'
      && plugin.enabled === true
      && typeof plugin.name === 'string'
      && nameSet.has(plugin.name)
      && !excluded.has(plugin.name))
    .sort((a, b) => a.name.localeCompare(b.name))
  for (const plugin of sorted) {
    if (seen.has(plugin.name)) continue
    seen.add(plugin.name)
    candidates.push({
      name: plugin.name,
      title: typeof plugin.title === 'string' ? plugin.title : plugin.name,
      enabled: true,
    })
    if (candidates.length >= cappedLimit) break
  }
  return candidates
}

export function buildInventoryBundles({
  allBundles = [], shownBundles = [], plugins = [], hasPackage = () => true,
} = {}) {
  const shown = Array.isArray(shownBundles) ? shownBundles : []
  const shownNames = new Set(shown.map(bundle => bundle.name))
  const claimed = new Set()
  for (const bundle of Array.isArray(allBundles) ? allBundles : []) {
    for (const row of bundle.rows ?? []) {
      if (typeof row.entryId === 'string') claimed.add(row.entryId)
    }
  }

  const pseudoBundles = new Map()
  for (const plugin of Array.isArray(plugins) ? plugins : []) {
    if (typeof plugin?.entryId !== 'string') continue
    if (claimed.has(plugin.entryId)) continue
    const packageName = packageNameOf(plugin.moduleName)
    if (packageName === undefined || shownNames.has(packageName)) continue
    let present = false
    try {
      present = Boolean(hasPackage(packageName))
    } catch {
      present = false
    }
    if (!present) continue
    let pseudo = pseudoBundles.get(packageName)
    if (pseudo === undefined) {
      pseudo = {
        name: packageName,
        version: null,
        installed: true,
        availability: 'profile',
        enabled: true,
        official: false,
        rows: [],
        meta: {},
        description: '',
      }
      pseudoBundles.set(packageName, pseudo)
    }
    pseudo.rows.push({
      rowId: plugin.entryId,
      moduleName: plugin.moduleName,
      entryId: plugin.entryId,
    })
  }
  return [...shown, ...pseudoBundles.values()]
}
