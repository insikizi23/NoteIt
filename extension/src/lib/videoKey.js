// This key right now only supports YouTube videoKey. The videoKey is "yt:" + the 11-character video ID. 
// helps us by removing additional parameters and whatnot. Later, we can support non-YT videos

export function getYouTubeId(url) {
  try {
    const u = new URL(url)
    let id = null
    if (u.hostname.endsWith('youtube.com') && u.pathname === '/watch') {
      id = u.searchParams.get('v')
    } else if (u.hostname === 'youtu.be') {
      id = u.pathname.slice(1)
    }
    if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) return id
  } catch {}
  return null
}

export function videoKey(url) {
  const id = getYouTubeId(url)
  return id ? 'yt:' + id : null
}

export function canonicalUrl(id) {
  return 'https://www.youtube.com/watch?v=' + id
}