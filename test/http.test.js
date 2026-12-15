import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createOverviewHandler,
  createResumeHandler,
  createToggleHandler,
  createIgnoreHandler,
  createUninstallHandler,
  createLlmFeedHandler,
  createLlmSettingsHandler,
  createLlmResumeHandler,
} from '../lib/http.js'

function mockRequest(method, body, url = '/') {
  return {
    method,
    url,
    async *[Symbol.asyncIterator]() {
      if (body !== undefined) yield Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))
    },
  }
}

function mockResponse() {
  const response = {
    statusCode: 200,
    headers: {},
    chunks: [],
    ended: false,
    setHeader(name, value) {
      response.headers[String(name).toLowerCase()] = value
    },
    end(chunk) {
      if (chunk !== undefined) response.chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
      response.ended = true
    },
  }
  Object.defineProperty(response, 'body', { get: () => Buffer.concat(response.chunks).toString('utf8') })
  Object.defineProperty(response, 'json', { get: () => JSON.parse(response.body) })
  return response
}

test('overview GET writes JSON and POST is rejected with 405', async () => {
  const handler = createOverviewHandler(async () => ({ hello: 'world' }))
  const ok = mockResponse()
  await handler(mockRequest('GET'), ok)
  assert.equal(ok.statusCode, 200)
  assert.match(ok.headers['content-type'], /^application\/json/)
  assert.deepEqual(ok.json, { hello: 'world' })
  assert.equal(ok.ended, true)

  const method = mockResponse()
  await handler(mockRequest('POST', {}), method)
  assert.equal(method.statusCode, 405)
  assert.equal(method.ended, true)
})

test('overview failure writes a JSON 500 without a stack', async () => {
  const handler = createOverviewHandler(async () => { throw new Error('secret stack') })
  const res = mockResponse()
  await handler(mockRequest('GET'), res)
  assert.equal(res.statusCode, 500)
  assert.deepEqual(res.json, { ok: false, error: 'overview_failed' })
  assert.equal(res.body.includes('secret stack'), false)
  assert.equal(res.ended, true)
})

test('resume rejects invalid JSON, missing fields, wrong methods, and oversized bodies', async () => {
  const monitor = { resume: () => true }
  const handler = createResumeHandler(monitor, () => {})
  for (const [method, body, status] of [
    ['GET', undefined, 405],
    ['POST', '{ broken', 400],
    ['POST', { sessionId: 's1' }, 400],
    ['POST', { sessionId: '', tool: 'x' }, 400],
    ['POST', 'x'.repeat(16 * 1024 + 1), 413],
  ]) {
    const res = mockResponse()
    await handler(mockRequest(method, body), res)
    assert.equal(res.statusCode, status, `${method} ${String(body).slice(0, 20)}`)
    assert.equal(res.ended, true)
  }
})

test('resume returns 404 for a missing brake and 200 on success', async () => {
  let called = 0
  let seen
  const missing = mockResponse()
  await createResumeHandler({ resume: () => false }, () => { called += 1 })(mockRequest('POST', { sessionId: 's1', tool: 'x' }), missing)
  assert.equal(missing.statusCode, 404)
  assert.deepEqual(missing.json, { ok: false, error: 'brake_not_found' })
  assert.equal(called, 0)

  const handler = createResumeHandler({ resume: (sessionId, tool) => { seen = { sessionId, tool }; return true } }, () => { called += 1 })
  const ok = mockResponse()
  await handler(mockRequest('POST', { sessionId: 's1', tool: 'x', extra: true }), ok)
  assert.equal(ok.statusCode, 200)
  assert.deepEqual(ok.json, { ok: true })
  assert.deepEqual(seen, { sessionId: 's1', tool: 'x' })
  assert.equal(called, 1)
  assert.match(ok.headers['content-type'], /^application\/json/)
})

