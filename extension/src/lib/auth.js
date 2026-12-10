const DOMAIN = 'https://noteit-293174400245.auth.us-east-1.amazoncognito.com'
const CLIENT_ID = '3ed3eenj8rm7jmguoi4osuemic'
const REDIRECT_URI = 'https://agkjejeaibmjihfgmenflignklclkjkd.chromiumapp.org/'
const TOKEN_KEY = 'noteit_id_token'

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function randomString() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)))
}

async function challengeFor(verifier) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64url(new Uint8Array(hash))
}

export async function signIn() {
  const verifier = randomString()
  const challenge = await challengeFor(verifier)

  const authUrl =
    `${DOMAIN}/oauth2/authorize?` +
    new URLSearchParams({
      client_id: CLIENT_ID,
      response_type: 'code',
      scope: 'openid email',
      redirect_uri: REDIRECT_URI,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    })

  const redirected = await chrome.identity.launchWebAuthFlow({
    url: authUrl,
    interactive: true,
  })
  const code = new URL(redirected).searchParams.get('code')
  if (!code) throw new Error('login_failed')

  const res = await fetch(`${DOMAIN}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: CLIENT_ID,
      code,
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier,
    }),
  })
  if (!res.ok) throw new Error('token_exchange_failed')

  const tokens = await res.json()
  localStorage.setItem(TOKEN_KEY, tokens.id_token)
}

export async function signOut() {
  localStorage.removeItem(TOKEN_KEY)
  try {
    await chrome.identity.launchWebAuthFlow({
      url:
        `${DOMAIN}/logout?` +
        new URLSearchParams({ client_id: CLIENT_ID, logout_uri: REDIRECT_URI }),
      interactive: false,
    })
  } catch {
    // the local token is already gone, which is what matters
  }
}

export function getIdToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function getUser() {
  const token = getIdToken()
  if (!token) return null
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(part))
    if (payload.exp * 1000 < Date.now()) return null
    return { email: payload.email, userId: payload.sub }
  } catch {
    return null
  }
}