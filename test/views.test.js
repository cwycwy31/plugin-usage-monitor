import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeConfig } from '../lib/config.js'
import { createState, recordCall } from '../lib/state.js'
import { buildPluginViews } from '../lib/views.js'

const config = normalizeConfig({})

function makeBundle(name, overrides = {}) {
  return {
    name,
    version: '1.0.0',
    installed: true,
    availability: 'profile',
    enabled: true,
    official: false,
    rows: [{ rowId: 'main', moduleName: name, entryId: `${name}#main` }],
    meta: { title: name },
    ...overrides,
  }
}

function makePlugin(bundleName, overrides = {}) {
  return { entryId: `${bundleName}#main`, moduleName: bundleName, enabled: true, fiberPhase: 'active', ...overrides }
}

function viewOf(result, name) {
  return result.plugins.find(plugin => plugin.name === name)
}

test('a failed row makes the bundle failed and keeps the diagnostic', () => {
  const bundle = makeBundle('@test/a')
  const result = buildPluginViews({
    bundles: [bundle],
    plugins: [makePlugin('@test/a', { fiberPhase: 'failed', diagnostic: 'boom' })],
    owners: { alpha: '@test/a' },
    toolNames: ['alpha'],
    state: createState(1),
    config,
    now: 1,
  })
  const view = viewOf(result, '@test/a')
  assert.equal(view.status, 'failed')
  assert.equal(view.verdict, 'failed')
  assert.ok(view.diagnostics.includes('boom'))
  assert.equal(view.rows[0].fiberPhase, 'failed')
  assert.deepEqual(view.issues, [{ kind: 'row_failed', moduleName: '@test/a', diagnostic: 'boom' }])
})

test('bundle errors expose their code and fail the bundle', () => {
  const incompatible = {
    name: '@test/a',
    version: '1.0.0',
    runtimeVersion: '0.3.0',
    requirements: { 'engines.dsh': '>=0.2.1-rc.1 <0.3.0-0' },
  }
  const bundle = makeBundle('@test/a', {
    rows: [],
    error: { code: 'incompatible-version', incompatible: [incompatible] },
  })
  const result = buildPluginViews({
    bundles: [bundle],
    plugins: [],
    owners: {},
    toolNames: [],
    state: createState(1),
    config,
    now: 1,
  })
  assert.equal(result.plugins[0].status, 'failed')
  assert.equal(result.plugins[0].verdict, 'failed')
  assert.equal(result.plugins[0].errorCode, 'incompatible-version')
  assert.deepEqual(result.plugins[0].issues, [{ kind: 'incompatible', entries: [incompatible] }])
})

test('disabled bundles are never counted as unused', () => {
  const bundle = makeBundle('@test/a', { enabled: false })
  const result = buildPluginViews({
    bundles: [bundle],
    plugins: [makePlugin('@test/a', { enabled: false, fiberPhase: null })],
    owners: { alpha: '@test/a' },
    toolNames: ['alpha'],
    state: createState(1),
    config,
    now: 1,
  })
  const view = viewOf(result, '@test/a')
  assert.equal(view.status, 'disabled')
  assert.equal(view.verdict, 'disabled')
  assert.equal(result.summary.unused, 0)
})

test('zero calls gives unused, one call gives used', () => {
  const bundle = makeBundle('@test/a')
  const state = createState(100)
  const args = {
    bundles: [bundle],
    plugins: [makePlugin('@test/a')],
    owners: { alpha: '@test/a' },
    toolNames: ['alpha'],
    state,
    config,
    now: 100,
  }
  assert.equal(buildPluginViews(args).plugins[0].verdict, 'unused')
  recordCall(state, { tool: 'alpha', at: 101, durationMs: 4, error: false })
  const used = buildPluginViews(args).plugins[0]
  assert.equal(used.verdict, 'used')
  assert.equal(used.calls, 1)
  assert.equal(used.avgMs, 4)
  assert.equal(used.tools[0].name, 'alpha')
})

test('a bundle with no attributed tools is unknown, not unused', () => {
  const state = createState(100)
  recordCall(state, { tool: 'alpha', at: 101, durationMs: 2, error: false })
  const result = buildPluginViews({
    bundles: [makeBundle('@test/a')],
    plugins: [makePlugin('@test/a')],
    owners: {},
    toolNames: ['alpha'],
    state,
    config,
    now: 101,
  })
  assert.equal(result.plugins[0].verdict, 'unknown')
  assert.equal(result.summary.unused, 0)
  assert.equal(result.unattributedTools[0].name, 'alpha')
  assert.equal(result.unattributedTools[0].calls, 1)
})