test('toggle rejects bad methods and fields, then forwards a valid request', async () => {
  let seen
  const handler = createToggleHandler(async (name, enabled) => {
    seen = { name, enabled }
    return { application: 'applied', enabled }
  })
  for (const [method, body, status] of [
    ['GET', undefined, 405],
    ['POST', '{ broken', 400],
    ['POST', { name: '@test/a' }, 400],
    ['POST', { name: '', enabled: true }, 400],
    ['POST', { name: '@test/a', enabled: 'yes' }, 400],
  ]) {
    const res = mockResponse()
    await handler(mockRequest(method, body), res)
    assert.equal(res.statusCode, status)
    assert.equal(res.ended, true)
  }

  const ok = mockResponse()
  await handler(mockRequest('POST', { name: '@test/a', enabled: false }), ok)
  assert.equal(ok.statusCode, 200)
  assert.equal(ok.ended, true)
  assert.deepEqual(seen, { name: '@test/a', enabled: false })
  assert.deepEqual(ok.json, { ok: true, result: { application: 'applied', enabled: false } })
})

test('toggle turns a plugin manager failure into a JSON 500 without a stack', async () => {
  const handler = createToggleHandler(async () => { throw new Error('smoke stack') })
  const res = mockResponse()
  await handler(mockRequest('POST', { name: '@test/a', enabled: false }), res)
  assert.equal(res.statusCode, 500)
  assert.equal(res.json.ok, false)
  assert.equal(res.json.error, 'toggle_failed')
  assert.equal(res.body.includes('smoke stack'), false)
  assert.equal(res.ended, true)
})

test('ignore validates fields and forwards the ignored switch', async () => {
  const calls = []
  const handler = createIgnoreHandler(async (name, ignored) => {
    calls.push({ name, ignored })
  })
  for (const [method, body, status] of [
    ['GET', undefined, 405],
    ['POST', {}, 400],
    ['POST', { name: 'x' }, 400],
    ['POST', { name: 'x', ignored: 'yes' }, 400],
    ['POST', { name: '', ignored: true }, 400],
  ]) {
    const res = mockResponse()
    await handler(mockRequest(method, body), res)
    assert.equal(res.statusCode, status)
    assert.equal(res.ended, true)
  }
  assert.deepEqual(calls, [])
  const ok = mockResponse()
  await handler(mockRequest('POST', { name: '@test/a', ignored: true }), ok)
  assert.equal(ok.statusCode, 200)
  assert.deepEqual(ok.json, { ok: true })
  assert.deepEqual(calls, [{ name: '@test/a', ignored: true }])
})

test('ignore turns a state-update failure into a JSON 500 without a stack', async () => {
  const handler = createIgnoreHandler(async () => { throw new Error('smoke stack') })
  const res = mockResponse()
  await handler(mockRequest('POST', { name: '@test/a', ignored: true }), res)
  assert.equal(res.statusCode, 500)
  assert.deepEqual(res.json, { ok: false, error: 'ignore_failed' })
  assert.equal(res.body.includes('smoke stack'), false)
  assert.equal(res.ended, true)
})

test('uninstall validates fields and forwards removal result', async () => {
  const calls = []
  const handler = createUninstallHandler(async name => {
    calls.push(name)
    return { application: 'applied', target: name }
  })
  for (const [method, body, status] of [
    ['GET', undefined, 405],
    ['POST', {}, 400],
    ['POST', { name: '' }, 400],
    ['POST', { name: 3 }, 400],
  ]) {
    const res = mockResponse()
    await handler(mockRequest(method, body), res)
    assert.equal(res.statusCode, status)
    assert.equal(res.ended, true)
  }
  assert.deepEqual(calls, [])
  const ok = mockResponse()
  await handler(mockRequest('POST', { name: '@test/a' }), ok)
  assert.equal(ok.statusCode, 200)
  assert.deepEqual(ok.json, { ok: true, result: { application: 'applied', target: '@test/a' } })
  assert.deepEqual(calls, ['@test/a'])
})

test('uninstall turns a removal failure into a JSON 500 without a stack', async () => {
  const handler = createUninstallHandler(async () => { throw new Error('secret stack') })
  const res = mockResponse()
  await handler(mockRequest('POST', { name: '@test/a' }), res)
  assert.equal(res.statusCode, 500)
  assert.deepEqual(res.json, { ok: false, error: 'uninstall_failed' })
  assert.equal(res.body.includes('secret stack'), false)
  assert.equal(res.ended, true)
})

