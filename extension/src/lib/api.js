import { getIdToken } from './auth.js'

const BASE_URL = 'https://h7mpiernhg.execute-api.us-east-1.amazonaws.com/v1'

async function request(method, path, body) {
  const headers = { Authorization: getIdToken() || '' }
  if (body) headers['Content-Type'] = 'application/json'

  const res = await fetch(BASE_URL + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  if (res.status === 401) throw new Error('unauthorized')
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error?.code || 'request_failed')
  return data
}

// GET /notepads
export async function listNotepads() {
  const data = await request('GET', '/notepads')
  return data.notepads
}

// POST /notepads
export async function createNotepad({ videoKey, videoUrl, videoTitle, name }) {
  return request('POST', '/notepads', {
    videoKey,
    videoUrl,
    videoTitle: videoTitle.slice(0, 200),
    name: (name || videoTitle).slice(0, 100),
  })
}

// GET /notepads/{notepadId}/notes
export async function listNotes(notepadId) {
  const data = await request('GET', `/notepads/${encodeURIComponent(notepadId)}/notes`)
  return data.notes
}

// POST /notepads/{notepadId}/notes
export async function addNote(notepadId, { timestampSec, text }) {
  return request('POST', `/notepads/${encodeURIComponent(notepadId)}/notes`, {
    timestampSec: Math.floor(timestampSec),
    text,
  })
}

// POST /notepads/{notepadId}/shares
export async function shareNotepad(notepadId, userId) {
  return request('POST', `/notepads/${encodeURIComponent(notepadId)}/shares`, { userId })
}

// GET /shared-with-me
export async function listSharedWithMe() {
  const data = await request('GET', '/shared-with-me')
  return data.shared
}