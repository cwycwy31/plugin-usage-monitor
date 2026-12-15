export function packageNameOf(specifier) {
  if (typeof specifier !== 'string' || specifier.length === 0) return undefined
  if (specifier.startsWith('.') || specifier.startsWith('/') || specifier.includes(':')) return undefined
  const parts = specifier.split('/')
  if (parts[0].startsWith('@')) return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : undefined
  return parts[0] || undefined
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