test('a bundle known to have no tool registrations is no_tools, not unknown', () => {
  const bundle = makeBundle('@test/a', { toolCapable: false })
  const result = buildPluginViews({
    bundles: [bundle],
    plugins: [makePlugin('@test/a')],
    owners: {},
    toolNames: [],
    state: createState(1),
    config,
    now: 1,
  })
  assert.equal(result.plugins[0].verdict, 'no_tools')
  assert.equal(result.summary.noTools, 1)
  assert.equal(result.summary.unknown, 0)
  assert.equal(result.summary.unused, 0)
})

test('attributed tools get usage or zeros, non-current tools are omitted', () => {
  const state = createState(100)
  recordCall(state, { tool: 'alpha', at: 101, durationMs: 6, error: true })
  const result = buildPluginViews({
    bundles: [makeBundle('@test/a')],
    plugins: [makePlugin('@test/a')],
    owners: { alpha: '@test/a', beta: '@test/a', gamma: 'missing-bundle' },
    toolNames: ['alpha', 'beta', 'gamma'], // 'ghost' is not currently registered
    state,
    config,
    now: 101,
  })
  const view = viewOf(result, '@test/a')
  assert.deepEqual(view.tools.map(tool => tool.name), ['alpha', 'beta'])
  assert.equal(view.tools[0].calls, 1)
  assert.equal(view.tools[0].errors, 1)
  assert.equal(view.tools[1].calls, 0)
  assert.equal(view.tools[1].avgMs, 0)
  assert.deepEqual(result.unattributedTools.map(tool => tool.name), ['gamma'])
  assert.equal(result.summary.unused, 0)
})

test('recent health uses only the last 20 entries', () => {
  const state = createState(1)
  state.tools.alpha = {
    calls: 25, errors: 5, totalMs: 25, maxMs: 1, lastUsedAt: 25, lastErrorAt: 5, days: {},
    recent: Array.from({ length: 25 }, (_, i) => ({ at: i + 1, ok: i >= 5, ms: 1 })),
  }
  const result = buildPluginViews({
    bundles: [makeBundle('@test/a')],
    plugins: [makePlugin('@test/a')],
    owners: { alpha: '@test/a' },
    toolNames: ['alpha'],
    state,
    config,
    now: 25,
  })
  const view = viewOf(result, '@test/a')
  assert.equal(view.tools[0].recentCalls, 20)
  assert.equal(view.tools[0].recentErrors, 0)
  assert.equal(view.tools[0].highErrors, false)
  assert.equal(view.suspicious, false)
})

test('high recent error rate and slow calls both flag a suspicious bundle', () => {
  const state = createState(1000)
  for (let i = 0; i < 20; i++) recordCall(state, { tool: 'alpha', at: 1000 + i, durationMs: 1, error: i < 8 })
  const result = buildPluginViews({
    bundles: [makeBundle('@test/a')],
    plugins: [makePlugin('@test/a')],
    owners: { alpha: '@test/a' },
    toolNames: ['alpha'],
    state,
    config,
    now: 1020,
  })
  assert.equal(result.plugins[0].tools[0].highErrors, true)
  assert.equal(result.plugins[0].suspicious, true)
  assert.equal(result.summary.suspicious, 1)
  assert.ok(result.plugins[0].issues.some(issue =>
    issue.kind === 'tool_high_errors'
    && issue.tool === 'alpha'
    && issue.recentCalls === 20
    && issue.recentErrors === 8
    && issue.threshold === 30))

  const slowState = createState(1000)
  recordCall(slowState, { tool: 'alpha', at: 1000, durationMs: 10001, error: false })
  const slow = buildPluginViews({
    bundles: [makeBundle('@test/a')],
    plugins: [makePlugin('@test/a')],
    owners: { alpha: '@test/a' },
    toolNames: ['alpha'],
    state: slowState,
    config,
    now: 1000,
  })
  assert.equal(slow.plugins[0].tools[0].slow, true)
  assert.equal(slow.summary.suspicious, 1)
  assert.ok(slow.plugins[0].issues.some(issue =>
    issue.kind === 'tool_slow'
    && issue.tool === 'alpha'
    && issue.maxMs === 10001
    && issue.threshold === 10000))
})

test('historical tools keep their calls under the owning bundle', () => {
  const state = createState(100)
  recordCall(state, { tool: 'retired', at: 101, durationMs: 5, error: false })
  const result = buildPluginViews({
    bundles: [makeBundle('@test/a')],
    plugins: [makePlugin('@test/a')],
    owners: { alpha: '@test/a', retired: '@test/a' },
    toolNames: ['alpha'],
    state,
    config,
    now: 101,
  })
  const view = viewOf(result, '@test/a')
  assert.deepEqual(view.tools.map(tool => tool.name), ['alpha', 'retired'])
  assert.equal(view.calls, 1)
  assert.equal(view.verdict, 'used')
  assert.equal(view.tools.find(tool => tool.name === 'retired').current, false)
})

