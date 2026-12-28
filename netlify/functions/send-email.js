// POST /.netlify/functions/send-email   body: { type: 'welcome' | 'profile_updated' }
// The recipient is ALWAYS the signed-in user's own email, taken from the verified token. Nothing else in the
// request (no address, subject or content) is used. Duplicates are prevented by the email_events table.
// "New diet report" emails are NOT accepted here: generate-plan sends them itself, after saving the report.
import { createClient } from '@supabase/supabase-js'
import { deliverEmail, istDate } from './_shared/email.js'

const json = (status, body) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
})
const fail = (status, code, message) => json(status, { ok: false, error: { code, message } })

async function run(event) {
  if (event.httpMethod !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.')

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return fail(500, 'not_configured', 'The email service is not configured yet.')

  const token = (event.headers.authorization || event.headers.Authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return fail(401, 'unauthorized', 'Please sign in.')
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: userData, error: authErr } = await admin.auth.getUser(token)
  if (authErr || !userData?.user) return fail(401, 'unauthorized', 'Your session has expired. Please sign in again.')
  const user = userData.user

  if (Buffer.byteLength(event.body || '', 'utf8') > 2000) return fail(413, 'too_large', 'That request is too large.')
  let body
  try { body = JSON.parse(event.body || '{}') } catch { return fail(400, 'bad_request', 'Invalid request.') }
  const type = body?.type
  if (type !== 'welcome' && type !== 'profile_updated') return fail(400, 'invalid_type', 'Unknown email type.')

  if (!user.email) return json(200, { ok: true, data: { status: 'skipped', reason: 'no_email' } })

  const { data: prof } = await admin.from('profiles').select('full_name').eq('id', user.id).maybeSingle()
  const meta = user.user_metadata || {}
  const name = prof?.full_name || meta.full_name || meta.name || ''

  if (type === 'profile_updated') {
    // Only after a completed assessment (so this cannot be used to send emails for nothing).
    const { data: row } = await admin.from('user_diet_details').select('is_complete').eq('user_id', user.id).maybeSingle()
    if (!row?.is_complete) return json(200, { ok: true, data: { status: 'skipped', reason: 'assessment_incomplete' } })
  }

  const result = await deliverEmail(admin, {
    user: { id: user.id, email: user.email },
    name,
    kind: type,
    key: type === 'welcome' ? 'once' : istDate(), // welcome: once ever; profile_updated: once per India day
  })
  return json(200, { ok: true, data: result })
}

export const handler = async (event) => {
  try {
    return await run(event)
  } catch (err) {
    console.error('send-email: unhandled error:', err?.name, String(err?.message || '').slice(0, 200))
    return fail(500, 'server_error', 'Something went wrong.')
  }
}
