const $ = (id) => document.getElementById(id)

function formatTime(sec) {
  const s = Math.floor(sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

function show(state) {
  const ok = state && state.videoKey
  $('message').hidden = !!ok
  $('info').hidden = !ok
  if (!ok) return
  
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