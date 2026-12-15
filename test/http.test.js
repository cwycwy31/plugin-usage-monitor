import test from 'node:test'
import assert from 'node:assert/strict'
import { createOverviewHandler, createResumeHandler, createToggleHandler } from '../lib/http.js'

function mockRequest(method, body) {
  return {
    method,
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
