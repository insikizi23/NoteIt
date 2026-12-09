import { invalid } from './errors.js'

export const LIMITS = {
  noteText: 500,
  notepadName: 100,
  videoTitle: 200,
  notepadsPerUser: 20,
  notesPerNotepad: 500,
  viewersPerNotepad: 20,
  maxTimestampSec: 999999, // sort key pads to 6 digits
}

const VIDEO_KEY_RE = /^yt:[A-Za-z0-9_-]{11}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function str(value, field, max) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw invalid(`${field} is required.`)
  }
  if (value.trim().length > max) {
    throw invalid(`${field} must be at most ${max} characters.`, 'too_long')
  }
  return value.trim()
}

export function validateUserId(userId) {
  if (typeof userId !== 'string' || !UUID_RE.test(userId)) {
    throw invalid('userId must be a UUID.', 'invalid_user_id')
  }
  return userId.toLowerCase()
}

export function validateCreateNotepad(body) {
  if (typeof body?.videoKey !== 'string' || !VIDEO_KEY_RE.test(body.videoKey)) {
    throw invalid('videoKey must look like yt:<11 characters>.', 'invalid_video_key')
  }
  const id = body.videoKey.slice(3)
  if (body.videoUrl !== `https://www.youtube.com/watch?v=${id}`) {
    throw invalid('videoUrl must be https://www.youtube.com/watch?v=<id> and match videoKey.')
  }
  return {
    videoKey: body.videoKey,
    videoUrl: body.videoUrl,
    videoTitle: str(body.videoTitle, 'videoTitle', LIMITS.videoTitle),
    name: str(body.name, 'name', LIMITS.notepadName),
  }
}

export function validateCreateNote(body) {
  const t = body?.timestampSec
  if (!Number.isInteger(t) || t < 0 || t > LIMITS.maxTimestampSec) {
    throw invalid('timestampSec must be a whole number of seconds, 0 or more.')
  }
  return { timestampSec: t, text: str(body?.text, 'text', LIMITS.noteText) }
}
