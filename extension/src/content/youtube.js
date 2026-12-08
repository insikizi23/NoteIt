// the Content directory contains stuff that listens into the YouTube video itself and helps sidepanel control it
import { videoKey } from '../lib/videoKey.js'

function getVideo() {
  return document.querySelector('video.html5-main-video') || document.querySelector('video')
}

function getTitle() {
  return document.title.replace(/ - YouTube$/, '')
}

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
})

// Fires when YT or users change the video. Will help us later to remove the old video's notes and load the new ones
document.addEventListener('yt-navigate-finish', () => {
  console.log('NoteIt: video changed to', videoKey(location.href))
})

console.log('NoteIt content script loaded on', location.href)