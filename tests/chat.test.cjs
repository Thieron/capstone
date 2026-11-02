const { test } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const vm = require('node:vm')
const exportsForTest = {}
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/chat.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: exportsForTest })
const { mergeMessages } = exportsForTest
const message = (id, time) => ({ id, created_at: time, body: id })
test('realtime, send response and reconnect history converge without duplicates', () => {
  const first = message('a', '2026-10-26T10:00:00Z')
  const second = message('b', '2026-10-26T10:01:00Z')
  const live = mergeMessages([second], [first, second])
  assert.equal(live.length, 2)
  assert.equal(live[0].id, 'a')
  assert.equal(mergeMessages(live, [second]).length, 2)
})
test('equal timestamps sort deterministically', () => {
  const result = mergeMessages([], [message('b', 'same'), message('a', 'same')])
  assert.equal(result[0].id, 'a')
})
