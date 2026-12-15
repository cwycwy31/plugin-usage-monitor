import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeConfig } from '../lib/config.js'
import { createState } from '../lib/state.js'
import { buildPluginViews } from '../lib/views.js'
import {
  buildInventoryBundles,
  bundleScanPackageNames,
  packageNameOf,
  selectLlmCandidates,
} from '../lib/inventory.js'

test('packageNameOf handles scoped names, subpaths, and local or node specifiers', () => {
  assert.equal(packageNameOf('@scope/pkg/subpath'), '@scope/pkg')
  assert.equal(packageNameOf('plain/subpath'), 'plain')
  assert.equal(packageNameOf('./local'), undefined)
  assert.equal(packageNameOf('node:fs'), undefined)
  assert.equal(packageNameOf('@scope'), undefined)
})

test('selectLlmCandidates keeps enabled scanned plugins, excludes self, and caps the list', () => {
  const plugins = [
    { name: 'b', title: 'B', enabled: true },
    { name: 'a', title: 'A', enabled: true },
    { name: 'off', title: 'Off', enabled: false },
    { name: 'nope', title: 'Nope', enabled: true },
    { name: 'b', title: 'B duplicate', enabled: true },
    { name: 'plugin-usage-monitor', title: 'Monitor', enabled: true },
  ]
  const candidates = selectLlmCandidates(plugins, new Set(['a', 'b', 'off', 'plugin-usage-monitor']), {
    exclude: ['plugin-usage-monitor'],
    limit: 8,
  })
  assert.deepEqual(candidates, [
    { name: 'a', title: 'A', enabled: true },
    { name: 'b', title: 'B', enabled: true },
  ])
  assert.equal(selectLlmCandidates(plugins, new Set(['a']), { limit: 0 }).length, 1)
})

test('unclaimed failed, disabled, and pending rows become their own cards', () => {
  const claimed = {
    name: '@test/claimed',
    version: '1.0.0',
    installed: true,
    availability: 'profile',
    enabled: true,
    rows: [{ rowId: 'main', moduleName: '@test/claimed', entryId: 'e-claimed' }],
  }
  const plugins = [
    { entryId: 'e-claimed', moduleName: '@test/claimed', enabled: true, fiberPhase: 'active' },
    { entryId: 'e-fail', moduleName: '@test/fail', enabled: true, fiberPhase: 'failed', diagnostic: 'boom' },
    { entryId: 'e-off', moduleName: '@test/off', enabled: false, fiberPhase: null },
    { entryId: 'e-pending', moduleName: '@test/pending', enabled: true, fiberPhase: 'loading' },
    { entryId: 'e-missing', moduleName: '@test/missing', enabled: true, fiberPhase: 'active' },
  ]
  const hasPackage = name => ['@test/fail', '@test/off', '@test/pending'].includes(name)
  const bundles = buildInventoryBundles({
    allBundles: [claimed], shownBundles: [claimed], plugins, hasPackage,
  })
  assert.deepEqual(bundles.map(bundle => bundle.name).sort(), [
    '@test/claimed', '@test/fail', '@test/off', '@test/pending',
  ])
  assert.equal(bundles.filter(bundle => bundle.name === '@test/claimed').length, 1)

  const views = buildPluginViews({
    bundles,
    plugins,
    owners: {},
    toolNames: [],
    state: createState(1),
    config: normalizeConfig({}),
    now: 1,
  })
  const byName = Object.fromEntries(views.plugins.map(plugin => [plugin.name, plugin]))
  assert.equal(byName['@test/fail'].status, 'failed')
  assert.equal(byName['@test/fail'].verdict, 'failed')
  assert.ok(byName['@test/fail'].diagnostics.includes('boom'))
  assert.equal(byName['@test/fail'].rows[0].fiberPhase, 'failed')
  assert.equal(byName['@test/off'].status, 'disabled')
  assert.equal(byName['@test/off'].verdict, 'disabled')
  assert.equal(byName['@test/pending'].status, 'unknown')
  assert.equal(byName['@test/missing'], undefined)
})

test('bundle scan targets include row module packages', () => {
  const bundle = {
    name: '@test/bundle',
    rows: [
      { moduleName: '@test/bundle' },
      { moduleName: '@test/sidecar/tools' },
      { moduleName: '@test/other' },
      { moduleName: './local' },
    ],
  }
  assert.deepEqual(bundleScanPackageNames(bundle), ['@test/bundle', '@test/sidecar', '@test/other'])
})

test('bundle scan targets skip inactive rows when plugin state is supplied', () => {
  const bundle = {
    name: '@test/bundle',
    rows: [
      { entryId: 'on', moduleName: '@test/on' },
      { entryId: 'off', moduleName: '@test/off' },
      { entryId: 'failed', moduleName: '@test/failed' },
      { entryId: 'pending', moduleName: '@test/pending' },
    ],
  }
  const plugins = [
    { entryId: 'on', enabled: true, fiberPhase: 'active' },
    { entryId: 'off', enabled: false, fiberPhase: null },
    { entryId: 'failed', enabled: true, fiberPhase: 'failed' },
    { entryId: 'pending', enabled: true, fiberPhase: 'pending' },
  ]
  assert.deepEqual(bundleScanPackageNames(bundle, plugins), ['@test/bundle', '@test/on'])
})
