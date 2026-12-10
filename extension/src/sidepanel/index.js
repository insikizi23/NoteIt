import { listNotepads, createNotepad, listNotes, addNote, listSharedWithMe, shareNotepad } from '../lib/api.js'
import { signIn, signOut, getUser } from '../lib/auth.js'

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

// ask api.js for all notepads and picks the one with a matching key
async function loadCurrent(videoKey) {
  if (!getUser()) {
    current = null
    renderNotepad()
    return
  }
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

async function sendNotesToPage(notes) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (tab?.id) {
      await chrome.tabs.sendMessage(tab.id, { type: 'NOTEIT_SET_NOTES', notes })
    }
  } catch {
    // not a YouTube tab or the content script isn't ready
  }
}

async function renderNotes() {
  const box = $('notes')
  box.textContent = ''
  if (!current) {
    sendNotesToPage([])
    return 
  }

  const notes = await listNotes(current.notepadId)
  sendNotesToPage(notes)
  for (const note of notes) {
    const row = document.createElement('div')
    row.className = 'row'
    row.textContent = `${formatTime(note.timestampSec)} ${note.text}`
    
    // enable seek when clicked by sending a msg thru chrome tabs
    row.style.cursor = 'pointer'
    row.addEventListener('click', () => jumpTo(current, note.timestampSec))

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
  if (!$('app').hidden && !getUser()) {
    $('auth-error').textContent = 'Your session expired. Please sign in again.'
    renderAuth()
  }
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

function safeVideoUrl(url) {
  return url.startsWith('https://www.youtube.com/watch?v=') ? url : null
}

let backTo = 'mine'
let detailNotepad = null

$('share-form').addEventListener('submit', async (e) => {
  e.preventDefault()
  const userId = $('share-id').value.trim() 
  if (!detailNotepad || !userId) return 
  try {
    await shareNotepad(detailNotepad.notepadId, userId)
    $('share-msg').textContent = 'Shared Successfully (if a user with that ID exists)'
    $('share-id').value = ''
  } catch {
    $('share-msg').textContent = 'Invalid user ID'
  }
})

// Detail screen is viewing notepads for other videos
async function openDetail(notepad, from) {
  backTo = from
  detailNotepad = notepad

  // only open share stuff if its from my notepads
  $('share-form').hidden = from !== 'mine'
  $('share-msg').textContent = ''
  $('share-id').value = ''

  showView('detail')
  $('detail-name').textContent = notepad.name

  const link = $('detail-link')
  link.textContent = notepad.videoTitle
  const url = safeVideoUrl(notepad.videoUrl)
  if (url) link.href = url
  else link.removeAttribute('href')

  const box = $('detail-notes')
  box.textContent = ''
  const notes = await listNotes(notepad.notepadId)
  for (const note of notes) {
    const row = document.createElement('div')
    row.className = 'row'
    row.style.cursor = 'pointer'
    row.textContent = `${formatTime(note.timestampSec)} ${note.text}`
    row.addEventListener('click', () => jumpTo(notepad, note.timestampSec))
    box.appendChild(row)
  }
}

// either seek to the note's timestamp, open a tab where the corerct video is alr opened, or open a new url at that timestamp
async function jumpTo(notepad, seconds) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  let state = null
  if (tab?.id) {
    try {
      state = await chrome.tabs.sendMessage(tab.id, { type: 'NOTEIT_GET_STATE' })
    } catch {
      // not a YouTube tab
    }
  }
  if (state?.videoKey === notepad.videoKey) {
    chrome.tabs.sendMessage(tab.id, { type: 'NOTEIT_SEEK', seconds })
  } else {
    const url = safeVideoUrl(notepad.videoUrl)
    if (url) chrome.tabs.create({ url: `${url}&t=${seconds}s` })
  }
}

$('back').addEventListener('click', () => showView(backTo))

// SHARED WITH ME STUFF BELOW

// cycle thru our tabs and only display one
function showView(name) {
  for (const v of ['video', 'mine', 'shared', 'detail']) {
    $('view-' + v).hidden = v !== name
  }
  if (name === 'mine') renderMine()
  if (name === 'shared') renderShared()
}

document.querySelectorAll('#tabs button').forEach((b) => {
  b.addEventListener('click', () => showView(b.dataset.view)) // dataset.view = "data-view" tag in html
})

function renderList(box, items, subtitle, onClick) {
  box.textContent = ''
  if (items.length === 0) {
    box.textContent = 'Nothing here yet.'
    return
  }
  for (const item of items) {
    const row = document.createElement('div')
    row.className = 'row'
    row.style.cursor = 'pointer'
    row.addEventListener('click', () => onClick(item))

    const name = document.createElement('div')
    name.className = 'value'
    name.textContent = item.name

    const sub = document.createElement('div')
    sub.className = 'label'
    sub.textContent = subtitle(item)

    row.append(name, sub)
    box.appendChild(row)
  }
}

async function renderMine() {
  const items = await listNotepads() // p stands for notePad
  renderList($('view-mine'), items, (p) => `${p.noteCount} notes`, (p) => openDetail(p, 'mine'))
}

async function renderShared() {
  const items = await listSharedWithMe() // s stands for Shared notepad
  renderList($('view-shared'), items, (s) => `from ${s.ownerEmail}`, (s) => openDetail(s, 'shared'))
}

//asdf
function renderAuth() {
  current = null
  lastKey = null
  renderNotepad()
  const user = getUser()
  $('signed-out').hidden = !!user
  $('account').hidden = !user
  $('app').hidden = !user
  if (user) {
    $('user-email').textContent = user.email
    $('user-id').textContent = user.userId
  }
}

$('sign-in').addEventListener('click', async () => {
  $('auth-error').textContent = ''
  try {
    await signIn()
  } catch {
    $('auth-error').textContent = 'Sign in failed or was cancelled.'
  }
  renderAuth()
})

$('sign-out').addEventListener('click', async () => {
  await signOut()
  sendNotesToPage([])
  renderAuth()
})

$('copy-id').addEventListener('click', async () => {
  const user = getUser()
  if (!user) return
  await navigator.clipboard.writeText(user.userId)
  $('copy-id').textContent = 'Copied!'
  setTimeout(() => {
    $('copy-id').textContent = 'Copy ID'
  }, 1500)
})

renderAuth()

refresh()
setInterval(refresh, 500)