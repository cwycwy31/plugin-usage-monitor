import test from 'node:test'
import assert from 'node:assert/strict'
import {
  localizedPluginDescription,
  descriptionNeedsTranslation,
} from '../lib/plugin-descriptions.js'
import { translatePluginDescriptions } from '../lib/translate-plugin-descriptions.js'

test('automatically translates an unknown English description and caches it', async () => {
  const source = 'A plugin described for automatic translation testing.'
  const calls = []
  const translator = {
    resolve: request => ({ ...request }),
    translate: async spec => {
      calls.push(spec.provider)
      return '这是一个用于自动翻译测试的插件。'
    },
  }
  const translated = await translatePluginDescriptions({
    bundles: [
      { name: '@test/auto-english', description: source },
      { name: 'dsh-image-gen', description: 'Curated image-gen bundle' },
      { name: '@test/chinese', description: '本来就有中文说明' },
    ],
    translator,
    timeoutMs: 2000,
  })
  assert.equal(translated, 1)
  assert.deepEqual(calls, ['bing'])
  assert.equal(localizedPluginDescription('@test/auto-english', source), '这是一个用于自动翻译测试的插件。')
  assert.equal(descriptionNeedsTranslation('@test/auto-english', source), false)
  assert.match(localizedPluginDescription('dsh-image-gen', 'Curated image-gen bundle'), /图片生成/)
})

test('fails back to the original English description when translation is unavailable', async () => {
  const source = 'This description has no working translator.'
  const translator = {
    resolve: request => ({ ...request }),
    translate: async () => {
      throw new Error('translation provider unavailable')
    },
  }
  const translated = await translatePluginDescriptions({
    bundles: [{ name: '@test/failing-translation', description: source }],
    translator,
    timeoutMs: 2000,
  })
  assert.equal(translated, 0)
  assert.equal(localizedPluginDescription('@test/failing-translation', source), source)
  assert.notEqual(localizedPluginDescription('@test/failing-translation', source), '暂无中文说明。')
})
