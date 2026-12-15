import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')

function dictionaryKeys(language) {
  const start = source.indexOf(`      ${language}: {`)
  assert.notEqual(start, -1, `${language} dictionary block missing`)
  const end = source.indexOf('\n      },', start)
  assert.notEqual(end, -1, `${language} dictionary block is not closed`)
  const block = source.slice(start, end)
  return new Set([...block.matchAll(/^ {8}([A-Za-z0-9_]+):/gm)].map(match => match[1]))
}

test('client zh/en dictionaries have identical keys', () => {
  assert.deepEqual([...dictionaryKeys('zh')].sort(), [...dictionaryKeys('en')].sort())
})

test('every literal t()/boundT() key exists in both dictionaries', () => {
  const zh = dictionaryKeys('zh')
  const en = dictionaryKeys('en')
  const used = new Set([...source.matchAll(/\b(?:t|boundT)\('([A-Za-z0-9_]+)'\)/g)].map(match => match[1]))
  for (const key of ['statusEnabled', 'statusDisabled', 'statusFailed', 'statusUnknown']) used.add(key)
  assert.deepEqual([...used].filter(key => !zh.has(key)), [])
  assert.deepEqual([...used].filter(key => !en.has(key)), [])
})
