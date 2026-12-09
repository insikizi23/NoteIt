// correct functions with some helpers for frontend while backend is in dev.
// what's inside will be replaced with insiah's cloud stuff.

// bucket names for local storage
const NOTEPADS_KEY = 'noteit_notepads'
const NOTES_KEY = 'noteit_notes'

// read the notepads from localstorage and return them in an object
function load() {
  try {
    return JSON.parse(localStorage.getItem(NOTEPADS_KEY)) || []
  } catch {
    return []
  }
}

// turns list into text and saves to localstorage bc local can only store text
function save(list) {
  localStorage.setItem(NOTEPADS_KEY, JSON.stringify(list))
}

// same as load but for Notes
function loadNotes() {
  try {
    return JSON.parse(localStorage.getItem(NOTES_KEY)) || {}
  } catch {
    return {}
  }
}

// GET /notepads  (newest first)
export async function listNotepads() {
  return load().reverse()
}

// POST /notepads
export async function createNotepad({ videoKey, videoUrl, videoTitle, name }) {
  const notepad = {
    notepadId: crypto.randomUUID(),
    videoKey,
    videoUrl,
    videoTitle,
    name: name || videoTitle,
    noteCount: 0,
    createdAt: new Date().toISOString(),
  }
  save([...load(), notepad])
  return notepad
}

// GET /notepads/{notepadId}/notes  (sorted by time)
export async function listNotes(notepadId) {
  const notes = loadNotes()[notepadId] || []
  return [...notes].sort((a, b) => a.timestampSec - b.timestampSec) //"..." makes a shallow copy bc sort() is in-place
}

// POST /notepads/{notepadId}/notes
export async function addNote(notepadId, { timestampSec, text }) {
  const notepads = load()
  const notepad = notepads.find((p) => p.notepadId === notepadId)
  if (!notepad) throw new Error('not_found')

  const now = new Date().toISOString()
  const note = {
    noteId: crypto.randomUUID(),
    notepadId,
    timestampSec: Math.floor(timestampSec),
    text,
    createdAt: now,
    updatedAt: now,
  }

  const all = loadNotes()
  all[notepadId] = [...(all[notepadId] || []), note]
  localStorage.setItem(NOTES_KEY, JSON.stringify(all))

  notepad.noteCount += 1
  save(notepads)
  return note
}

const SHARED_KEY = 'noteit'

// POST /notepads/{notepadId}/shares
export async function shareNotepad(notepadId, userId) {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuid.test(userId)) throw new Error('invalid_user_id')
    return {status: 'ok' }
}

// GET /shared-with-me
// currently pretends my notepads are also shared with me (temporary)
export async function listSharedWithMe() {
    return load()
        .reverse()
        .map((p) => ({ //map calls this async function that turns each notepad p into an object
            notepadId: p.notepadId,
            name: p.name,
            videoKey: p.videoKey,
            videoUrl: p.videoUrl,
            videoTitle: p.videoTitle,
            ownerEmail: 'demo@example.com',
            sharedAt: p.createdAt,
        }))
}