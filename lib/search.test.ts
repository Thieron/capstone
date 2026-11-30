/// <reference types="node" />
import test from 'node:test'
import assert from 'node:assert/strict'
import { searchReports, searchTerms } from './search.ts'
import type { Report } from '../context/ReportsContext'

// Tests for the feed and map search matcher.
//
// AI Citation
// AI Use: Written with Claude on 2026-11-30.
//
// Run with `npm test`. No test framework is installed on purpose. This uses
// node:test, which ships with Node, so the suite adds no dependency to an
// app that has to keep building for three other people.
//
// Only pure logic is covered. Anything that needs a screen, a database or a
// signed-in account is still checked by hand, and this file does not pretend
// otherwise.

const report = (id: string, fields: Partial<Report>): Report => ({
  id,
  ownerId: 'owner-' + id,
  ownerName: '',
  returnLocation: null,
  droppedOffBy: null,
  title: '',
  description: '',
  location: '',
  latitude: null,
  longitude: null,
  building: null,
  floor: null,
  room: null,
  imageUri: null,
  createdAt: new Date('2026-11-30T00:00:00Z'),
  expiresAt: new Date('2026-12-01T00:00:00Z'),
  status: 'active',
  searchRadius: 150,
  visibility: 'public',
  ...fields,
} as Report)

const reports: Report[] = [
  report('jacket', {
    title: 'North Face jacket',
    description: 'navy blue, left on a chair',
    location: 'Clemons Library',
  }),
  report('bottle', {
    title: 'Blue water bottle',
    description: 'Hydro Flask',
    location: 'Newcomb Hall',
    building: 'Newcomb',
  }),
  report('airpods', {
    title: 'AirPods Pro',
    description: 'white case',
    location: 'Rice Hall',
    building: 'Rice',
    room: '130',
  }),
  report('keys', {
    title: 'Keys',
    description: 'on a blue lanyard',
    location: 'The Lawn',
    ownerName: 'Jacqueline Dart',
  }),
  report('notebook', { title: 'Café notebook', description: 'moleskine', location: 'Shannon' }),
]

const ids = (query: string) => searchReports(reports, query).map((r) => r.id)

test('splits a query into normalised terms', () => {
  assert.deepEqual(searchTerms(' Blue  Jacket '), ['blue', 'jacket'])
  assert.deepEqual(searchTerms('   '), [])
})

test('matches terms spread across different fields', () => {
  // "blue" is only in the description, "jacket" only in the title.
  assert.deepEqual(ids('blue jacket'), ['jacket'])
})

test('requires every term, so a second word narrows', () => {
  assert.deepEqual(ids('blue airpods'), [])
})

test('ranks a title hit above a description hit', () => {
  assert.deepEqual(ids('blue'), ['bottle', 'jacket', 'keys'])
})

test('ignores case and accents', () => {
  assert.deepEqual(ids('CAFE'), ['notebook'])
  assert.deepEqual(ids('café'), ['notebook'])
})

test('searches the poster name', () => {
  assert.deepEqual(ids('jacqueline'), ['keys'])
})

test('searches building and room together', () => {
  assert.deepEqual(ids('rice 130'), ['airpods'])
})

test('an empty or blank query returns everything, in the given order', () => {
  assert.deepEqual(ids(''), ['jacket', 'bottle', 'airpods', 'keys', 'notebook'])
  assert.deepEqual(ids('   '), ['jacket', 'bottle', 'airpods', 'keys', 'notebook'])
})

test('collapses repeated whitespace between terms', () => {
  assert.deepEqual(ids('  blue    jacket '), ['jacket'])
})

test('returns nothing when a term matches nowhere', () => {
  assert.deepEqual(ids('bicycle'), [])
})

test('does not mutate the array it was given', () => {
  const before = reports.map((r) => r.id)
  searchReports(reports, 'blue')
  assert.deepEqual(reports.map((r) => r.id), before)
})
