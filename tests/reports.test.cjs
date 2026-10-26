const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')

function loadHelpers(upload) {
  const module = { exports: {} }
  const code = ts.transpileModule(fs.readFileSync('lib/reports.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vm.runInNewContext(code, {
    exports: module.exports, Uint8Array, Date,
    require: (name) => name === './supabase' ? { supabase: {
      storage: { from: (bucket) => {
        assert.equal(bucket, 'report-photos')
        return { upload, getPublicUrl: (path) => ({ data: { publicUrl: `https://example.test/${path}` } }) }
      } },
    } } : require(name),
  })
  return module.exports
}

test('database rows restore dates, owner identity, and durable image URLs', () => {
  const { toReport } = loadHelpers()
  const row = { id: 'report', owner_id: 'owner', title: 'Keys', description: 'Lost', location: '',
    image_path: 'owner/photo.jpeg', created_at: '2026-09-23T12:00:00Z',
    expires_at: '2026-09-24T12:00:00Z', status: 'active' }
  const report = toReport(row)
  assert.equal(report.ownerId, 'owner')
  assert.equal(report.ownerName, 'Unknown user')
  assert.equal(toReport({ ...row, owner_name: '  Jane Doe  ' }).ownerName, 'Jane Doe')
  assert.equal(toReport({ ...row, owner_name: ' ' }).ownerName, 'Unknown user')
  assert.equal(report.createdAt.toISOString(), row.created_at.replace('Z', '.000Z'))
  assert.equal(report.expiresAt.getTime() - report.createdAt.getTime(), 86400000)
  assert.equal(report.imageUri, 'https://example.test/owner/photo.jpeg')
  assert.equal(toReport({ ...row, image_path: null }).imageUri, null)
})

test('photo upload sends decoded bytes under the owner folder', async () => {
  const bytes = Buffer.from([255, 216, 255, 224, 0, 16])
  const { uploadReportPhoto } = loadHelpers(async (path, body, options) => {
    assert.match(path, /^owner\/.+\.jpeg$/)
    assert.deepEqual(Buffer.from(body), bytes)
    assert.equal(options.contentType, 'image/jpeg')
    assert.equal(options.upsert, false)
    return { error: null }
  })
  assert.match(await uploadReportPhoto('owner', bytes.toString('base64')), /^owner\//)
})

test('unsupported and oversized photos fail before upload; upload errors propagate', async () => {
  const { uploadReportPhoto } = loadHelpers(() => { throw new Error('Unexpected upload') })
  await assert.rejects(uploadReportPhoto('owner', Buffer.from('not an image').toString('base64')), /JPEG/)
  await assert.rejects(uploadReportPhoto('owner', Buffer.alloc(10485761).toString('base64')), /10 MB/)
  const failing = loadHelpers(async () => ({ error: new Error('Upload failed') }))
  await assert.rejects(failing.uploadReportPhoto('owner', '/9j/4AAQ'), /Upload failed/)
})
