/// <reference types="node" />
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { normaliseHandle, parseHandle, venmoChargeUrl, venmoPayUrl } from './venmo.ts'

test('accepts a plain handle', () => {
  assert.deepEqual(parseHandle('matthew-vu'), { handle: 'matthew-vu', error: null })
})

test('strips the @ people type out of habit', () => {
  assert.equal(normaliseHandle('@matthew-vu'), 'matthew-vu')
})

test('strips a pasted profile URL', () => {
  assert.equal(normaliseHandle('https://venmo.com/u/matthew-vu'), 'matthew-vu')
  assert.equal(normaliseHandle('venmo.com/matthew-vu?txn=pay'), 'matthew-vu')
})

test('empty is not an error, it is just absent', () => {
  assert.deepEqual(parseHandle('   '), { handle: null, error: null })
})

test('rejects a handle that is too short', () => {
  assert.ok(parseHandle('abc').error)
})

test('rejects characters Venmo does not allow', () => {
  assert.ok(parseHandle('matthew vu').error)
  assert.ok(parseHandle('matthew.vu').error)
})

test('builds a charge link with dollars and a note', () => {
  const url = venmoChargeUrl('matthew-vu', 2500, 'Navy Hydro Flask')
  assert.ok(url.startsWith('https://venmo.com/matthew-vu?'))
  assert.ok(url.includes('txn=charge'))
  assert.ok(url.includes('amount=25.00'))
  assert.ok(url.includes('note=PinIt%20reward%20for%20Navy%20Hydro%20Flask'))
})

test('cents that are not whole dollars survive the round trip', () => {
  assert.ok(venmoChargeUrl('abcde', 150, 'Keys').includes('amount=1.50'))
})

test('the pay link differs from the charge link only in direction', () => {
  const pay = venmoPayUrl('matthew-vu', 2500, 'Beanie')
  const charge = venmoChargeUrl('matthew-vu', 2500, 'Beanie')
  assert.ok(pay.includes('txn=pay'))
  assert.ok(charge.includes('txn=charge'))
  assert.equal(pay.replace('txn=pay', 'txn=charge'), charge)
})
