import { listNotepads, createNotepad, listNotes, addNote } from '../lib/api.js'

const $ = (id) => document.getElementById(id)

function formatTime(sec) {
  const s = Math.floor(sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

// most recent video info
let lastState = null
// most recent video key
let lastKey = null
// current notepad for this video. null if there isn't one yet
let current = null

// ask api.js (eventually the real API) for all notepads and picks the one with a matching key
async function loadCurrent(videoKey) {
  const all = await listNotepads()
  current = all.find((p) => p.videoKey === videoKey) || null
  renderNotepad()
}

// show the notepad if it exists. else, the create notepad button
function renderNotepad() {
  $('notepad').hidden = !current
  $('notepad-none').hidden = !!current
  if (current) $('notepad-name').textContent = current.name
  renderNotes()
}

async function renderNotes() {
  const box = $('notes')
  box.textContent = ''
  if (!current) return

  const notes = await listNotes(current.notepadId)
  for (const note of notes) {
    const row = document.createElement('div')
    row.className = 'row'
    row.textContent = `${formatTime(note.timestampSec)} ${note.text}`
    
    // enable seek when clicked by sending a msg thru chrome tabs
    row.style.cursor = 'pointer'
    row.addEventListener('click', async () => {
      // have chrome.tabs query for tabs that are currently selected and in the browser window of the extension
      // it will always return one tab, but the type is an array, so [tab] destructures it by pulling the first item
      // [tab] is basically using tabs[0]
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (tab?.id) {
        chrome.tabs.sendMessage(tab.id, {
          type: 'NOTEIT_SEEK',
          seconds: note.timestampSec,
        })
      }
    })

    box.appendChild(row)
  }
}

$('note-form').addEventListener('submit', async (e) => {
  e.preventDefault()
  const text = $('note-text').value.trim()
  if (!current || !text || !lastState) return 

  await addNote(current.notepadId, {
    timestampSec: lastState.currentTime ?? 0,
    text,
  })

  $('note-text').value = '' //lets placeholder takeover in html
  renderNotes()
})

// for the element 'create' in index.html, add an eventlistener for clicks
$('create').addEventListener('click', async () => {
  if (!lastState?.videoKey) return // return if there's no current video, and don't mind if lastState is null

  // call the API with the parameters
  current = await createNotepad({
    videoKey: lastState.videoKey,
    videoUrl: `https://www.youtube.com/watch?v=${lastState.videoKey.slice(3)}`,
    videoTitle: lastState.title,
  })
  renderNotepad()
})

function show(state) {
  const ok = state && state.videoKey
  $('message').hidden = !!ok
  $('info').hidden = !ok
  lastState = ok ? state : null
  if (!ok) {
    lastKey = null
    return
  }
  if (state.videoKey !== lastKey) {
    lastKey = state.videoKey
    loadCurrent(state.videoKey)
  }
  
  // this syntax below finds the element with id='whateversInsideTheQuotes' and sets its text value
  // textContent (never innerHTML) so page text can't run as code
  $('title').textContent = state.title
  $('key').textContent = state.videoKey
  $('time').textContent = formatTime(state.currentTime ?? 0)
  $('status').textContent = state.paused ? 'Paused' : 'Playing'
}

async function refresh() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return show(null)
    const state = await chrome.tabs.sendMessage(tab.id, { type: 'NOTEIT_GET_STATE' }) // send a message to youtube.js which returns object
    show(state)
  } catch {
    // Not a YouTube tab, or the page hasn't loaded the content script yet
    show(null)
  }
}

refresh()
setInterval(refresh, 500)