test('historical unattributed tools stay visible', () => {
  const state = createState(100)
  recordCall(state, { tool: 'orphan', at: 101, durationMs: 5, error: false })
  const result = buildPluginViews({
    bundles: [makeBundle('@test/a')],
    plugins: [makePlugin('@test/a')],
    owners: {},
    toolNames: [],
    state,
    config,
    now: 101,
  })
  assert.deepEqual(result.unattributedTools.map(tool => tool.name), ['orphan'])
  assert.equal(result.unattributedTools[0].calls, 1)
  assert.equal(result.unattributedTools[0].current, false)
})

test('usage leaderboard ranks plugins by attributed tool calls and skips zero-call plugins', () => {
  const state = createState(1000)
  recordCall(state, { tool: 'alpha', at: 1001, durationMs: 1, error: false })
  recordCall(state, { tool: 'alpha', at: 1002, durationMs: 1, error: false })
  recordCall(state, { tool: 'alpha', at: 1003, durationMs: 1, error: true })
  recordCall(state, { tool: 'beta', at: 1004, durationMs: 1, error: false })
  const result = buildPluginViews({
    bundles: [makeBundle('@test/a'), makeBundle('@test/b'), makeBundle('@test/c')],
    plugins: [makePlugin('@test/a'), makePlugin('@test/b'), makePlugin('@test/c')],
    owners: { alpha: '@test/a', beta: '@test/b', gamma: '@test/c' },
    toolNames: ['alpha', 'beta', 'gamma'],
    state,
    config,
    now: 1005,
  })
  assert.deepEqual(result.usageLeaderboard, [
    { name: '@test/a', title: '@test/a', calls: 3 },
    { name: '@test/b', title: '@test/b', calls: 1 },
  ])
})

test('plugin card descriptions prefer known Chinese summaries and keep untranslated English', () => {
  const result = buildPluginViews({
    bundles: [
      makeBundle('dsh-image-gen', { description: 'Bring ChatGPT-like image generation to DeepSeek Harness.' }),
      makeBundle('@test/english', { description: 'A plugin described only in English.' }),
      makeBundle('@test/chinese', { description: '本来就有中文说明' }),
    ],
    plugins: [],
    owners: {},
    toolNames: [],
    state: createState(1),
    config,
    now: 1,
  })
  assert.match(viewOf(result, 'dsh-image-gen').description, /图片生成/)
  assert.equal(viewOf(result, '@test/english').description, 'A plugin described only in English.')
  assert.equal(viewOf(result, '@test/chinese').description, '本来就有中文说明')
})

test('ignored suspicious plugins are excluded from the suspicious summary count', () => {
  const state = createState(1000)
  for (let i = 0; i < 5; i += 1) {
    recordCall(state, { tool: 'alpha', at: 1000 + i, durationMs: 1, error: true })
  }
  const base = {
    bundles: [makeBundle('@test/a')],
    plugins: [makePlugin('@test/a')],
    owners: { alpha: '@test/a' },
    toolNames: ['alpha'],
    state,
    config,
    now: 1006,
  }
  const active = buildPluginViews(base)
  const ignored = buildPluginViews({ ...base, ignoredSuspiciousPlugins: ['@test/a'] })
  assert.equal(viewOf(active, '@test/a').suspicious, true)
  assert.equal(viewOf(active, '@test/a').ignored, false)
  assert.equal(active.summary.suspicious, 1)
  assert.equal(viewOf(ignored, '@test/a').suspicious, true)
  assert.equal(viewOf(ignored, '@test/a').ignored, true)
  assert.equal(ignored.summary.suspicious, 0)
})

test('plugin views include detected feature overlap groups', () => {
  const result = buildPluginViews({
    bundles: [makeBundle('dsh-image-gen'), makeBundle('dsh-game-material-master')],
    plugins: [],
    owners: {},
    toolNames: [],
    state: createState(1),
    config,
    now: 1,
  })
  assert.deepEqual(result.featureOverlaps.map(group => group.id), ['image-generation'])
  assert.deepEqual(result.featureOverlaps[0].plugins.map(plugin => plugin.name), [
    'dsh-image-gen',
    'dsh-game-material-master',
  ])
})

test('plugin views expose whether the plugin manager can remove the bundle', () => {
  const result = buildPluginViews({
    bundles: [
      makeBundle('@test/removable', { removable: true }),
      makeBundle('@test/protected'),
    ],
    plugins: [],
    owners: {},
    toolNames: [],
    state: createState(1),
    config,
    now: 1,
  })
  assert.equal(viewOf(result, '@test/removable').removable, true)
  assert.equal(viewOf(result, '@test/protected').removable, false)
})
