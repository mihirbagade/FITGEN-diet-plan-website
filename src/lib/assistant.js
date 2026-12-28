import { supabase } from './supabase.js'

export const MAX_INPUT_CHARS = 1000
export const DAILY_LIMIT = 20

// Read-only: the database function returns THIS user's usage for today (India date). It cannot change anything.
export async function getQuota() {
  const { data, error } = await supabase.rpc('get_ai_quota')
  if (error) return null
  const q = Array.isArray(data) ? data[0] : data
  return q ? { used: q.used, remaining: q.remaining, reset_at: q.reset_at } : null
}

// Sends one message. Only the latest turns are sent as history (the server re-checks and trims again).
// Returns { ok, answer, type, quota } or { ok:false, code, message, quota?, retryAfter? }.
export async function sendMessage(message, history) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { ok: false, code: 'unauthorized', message: 'Please sign in again.' }
  try {
    const res = await fetch('/.netlify/functions/assistant-chat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history: history.slice(-9).map(({ role, content }) => ({ role, content })) }),
    })
    const ct = res.headers.get('content-type') || ''
    const body = ct.includes('application/json') ? await res.json().catch(() => null) : null
    if (body?.ok) return { ok: true, ...body.data }
    if (!body) {
      if (res.status === 404 || ct.includes('text/html')) {
        return { ok: false, code: 'offline', message: 'The assistant service is not running. In a second terminal run "npm run dev:functions", and restart "npm run dev".' }
      }
      return { ok: false, code: 'bad_response', message: `The assistant replied with an unexpected response (HTTP ${res.status}). Your message was probably not counted; try again.` }
    }
    return { ok: false, code: body.error?.code, message: body.error?.message || 'The assistant could not answer. Please try again.', quota: body.error?.quota, retryAfter: body.error?.retry_after }
  } catch {
    return { ok: false, code: 'network', message: 'Could not reach the assistant. Check your connection and try again.' }
  }
}

export function formatReset(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true, day: 'numeric', month: 'short' }) + ' IST'
}

export function timeUntil(iso, now = Date.now()) {
  const ms = new Date(iso).getTime() - now
  if (!(ms > 0)) return 'soon'
  const m = Math.ceil(ms / 60000)
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`
}
