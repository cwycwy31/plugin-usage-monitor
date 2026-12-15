const JSON_LIMIT_BYTES = 16 * 1024

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(payload))
}

export function createOverviewHandler(getOverview) {
  return async (req, res) => {
    if (req.method !== 'GET') {
      sendJson(res, 405, { ok: false, error: 'method_not_allowed' })
      return
    }
    let overview
    try {
      overview = await getOverview()
    } catch {
      sendJson(res, 500, { ok: false, error: 'overview_failed' })
      return
    }
    sendJson(res, 200, overview)
  }
}

async function readJsonBody(req) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buffer.length
    if (total > JSON_LIMIT_BYTES) {
      const error = new Error('body too large')
      error.code = 'BODY_TOO_LARGE'
      throw error
    }
    chunks.push(buffer)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    const error = new Error('invalid JSON')
    error.code = 'INVALID_JSON'
    throw error
  }
}

export function createResumeHandler(monitor, onResumed = () => {}) {
  return async (req, res) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'method_not_allowed' })
      return
    }
    let body
    try {
      body = await readJsonBody(req)
    } catch (error) {
      if (error?.code === 'BODY_TOO_LARGE') sendJson(res, 413, { ok: false, error: 'payload_too_large' })
      else sendJson(res, 400, { ok: false, error: 'invalid_json' })
      return
    }
    if (
      body === null || typeof body !== 'object' || Array.isArray(body)
      || typeof body.sessionId !== 'string' || body.sessionId.length === 0
      || typeof body.tool !== 'string' || body.tool.length === 0
    ) {
      sendJson(res, 400, { ok: false, error: 'invalid_fields' })
      return
    }
    let resumed
    try {
      resumed = monitor.resume(body.sessionId, body.tool)
    } catch {
      sendJson(res, 500, { ok: false, error: 'resume_failed' })
      return
    }
    if (!resumed) {
      sendJson(res, 404, { ok: false, error: 'brake_not_found' })
      return
    }
    try {
      await onResumed()
    } catch {
      // The brake is already gone; persistence/refresh failures must not report a failure to resume.
    }
    sendJson(res, 200, { ok: true })
  }
}

export function createToggleHandler(toggleBundle) {
  return async (req, res) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'method_not_allowed' })
      return
    }
    let body
    try {
      body = await readJsonBody(req)
    } catch (error) {
      if (error?.code === 'BODY_TOO_LARGE') sendJson(res, 413, { ok: false, error: 'payload_too_large' })
      else sendJson(res, 400, { ok: false, error: 'invalid_json' })
      return
    }
    if (
      body === null || typeof body !== 'object' || Array.isArray(body)
      || typeof body.name !== 'string' || body.name.length === 0
      || typeof body.enabled !== 'boolean'
    ) {
      sendJson(res, 400, { ok: false, error: 'invalid_fields' })
      return
    }
    let result
    try {
      result = await toggleBundle(body.name, body.enabled)
    } catch {
      sendJson(res, 500, { ok: false, error: 'toggle_failed' })
      return
    }
    sendJson(res, 200, { ok: true, result })
  }
}

export function createIgnoreHandler(setIgnored) {
  return async (req, res) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'method_not_allowed' })
      return
    }
    let body
    try {
      body = await readJsonBody(req)
    } catch (error) {
      if (error?.code === 'BODY_TOO_LARGE') sendJson(res, 413, { ok: false, error: 'payload_too_large' })
      else sendJson(res, 400, { ok: false, error: 'invalid_json' })
      return
    }
    if (
      body === null || typeof body !== 'object' || Array.isArray(body)
      || typeof body.name !== 'string' || body.name.length === 0
      || typeof body.ignored !== 'boolean'
    ) {
      sendJson(res, 400, { ok: false, error: 'invalid_fields' })
      return
    }
    try {
      await setIgnored(body.name, body.ignored)
    } catch {
      sendJson(res, 500, { ok: false, error: 'ignore_failed' })
      return
    }
    sendJson(res, 200, { ok: true })
  }
}

