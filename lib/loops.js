import { createHash } from 'node:crypto'

function normalized(value, seen) {
  if (value === null) return null
  if (typeof value !== 'object') {
    if (typeof value === 'bigint') return value.toString()
    if (typeof value === 'number' && !Number.isFinite(value)) return null
    if (typeof value === 'undefined' || typeof value === 'function' || typeof value === 'symbol') return undefined
    return value
  }
  if (seen.has(value)) return '[Circular]'
  seen.add(value)
  if (Array.isArray(value)) return value.map(item => {
    const next = normalized(item, seen)
    return next === undefined ? null : next
  })
  const output = {}
  for (const key of Object.keys(value).sort()) {
    const next = normalized(value[key], seen)
    if (next !== undefined) output[key] = next
  }
  return output
}

export function stableStringify(value) {
  try {
    const result = JSON.stringify(normalized(value, new WeakSet()))
    return result === undefined ? 'undefined' : result
  } catch {
    return String(value)
  }
}

export function digest(value) {
  return createHash('sha256').update(stableStringify(value)).digest('hex').slice(0, 16)
}

export class LoopTracker {
  constructor({ maxEntries = 1000 } = {}) {
    this.maxEntries = maxEntries
    this.entries = new Map()
  }

  observe({ sessionId, tool, args, result, error, errorLimit, repeatLimit }) {
    if (typeof sessionId !== 'string' || sessionId.length === 0) {
      return { trigger: null, consecutiveErrors: 0, identicalRepeats: 0 }
    }
    const key = `${sessionId}\0${tool}`
    const entry = this.entries.get(key) ?? {
      consecutiveErrors: 0,
      identicalRepeats: 0,
      signature: undefined,
      resultDigest: undefined,
    }
    this.entries.delete(key)

    entry.consecutiveErrors = error ? entry.consecutiveErrors + 1 : 0
    const signature = digest(args)
    const resultDigest = digest(result)
    if (entry.signature === signature && entry.resultDigest === resultDigest) {
      entry.identicalRepeats += 1
    } else {
      entry.signature = signature
      entry.resultDigest = resultDigest
      entry.identicalRepeats = 1
    }

    let trigger = null
    if (entry.consecutiveErrors >= errorLimit) trigger = 'consecutive_errors'
    else if (entry.identicalRepeats >= repeatLimit) trigger = 'identical_repeats'

    this.entries.set(key, entry)
    while (this.entries.size > this.maxEntries) {
      this.entries.delete(this.entries.keys().next().value)
    }
    return {
      trigger,
      consecutiveErrors: entry.consecutiveErrors,
      identicalRepeats: entry.identicalRepeats,
    }
  }

  forgetSession(sessionId) {
    const prefix = `${sessionId}\0`
    for (const key of this.entries.keys()) {
      if (key.startsWith(prefix)) this.entries.delete(key)
    }
  }

  clear(sessionId, tool) {
    if (sessionId !== undefined && tool !== undefined) {
      this.entries.delete(`${sessionId}\0${tool}`)
    } else if (sessionId !== undefined) {
      this.forgetSession(sessionId)
    } else {
      this.entries.clear()
    }
  }
}
