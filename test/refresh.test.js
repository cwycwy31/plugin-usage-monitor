import test from 'node:test'
import assert from 'node:assert/strict'
import { RefreshCoalescer } from '../lib/refresh.js'

const tick = () => new Promise(resolve => setTimeout(resolve, 0))

test('triggers during a run queue exactly one rerun and current exposes the running promise', async () => {
  const resolvers = []
  const coalescer = new RefreshCoalescer(() => new Promise(resolve => { resolvers.push(resolve) }))
  assert.equal(coalescer.current, null)

  const first = coalescer.trigger()
  assert.equal(coalescer.current, first)
  assert.equal(resolvers.length, 1)

  const again = coalescer.trigger()
  coalescer.trigger()
  assert.equal(again, first)

  resolvers[0]()
  await tick()
  assert.equal(resolvers.length, 2)

  resolvers[1]()
  await first
  assert.equal(resolvers.length, 2)
  assert.equal(coalescer.current, null)

  const next = coalescer.trigger()
  assert.equal(resolvers.length, 3)
  resolvers[2]()
  await next
  assert.equal(coalescer.current, null)
})
