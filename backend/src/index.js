import { randomUUID } from 'node:crypto'
import { ApiError, invalid, notFound } from './errors.js'
import { respond, errorBody, emitMetric } from './http.js'
import { validateCreateNotepad, validateCreateNote, validateUserId } from './validate.js'
import * as db from './db.js'

// Returns { handler, params } for the first route matching method + path.
const routes = [
  ['GET', /^\/health$/, async () => [200, { status: 'ok' }], { public: true }],
  ['GET', /^\/notepads$/, async (c) => [200, { notepads: await db.listNotepads(c.userId) }]],
  [
    'POST',
    /^\/notepads$/,
    async (c) => {
      const notepad = await db.createNotepad(c.userId, validateCreateNotepad(c.body))
      emitMetric('NotepadsCreated')
      return [201, notepad]
    },
  ],
  [
    'GET',
    /^\/notepads\/([^/]+)\/notes$/,
    async (c, [id]) => [200, { notes: await db.listNotes(id, c.userId) }],
  ],
  [
    'POST',
    /^\/notepads\/([^/]+)\/notes$/,
    async (c, [id]) => {
      const note = await db.addNote(id, c.userId, validateCreateNote(c.body))
      emitMetric('NotesCreated')
      return [201, note]
    },
  ],
  [
    'POST',
    /^\/notepads\/([^/]+)\/shares$/,
    async (c, [id]) => {
      const viewerId = validateUserId(c.body?.userId)
      await db.shareNotepad(id, c.userId, c.email, viewerId)
      emitMetric('SharesCreated')
      return [200, { status: 'ok' }]
    },
  ],
  ['GET', /^\/shared-with-me$/, async (c) => [200, { shared: await db.listSharedWithMe(c.userId) }]],
]

function parseBody(event) {
  if (!event.body) return {}
  const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body
  try {
    const parsed = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error()
    return parsed
  } catch {
    throw invalid('Body must be a JSON object.')
  }
}

export async function handler(event, context) {
  const requestId = event.requestContext?.requestId ?? context?.awsRequestId ?? randomUUID()
  const method = event.httpMethod
  const path = event.path.replace(/\/+$/, '') || '/'

  if (method === 'OPTIONS') return respond(204)

  try {
    for (const [m, re, run, opts] of routes) {
      const match = m === method && re.exec(path)
      if (!match) continue
      // The userId comes only from the verified token. Never from the request.
      const claims = event.requestContext?.authorizer?.claims
      if (!opts?.public && !claims?.sub) throw new ApiError(401, 'unauthorized', 'Missing or invalid token.')
      const ctx = {
        userId: claims?.sub,
        email: claims?.email,
        body: method === 'POST' ? parseBody(event) : {},
      }
      const [status, body] = await run(ctx, match.slice(1).map(decodeURIComponent))
      return respond(status, body)
    }
    throw notFound('Route not found.')
  } catch (err) {
    if (err instanceof ApiError) {
      return respond(err.status, errorBody(err.code, err.message, requestId))
    }
    console.error(JSON.stringify({ requestId, method, path, error: err.name, message: err.message, stack: err.stack }))
    return respond(500, errorBody('internal_error', 'Something went wrong.', requestId))
  }
}
