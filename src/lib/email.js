import { supabase } from './supabase.js'

// Asks the server to send one of the user's own account emails (welcome / profile_updated).
// The server decides everything (recipient = the signed-in user, duplicates, opt-out); this never shows errors:
// an email problem must never get in the way of the user's real action. Returns the server result or null.
export async function requestEmail(type) {
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return null
    const res = await fetch('/.netlify/functions/send-email', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type }),
    })
    if (!(res.headers.get('content-type') || '').includes('application/json')) return null
    const body = await res.json().catch(() => null)
    return body?.ok ? body.data : null
  } catch {
    return null
  }
}