test('llm feed parses after and feedId and rejects invalid queries', async () => {
  const calls = []
  const handler = createLlmFeedHandler(async input => {
    calls.push(input)
    return { feedId: 'f', latestAlertId: 2, newCount: input.after === 1 ? 1 : 0, truncated: false, alerts: [] }
  })
  const baseline = mockResponse()
  await handler(mockRequest('GET', undefined, '/__plugin-usage/llm/feed'), baseline)
  assert.equal(baseline.statusCode, 200)
  assert.equal(baseline.json.feedId, 'f')
  assert.deepEqual(calls[0], { after: undefined, feedId: undefined })

  const resumed = mockResponse()
  await handler(mockRequest('GET', undefined, '/__plugin-usage/llm/feed?after=1&feedId=f'), resumed)
  assert.equal(resumed.statusCode, 200)
  assert.deepEqual(calls[1], { after: 1, feedId: 'f' })

  for (const url of ['/__plugin-usage/llm/feed?after=-1', '/__plugin-usage/llm/feed?after=x', '/__plugin-usage/llm/feed?after=1.5']) {
    const bad = mockResponse()
    await handler(mockRequest('GET', undefined, url), bad)
    assert.equal(bad.statusCode, 400)
    assert.equal(bad.json.ok, false)
  }
  assert.equal(calls.length, 2)

  const method = mockResponse()
  await handler(mockRequest('POST', {}), method)
  assert.equal(method.statusCode, 405)
})

test('llm feed turns feeder failures into a JSON 500 without a stack', async () => {
  const handler = createLlmFeedHandler(async () => { throw new Error('feed stack') })
  const res = mockResponse()
  await handler(mockRequest('GET', undefined, '/__plugin-usage/llm/feed'), res)
  assert.equal(res.statusCode, 500)
  assert.deepEqual(res.json, { ok: false, error: 'feed_failed' })
  assert.equal(res.body.includes('feed stack'), false)
})

test('llm settings validates and forwards the auto-pause switch', async () => {
  let seen
  const handler = createLlmSettingsHandler(async enabled => {
    seen = enabled
    return enabled
  })
  for (const [method, body, status] of [
    ['GET', undefined, 405],
    ['POST', '{ broken', 400],
    ['POST', { autoPause: 'yes' }, 400],
    ['POST', {}, 400],
  ]) {
    const res = mockResponse()
    await handler(mockRequest(method, body), res)
    assert.equal(res.statusCode, status)
  }
  const ok = mockResponse()
  await handler(mockRequest('POST', { autoPause: true }), ok)
  assert.equal(ok.statusCode, 200)
  assert.deepEqual(ok.json, { ok: true, autoPause: true })
  assert.equal(seen, true)
})

test('llm settings reports a failure without a stack', async () => {
  const handler = createLlmSettingsHandler(async () => { throw new Error('settings stack') })
  const res = mockResponse()
  await handler(mockRequest('POST', { autoPause: false }), res)
  assert.equal(res.statusCode, 500)
  assert.deepEqual(res.json, { ok: false, error: 'settings_failed' })
  assert.equal(res.body.includes('settings stack'), false)
})

test('llm resume validates input, returns 404 for a missing pause, and 200 when resumed', async () => {
  for (const [method, body, status] of [
    ['GET', undefined, 405],
    ['POST', '{ broken', 400],
    ['POST', {}, 400],
    ['POST', { sessionId: '' }, 400],
  ]) {
    const res = mockResponse()
    await createLlmResumeHandler(async () => true)(mockRequest(method, body), res)
    assert.equal(res.statusCode, status)
  }
  const missing = mockResponse()
  await createLlmResumeHandler(async () => false)(mockRequest('POST', { sessionId: 's1' }), missing)
  assert.equal(missing.statusCode, 404)
  assert.deepEqual(missing.json, { ok: false, error: 'llm_pause_not_found' })

  let seen
  const ok = mockResponse()
  await createLlmResumeHandler(async sessionId => { seen = sessionId; return true })(mockRequest('POST', { sessionId: 's1' }), ok)
  assert.equal(ok.statusCode, 200)
  assert.deepEqual(ok.json, { ok: true })
  assert.equal(seen, 's1')
})

test('llm resume reports a failure without a stack', async () => {
  const handler = createLlmResumeHandler(async () => { throw new Error('resume stack') })
  const res = mockResponse()
  await handler(mockRequest('POST', { sessionId: 's1' }), res)
  assert.equal(res.statusCode, 500)
  assert.deepEqual(res.json, { ok: false, error: 'llm_resume_failed' })
  assert.equal(res.body.includes('resume stack'), false)
})
