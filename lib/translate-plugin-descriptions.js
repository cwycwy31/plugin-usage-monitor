import {
  descriptionNeedsTranslation,
  isChineseText,
  rememberPluginTranslation,
} from './plugin-descriptions.js'

const ANONYMOUS_PROVIDERS = ['bing', 'google']

export async function translatePluginDescriptions({
  bundles = [],
  translator,
  timeoutMs = 8000,
  concurrency = 3,
} = {}) {
  if (translator === undefined || translator === null) return 0
  if (typeof translator.resolve !== 'function' || typeof translator.translate !== 'function') return 0

  const candidates = []
  const seen = new Set()
  for (const bundle of Array.isArray(bundles) ? bundles : []) {
    const text = typeof bundle?.description === 'string' ? bundle.description.trim() : ''
    if (text.length === 0 || seen.has(text) || !descriptionNeedsTranslation(bundle?.name, text)) continue
    seen.add(text)
    candidates.push(text)
  }
  if (candidates.length === 0) return 0

  const maxChars = Number(translator.maxTextChars)
  const eligible = Number.isFinite(maxChars) && maxChars > 0
    ? candidates.filter(text => text.length <= maxChars)
    : candidates
  if (eligible.length === 0) return 0

  const controller = new AbortController()
  const timeout = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null
  let translated = 0
  try {
    let next = 0
    const workers = Array.from(
      { length: Math.max(1, Math.min(concurrency, eligible.length)) },
      async () => {
        while (true) {
          const index = next
          next += 1
          const text = eligible[index]
          if (text === undefined) return
          for (const provider of ANONYMOUS_PROVIDERS) {
            if (controller.signal.aborted) return
            try {
              const spec = translator.resolve({
                text,
                targetLanguage: 'zh-CN',
                sourceLanguage: 'auto',
                provider,
              })
              const result = await translator.translate(spec, controller.signal)
              if (typeof result === 'string' && isChineseText(result)) {
                if (rememberPluginTranslation(text, result)) translated += 1
                break
              }
            } catch {
              // Try the other anonymous provider; otherwise keep the original English.
            }
          }
        }
      },
    )
    await Promise.all(workers)
  } finally {
    if (timeout !== null) clearTimeout(timeout)
  }
  return translated
}
