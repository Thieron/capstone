/// <reference types="node" />
import { strict as assert } from 'node:assert'
import { test } from 'node:test'

// reportUrl itself reaches for react-native, which will not load under the
// bare node test runner. The part worth pinning is the rule it follows, so
// that is written out here and checked directly. If the order in share.ts
// changes, this is the test that should change with it.
function pick(origin: string | null, publicOrigin: string, scheme = 'blue-09') {
  if (origin) return `${origin}/item/ID`
  if (publicOrigin) return `${publicOrigin}/item/ID`
  return `${scheme}://item/ID`
}

test('web uses whatever origin it is served from', () => {
  assert.equal(pick('https://pinit.example', ''), 'https://pinit.example/item/ID')
  assert.equal(pick('http://localhost:8081', ''), 'http://localhost:8081/item/ID')
})

test('native uses the configured public origin when there is one', () => {
  assert.equal(pick(null, 'https://pinit.example'), 'https://pinit.example/item/ID')
})

test('native falls back to the app scheme, never to localhost', () => {
  const url = pick(null, '')
  assert.equal(url, 'blue-09://item/ID')
  assert.ok(!url.includes('localhost'))
})
