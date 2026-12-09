// the Content directory contains stuff that listens into the YouTube video itself and helps sidepanel control it
import { videoKey } from '../lib/videoKey.js'

function getVideo() {
  return document.querySelector('video.html5-main-video') || document.querySelector('video')
}

function getTitle() {
  return document.title.replace(/ - YouTube$/, '')
}

// sent every renderNotes call via sendNotesToPage
let notes = []
// the on-screen text box
let overlay = null
// timing for notes
const SHOW_SECONDS = 5

// finds the YT player and creates the textbox
function getOverlay() {
  const player = document.querySelector('#movie_player')
  if (!player) return null
  if (!overlay || !player.contains(overlay)) {
    overlay = document.createElement('div')
    overlay.style.cssText =
      'position:absolute;left:50%;top:12%;transform:translateX(-50%);' +
      'max-width:80%;padding:10px 18px;background:rgba(0,0,0,0.75);' +
      'color:#fff;font-size:28px;font-weight:600;border-radius:8px;' +
      'text-align:center;z-index:60;pointer-events:none;display:none;'
    player.appendChild(overlay)
  }
  return overlay
}

// reads the video's timestamp and keeps the right note
function updateOverlay() {
  const ele = getOverlay()
  const video = getVideo()
  if (!ele || !video) return
  const t = video.currentTime
  const active_notes = notes.filter(
    (n) => n.timestampSec <= t && t < n.timestampSec + SHOW_SECONDS
  )
  if (active_notes.length === 0) {
    ele.style.display = 'none'
    return
  }
  ele.textContent = active_notes[active_notes.length - 1].text // display only most recent
  ele.style.display = 'block'
}

setInterval(updateOverlay, 250)

// The side panel asks; we answer with what the page looks like right now. message sent from ../sidepanel/index.js
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'NOTEIT_GET_STATE') {
    const video = getVideo()
    sendResponse({ //object type
      videoKey: videoKey(location.href),
      title: getTitle(),
      currentTime: video ? video.currentTime : null,
      paused: video ? video.paused : null,
    })
  }

  if (msg.type === 'NOTEIT_SEEK') {
    const video = getVideo()
    if (video) video.currentTime = msg.seconds // seek the video when sidepanel asks us to
    sendResponse({ ok: !!video })
  }

  if (msg.type === "NOTEIT_SET_NOTES") {
    notes = msg.notes || []
    updateOverlay()
  }
})

// Fires when YT or users change the video. Will help us later to remove the old video's notes and load the new ones
document.addEventListener('yt-navigate-finish', () => {
  console.log('NoteIt: video changed to', videoKey(location.href))
})

console.log('NoteIt content script loaded on', location.href)