export function createUninstallHandler(uninstallBundle) {
  return async (req, res) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'method_not_allowed' })
      return
    }
    let body
    try {
      body = await readJsonBody(req)
    } catch (error) {
      if (error?.code === 'BODY_TOO_LARGE') sendJson(res, 413, { ok: false, error: 'payload_too_large' })
      else sendJson(res, 400, { ok: false, error: 'invalid_json' })
      return
    }
    if (
      body === null || typeof body !== 'object' || Array.isArray(body)
      || typeof body.name !== 'string' || body.name.length === 0
    ) {
      sendJson(res, 400, { ok: false, error: 'invalid_fields' })
      return
    }
    let result
    try {
      result = await uninstallBundle(body.name)
    } catch {
      sendJson(res, 500, { ok: false, error: 'uninstall_failed' })
      return
    }
    sendJson(res, 200, { ok: true, result })
  }
}

export function createLlmFeedHandler(feed) {
  return async (req, res) => {
    if (req.method !== 'GET') {
      sendJson(res, 405, { ok: false, error: 'method_not_allowed' })
      return
    }
    let url
    try {
      url = new URL(req.url ?? '/', 'http://localhost')
    } catch {
      sendJson(res, 400, { ok: false, error: 'invalid_query' })
      return
    }
    const rawAfter = url.searchParams.get('after')
    let after
    if (rawAfter !== null) {
      if (!/^\d+$/.test(rawAfter) || !Number.isSafeInteger(Number(rawAfter))) {
        sendJson(res, 400, { ok: false, error: 'invalid_after' })
        return
      }
      after = Number(rawAfter)
    }
    const feedId = url.searchParams.has('feedId') ? url.searchParams.get('feedId') : undefined
    let result
    try {
      result = await feed({ after, feedId })
    } catch {
      sendJson(res, 500, { ok: false, error: 'feed_failed' })
      return
    }
    sendJson(res, 200, result)
  }
}

export function createLlmSettingsHandler(setAutoPause) {
  return async (req, res) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'method_not_allowed' })
      return
    }
    let body
    try {
      body = await readJsonBody(req)
    } catch (error) {
      if (error?.code === 'BODY_TOO_LARGE') sendJson(res, 413, { ok: false, error: 'payload_too_large' })
      else sendJson(res, 400, { ok: false, error: 'invalid_json' })
      return
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body) || typeof body.autoPause !== 'boolean') {
      sendJson(res, 400, { ok: false, error: 'invalid_fields' })
      return
    }
    let enabled
    try {
      enabled = await setAutoPause(body.autoPause)
    } catch {
      sendJson(res, 500, { ok: false, error: 'settings_failed' })
      return
    }
    sendJson(res, 200, { ok: true, autoPause: enabled === true })
  }
}

export function createLlmResumeHandler(resumeSession) {
  return async (req, res) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'method_not_allowed' })
      return
    }
    let body
    try {
      body = await readJsonBody(req)
    } catch (error) {
      if (error?.code === 'BODY_TOO_LARGE') sendJson(res, 413, { ok: false, error: 'payload_too_large' })
      else sendJson(res, 400, { ok: false, error: 'invalid_json' })
      return
    }
    if (
      body === null || typeof body !== 'object' || Array.isArray(body)
      || typeof body.sessionId !== 'string' || body.sessionId.length === 0
    ) {
      sendJson(res, 400, { ok: false, error: 'invalid_fields' })
      return
    }
    let resumed
    try {
      resumed = await resumeSession(body.sessionId)
    } catch {
      sendJson(res, 500, { ok: false, error: 'llm_resume_failed' })
      return
    }
    if (!resumed) {
      sendJson(res, 404, { ok: false, error: 'llm_pause_not_found' })
      return
    }
    sendJson(res, 200, { ok: true })
  }
}
