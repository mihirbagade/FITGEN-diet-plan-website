// POST /.netlify/functions/assistant-chat   body: { message: string, history?: [{role, content}] }
// Login required. Identity comes ONLY from the verified token. The quota, rate limit and one-at-a-time lock are
// enforced atomically in Postgres (reserve_ai_message); a failed AI call releases the reserved message.
import { createClient } from '@supabase/supabase-js'
import { AiLimitError, aiLimitMessage, limitResetMs } from './_shared/aiLimit.js'
import { MAX_OUTPUT_TOKENS, cleanMessage, cleanHistory, buildContext, buildMessages, parseAnswer, allergenNote } from './_shared/assistant.js'

const OPENAI_TIMEOUT_MS = 25000

const json = (status, body) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
})
const fail = (status, code, message, extra = {}) => json(status, { ok: false, error: { code, message, ...extra } })

const REASON_TEXT = {
  quota_exceeded: 'You have used all 20 assistant messages for today. Your quota resets at midnight (India time).',
  rate_limited: 'You are sending messages too quickly. Please wait a moment and try again.',
  busy: 'Your previous message is still being answered. Please wait for the reply first.',
}

async function callOpenAI(messages) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS)
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL, messages, max_completion_tokens: MAX_OUTPUT_TOKENS }),
    })
    if (!res.ok) {
      const errBody = await res.json().catch(() => null)
      console.error('assistant: OpenAI request failed:', res.status, errBody?.error?.code || '', String(errBody?.error?.message || '').slice(0, 200))
      if (res.status === 429) throw new AiLimitError(limitResetMs(errBody, res.headers.get('retry-after')))
      return null
    }
    const data = await res.json()
    const choice = data.choices?.[0]
    const content = choice?.message?.content
    // Empty content (e.g. a reasoning model used its whole token budget) is a failure, so the message is released.
    if (!content || !String(content).trim()) {
      console.error('assistant: empty answer, finish_reason =', choice?.finish_reason)
      return null
    }
    return String(content)
  } catch (err) {
    if (err instanceof AiLimitError) throw err
    console.error('assistant: OpenAI call error:', err?.name || 'error')
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function run(event) {
  if (event.httpMethod !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.')

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey || !process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) {
    console.error('assistant: server is missing required environment variables.')
    return fail(500, 'not_configured', 'The assistant is not configured yet.')
  }

  // 1. Authenticate.
  const token = (event.headers.authorization || event.headers.Authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return fail(401, 'unauthorized', 'Please sign in to use the assistant.')
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: userData, error: authErr } = await admin.auth.getUser(token)
  if (authErr || !userData?.user) return fail(401, 'unauthorized', 'Your session has expired. Please sign in again.')
  const userId = userData.user.id

  // 2. Validate input BEFORE reserving, so invalid requests never touch the quota.
  if (Buffer.byteLength(event.body || '', 'utf8') > 40000) return fail(413, 'too_large', 'That request is too large.')
  let body
  try { body = JSON.parse(event.body || '{}') } catch { return fail(400, 'bad_request', 'Invalid request.') }
  const msg = cleanMessage(body?.message)
  if (!msg.ok) return fail(400, 'invalid_message', msg.message)
  const history = cleanHistory(body?.history)

  // 3. Atomically reserve one message (quota + rate limit + single-flight, all inside the database).
  const { data: rsv, error: rsvErr } = await admin.rpc('reserve_ai_message', { p_user: userId })
  const r = Array.isArray(rsv) ? rsv[0] : rsv
  if (rsvErr || !r) { console.error('assistant: reserve failed:', rsvErr?.code || ''); return fail(500, 'server_error', 'Something went wrong. Please try again.') }
  if (!r.allowed) {
    const status = r.reason === 'busy' ? 409 : 429
    return fail(status, r.reason, REASON_TEXT[r.reason] || 'Please try again later.', {
      retry_after: r.retry_after, quota: { used: r.used, remaining: r.remaining, reset_at: r.reset_at },
    })
  }
  const logId = r.log_id

  // From here on, ANY failure must release the reservation.
  const release = async () => {
    const { error } = await admin.rpc('release_ai_message', { p_user: userId, p_log: logId })
    if (error) console.error('assistant: release failed:', error.code || '')
  }
  try {
    // 4. Saved context: this user's own assessment and latest plan (read with the verified id, never from the request).
    const [{ data: details }, { data: latest }] = await Promise.all([
      admin.from('user_diet_details').select('*').eq('user_id', userId).maybeSingle(),
      admin.from('diet_plan_history').select('created_at, generated_plan').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    const ctx = buildContext(details, latest)
    const hasContext = Boolean(ctx.profile || ctx.latest_plan)

    // 5. Ask the AI (max 500 output tokens, last 10 messages only).
    const raw = await callOpenAI(buildMessages(ctx, history, msg.message))
    if (!raw) {
      await release()
      return fail(502, 'ai_unavailable', 'The assistant could not answer right now. Your message was not counted. Please try again.', {
        quota: { used: r.used - 1, remaining: r.remaining + 1, reset_at: r.reset_at },
      })
    }
    const parsed = parseAnswer(raw, hasContext)
    const answer = parsed.text + allergenNote(parsed.text, details)

    await admin.rpc('finish_ai_message', { p_user: userId, p_log: logId })
    return json(200, {
      ok: true,
      data: { answer, type: parsed.type, quota: { used: r.used, remaining: r.remaining, reset_at: r.reset_at } },
    })
  } catch (err) {
    if (err instanceof AiLimitError) {
      await release().catch(() => {})
      return fail(503, 'ai_limit', `${aiLimitMessage(err.resetMs)} Your message was not counted.`, {
        quota: { used: r.used - 1, remaining: r.remaining + 1, reset_at: r.reset_at },
      })
    }
    console.error('assistant: error after reserve:', err?.name, String(err?.message || '').slice(0, 200))
    await release().catch(() => {})
    return fail(500, 'server_error', 'Something went wrong. Your message was not counted. Please try again.', {
      quota: { used: r.used - 1, remaining: r.remaining + 1, reset_at: r.reset_at },
    })
  }
}

export const handler = async (event) => {
  try {
    return await run(event)
  } catch (err) {
    console.error('assistant: unhandled error:', err?.name, String(err?.message || '').slice(0, 300))
    return fail(500, 'server_error', 'Something went wrong. Please try again.')
  }
}
