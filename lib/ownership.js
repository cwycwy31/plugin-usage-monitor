import { readdir, readFile, stat } from 'node:fs/promises'
import { extname, join } from 'node:path'

const SOURCE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx'])
const SKIP_DIRECTORIES = new Set([
  'node_modules', '.git', 'test', 'tests', 'docs', 'website', 'coverage', '__tests__', 'spec', 'specs',
])

function stripComments(source) {
  let output = ''
  let index = 0
  let quote = null
  while (index < source.length) {
    const char = source[index]
    const next = source[index + 1]
    if (quote !== null) {
      output += char
      if (char === '\\' && index + 1 < source.length) {
        output += next
        index += 2
        continue
      }
      if (char === quote) quote = null
      index += 1
      continue
    }
    if (char === '"' || char === "'" || char === '`') {
      quote = char
      output += char
      index += 1
      continue
    }
    if (char === '/' && next === '/') {
      index += 2
      while (index < source.length && source[index] !== '\n') index += 1
      continue
    }
    if (char === '/' && next === '*') {
      index += 2
      while (index < source.length && !(source[index] === '*' && source[index + 1] === '/')) index += 1
      index += 2
      continue
    }
    output += char
    index += 1
  }
  return output
}

export function extractToolNamesFromSource(source, knownTools) {
  const known = knownTools instanceof Set ? knownTools : new Set(knownTools ?? [])
  const code = stripComments(String(source))
  const found = new Set()
  const collect = pattern => {
    let match
    while ((match = pattern.exec(code)) !== null) {
      const window = code.slice(match.index, match.index + 900)
      const nameMatch = /\bname\s*:\s*(['"`])([^'"`]+)\1/.exec(window)
      if (nameMatch !== null && known.has(nameMatch[2])) found.add(nameMatch[2])
    }
  }
  collect(/tools\s*\.\s*register\s*\(/g)
  collect(/\bdefineTool\s*\(/g)
  return [...found]
}

function limit(value, fallback) {
  return Number.isFinite(value) && value > 0 ? Math.trunc(value) : fallback
}

export async function scanPackageTools(packageDir, knownTools, options = {}) {
  const known = knownTools instanceof Set ? knownTools : new Set(knownTools ?? [])
  const maxFiles = limit(options.maxFiles, 1200)
  const maxTotalBytes = limit(options.maxTotalBytes, 24 * 1024 * 1024)
  const maxFileBytes = limit(options.maxFileBytes, 8 * 1024 * 1024)
  const files = []
  let hitLimit = false

  async function walk(directory, depth) {
    if (hitLimit || depth > 20) return
    let entries
    try {
      entries = await readdir(directory, { withFileTypes: true })
    } catch {
      return
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue
      const fullPath = join(directory, entry.name)
      if (entry.isDirectory()) {
        if (SKIP_DIRECTORIES.has(entry.name)) continue
        await walk(fullPath, depth + 1)
        continue
      }
      if (!entry.isFile() || !SOURCE_EXTENSIONS.has(extname(entry.name))) continue
      if (/\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(entry.name)) continue
      if (files.length >= maxFiles) {
        hitLimit = true
        break
      }
      files.push(fullPath)
    }
  }

  await walk(packageDir, 0)
  const tools = new Set()
  let filesScanned = 0
  let bytesScanned = 0
  let truncated = hitLimit
  for (const file of files) {
    let size
    try {
      size = (await stat(file)).size
    } catch {
      continue
    }
    if (size > maxFileBytes || bytesScanned + size > maxTotalBytes) {
      truncated = true
      break
    }
    let content
    try {
      content = await readFile(file, 'utf8')
    } catch {
      continue
    }
    filesScanned += 1
    bytesScanned += Buffer.byteLength(content, 'utf8')
    for (const tool of extractToolNamesFromSource(content, known)) tools.add(tool)
  }
  return { tools: [...tools].sort(), filesScanned, bytesScanned, truncated }
}

export function mergeToolOwners(scannedByBundle, overrides = {}) {
  const entries = scannedByBundle instanceof Map
    ? [...scannedByBundle.entries()]
    : Array.isArray(scannedByBundle)
      ? scannedByBundle
      : Object.entries(scannedByBundle ?? {})
  const byTool = new Map()
  for (const [bundleName, tools] of entries) {
    if (typeof bundleName !== 'string' || !Array.isArray(tools)) continue
    for (const tool of tools) {
      if (typeof tool !== 'string' || tool.length === 0) continue
      const bundles = byTool.get(tool) ?? new Set()
      bundles.add(bundleName)
      byTool.set(tool, bundles)
    }
  }

  const owners = {}
  const ambiguous = []
  for (const [tool, bundles] of byTool) {
    if (bundles.size === 1) owners[tool] = [...bundles][0]
    else ambiguous.push(tool)
  }
  const explicit = overrides !== null && typeof overrides === 'object' && !Array.isArray(overrides) ? overrides : {}
  for (const [tool, bundleName] of Object.entries(explicit)) {
    if (typeof bundleName !== 'string') continue
    const key = tool.trim()
    const owner = bundleName.trim()
    if (key.length === 0 || owner.length === 0) continue
    owners[key] = owner
    const index = ambiguous.indexOf(key)
    if (index !== -1) ambiguous.splice(index, 1)
  }
  return { owners, ambiguous: ambiguous.sort() }
}
