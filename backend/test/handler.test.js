import test from 'node:test'
import assert from 'node:assert/strict'
import { handler } from '../src/index.js'
import { validateCreateNotepad, validateCreateNote, validateUserId } from '../src/validate.js'

const claims = { sub: '3f2a9c1e-5b7d-4a1c-9e2f-0a1b2c3d4e5f', email: 'a@pitt.edu' }
const call = (httpMethod, path, body, withAuth = true) =>
  handler(
    {
      httpMethod,
      path,
      body: body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body),
      requestContext: { requestId: 'req-1', authorizer: withAuth ? { claims } : undefined },
    },
    {},
  )
const json = (res) => JSON.parse(res.body)

test('health needs no token', async () => {
  const res = await call('GET', '/health', undefined, false)
  assert.equal(res.statusCode, 200)
  assert.deepEqual(json(res), { status: 'ok' })
})

test('OPTIONS preflight returns CORS headers', async () => {
  const res = await call('OPTIONS', '/notepads')
  assert.equal(res.statusCode, 204)
  assert.ok(res.headers['Access-Control-Allow-Headers'].includes('Authorization'))
})

test('unknown route is 404 with requestId', async () => {
  const res = await call('GET', '/nope')
  assert.equal(res.statusCode, 404)
  assert.equal(json(res).error.requestId, 'req-1')
})

test('missing claims on a protected route is 401', async () => {
  const res = await call('GET', '/notepads', undefined, false)
  assert.equal(res.statusCode, 401)
})

test('bad JSON is 400 invalid_request', async () => {
  const res = await call('POST', '/notepads', '{not json')
  assert.equal(res.statusCode, 400)
  assert.equal(json(res).error.code, 'invalid_request')
})

test('share with a malformed userId is 400 invalid_user_id', async () => {
  const res = await call('POST', '/notepads/p_1/shares', { userId: 'abc' })
  assert.equal(res.statusCode, 400)
  assert.equal(json(res).error.code, 'invalid_user_id')
})

const goodNotepad = {
  videoKey: 'yt:4SDb6aS0RQE',
  videoUrl: 'https://www.youtube.com/watch?v=4SDb6aS0RQE',
  videoTitle: 'Video title',
  name: 'Lecture 4 highlights',
}

test('validateCreateNotepad accepts a good body', () => {
  assert.equal(validateCreateNotepad(goodNotepad).name, 'Lecture 4 highlights')
})

test('validateCreateNotepad rejects bad key, mismatched url, long name', () => {
  assert.throws(() => validateCreateNotepad({ ...goodNotepad, videoKey: 'yt:short' }), { code: 'invalid_video_key' })
  assert.throws(
    () => validateCreateNotepad({ ...goodNotepad, videoUrl: 'https://www.youtube.com/watch?v=AAAAAAAAAAA' }),
    { code: 'invalid_request' },
  )
  assert.throws(() => validateCreateNotepad({ ...goodNotepad, name: 'x'.repeat(101) }), { code: 'too_long' })
  assert.throws(() => validateCreateNotepad({ ...goodNotepad, name: '   ' }), { code: 'invalid_request' })
})

test('validateCreateNote checks timestamp and text', () => {
  assert.deepEqual(validateCreateNote({ timestampSec: 536, text: ' hi ' }), { timestampSec: 536, text: 'hi' })
  for (const t of [-1, 1.5, '5', null, 1000000]) {
    assert.throws(() => validateCreateNote({ timestampSec: t, text: 'x' }), { code: 'invalid_request' })
  }
  assert.throws(() => validateCreateNote({ timestampSec: 1, text: 'x'.repeat(501) }), { code: 'too_long' })
})

test('validateUserId lowercases a UUID', () => {
  assert.equal(validateUserId(claims.sub.toUpperCase()), claims.sub)
})
