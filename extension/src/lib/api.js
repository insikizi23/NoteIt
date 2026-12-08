// correct functions, but what's inside them will be replaced with insiah's cloud stuff.
// right now, it just stores stuff to local storage for david to get to work

const NOTEPADS_KEY = 'noteit_notepads';
const NOTES_KEY = 'noteit_notes';

function load() {
  try {
    return JSON.parse(localStorage.getItem(NOTEPADS_KEY)) || [];
  } catch {
    return [];
  }
}

function save(list) {
  localStorage.setItem(NOTEPADS_KEY, JSON.stringify(list));
}

function loadNotes() {
  try {
    return JSON.parse(localStorage.getItem(NOTES_KEY)) || {};
  } catch {
    return {};
  }
}

// GET /notepads  (newest first)
export async function listNotepads() {
  return load().reverse();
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
  };
  save([...load(), notepad]);
  return notepad;
}

// GET /notepads/{notepadId}/notes  (sorted by time)
export async function listNotes(notepadId) {
  const notes = loadNotes()[notepadId] || [];
  return [...notes].sort((a, b) => a.timestampSec - b.timestampSec);
}

// POST /notepads/{notepadId}/notes
export async function addNote(notepadId, { timestampSec, text }) {
  const notepads = load();
  const notepad = notepads.find((p) => p.notepadId === notepadId);
  if (!notepad) throw new Error('not_found');

  const now = new Date().toISOString();
  const note = {
    noteId: crypto.randomUUID(),
    notepadId,
    timestampSec: Math.floor(timestampSec),
    text,
    createdAt: now,
    updatedAt: now,
  };

  const all = loadNotes();
  all[notepadId] = [...(all[notepadId] || []), note];
  localStorage.setItem(NOTES_KEY, JSON.stringify(all));

  notepad.noteCount += 1;
  save(notepads);
  return note;
}