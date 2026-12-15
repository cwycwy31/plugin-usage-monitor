import test from 'node:test'
import assert from 'node:assert/strict'
import { detectFeatureOverlaps } from '../lib/feature-overlaps.js'

test('feature overlap detection groups plugins with the same inferred capability', () => {
  const groups = detectFeatureOverlaps([
    { name: 'a', title: 'A', description: '远程访问和手机扫码', tools: [] },
    { name: 'b', title: 'B', description: '扫码配对远程访问', tools: [] },
    { name: 'c', title: 'C', description: '图片生成', tools: [] },
    { name: 'd', title: 'D', description: '游戏素材大师', tools: [] },
    { name: 'e', title: 'E', description: '普通用量统计', tools: [] },
  ])
  assert.deepEqual(groups.map(group => group.id), ['remote-access', 'image-generation'])
  assert.deepEqual(groups[0].plugins.map(plugin => plugin.name), ['a', 'b'])
  assert.deepEqual(groups[1].plugins.map(plugin => plugin.name), ['c', 'd'])
})

test('feature overlap detection ignores categories with only one plugin', () => {
  const groups = detectFeatureOverlaps([
    { name: 'a', title: 'A', description: '远程访问', tools: [] },
    { name: 'b', title: 'B', description: '多智能体团队', tools: [] },
  ])
  assert.deepEqual(groups, [])
})

test('feature overlap detection can use original English descriptions', () => {
  const originalDescriptions = new Map([
    ['a', 'Remote access through a secure tunnel'],
    ['b', 'Remote access for mobile clients'],
  ])
  const groups = detectFeatureOverlaps([
    { name: 'a', title: 'A', description: '', tools: [] },
    { name: 'b', title: 'B', description: '', tools: [] },
  ], { originalDescriptions })
  assert.deepEqual(groups.map(group => group.id), ['remote-access'])
  assert.deepEqual(groups[0].plugins.map(plugin => plugin.name), ['a', 'b'])
})
