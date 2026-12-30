// POST /.netlify/functions/generate-plan-background   (a Netlify BACKGROUND function: answers 202 at once, may run up to 15 minutes)
// The browser sends a random jobId, then polls plan_generation_attempts (RLS: own rows only) for status / report id.
// Verifies the caller's Supabase JWT, reads THEIR saved assessment from the database (never from the request),
// asks OpenAI for a plan, validates it, and stores it as a NEW row in diet_plan_history.
import { createClient } from '@supabase/supabase-js'
import { metabolicSummary } from '../../src/lib/metabolic.js'
import { AiLimitError, aiLimitMessage, limitResetMs } from './_shared/aiLimit.js'
import { deliverEmail } from './_shared/email.js'
import { PLAN_SCHEMA, SYSTEM_PROMPT, buildUserPayload, validatePlan, withTotals, DISCLAIMERS } from './_shared/plan.js'

const MAX_REPORTS_PER_HOUR = 5 // successful or still running
const MAX_FAILURES_PER_HOUR = 15 // counted separately: a failed attempt can still cost AI credit
const STALE_MS = 6 * 60 * 1000 // two AI calls of at most 2 minutes each: a job still 'pending' after this has died
const BUSY_MESSAGE = 'Your report is already being created. Please wait a minute, then check My Diet Plans.'
const OPENAI_TIMEOUT_MS = 120000
const TIME_BUDGET_MS = 240000 // do not start a retry after this much elapsed time
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const json = (status, body) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
})
const fail = (status, code, message) => json(status, { ok: false, error: { code, message } })

// rows: this user's attempts in the last hour, NEWEST FIRST. Returns null if allowed, otherwise the message to show, e.g.
// "You have used all 5 reports for this hour. You can try again at 10:45 pm IST (in about 23 minutes)."
export function rateLimitMessage(rows, now = Date.now()) {
  const at = (row) => new Date(row.created_at).getTime()
  const isFailed = (row) => row.status === 'failed' || (row.status === 'pending' && now - at(row) > STALE_MS)
  const failed = rows.filter(isFailed)
  const good = rows.filter((row) => !isFailed(row))
  // A slot frees up one hour after the oldest of the last MAX rows in that group.
  const goodReset = good.length >= MAX_REPORTS_PER_HOUR ? at(good[MAX_REPORTS_PER_HOUR - 1]) + 3600000 : 0
  const failReset = failed.length >= MAX_FAILURES_PER_HOUR ? at(failed[MAX_FAILURES_PER_HOUR - 1]) + 3600000 : 0
  if (!goodReset && !failReset) return null
  const resetMs = Math.ceil(Math.max(goodReset, failReset) / 60000) * 60000 // round up to a whole minute
  const mins = Math.max(1, Math.ceil((resetMs - now) / 60000))
  const time = new Date(resetMs).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true })
  const why = goodReset ? `You have used all ${MAX_REPORTS_PER_HOUR} reports for this hour.` : 'Too many report attempts have failed in the last hour.'
  return `${why} You can try again at ${time} IST (in about ${mins} minute${mins === 1 ? '' : 's'}).`
}

async function callOpenAI(payload, feedback) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: JSON.stringify(payload) },
  ]
  if (feedback?.length) {
    messages.push({ role: 'user', content: `Your previous answer failed these checks. Fix ALL of them and answer again:\n- ${feedback.join('\n- ')}` })
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS)
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL,
        messages,
        max_completion_tokens: 3000,
        response_format: { type: 'json_schema', json_schema: PLAN_SCHEMA },
      }),
    })
    if (!res.ok) {
      // Log the provider's error code/message (no user data, no request body) to help diagnose model/billing problems.
      const errBody = await res.json().catch(() => null)
      console.error('OpenAI request failed:', res.status, errBody?.error?.code || '', String(errBody?.error?.message || '').slice(0, 200))
      if (res.status === 429) throw new AiLimitError(limitResetMs(errBody, res.headers.get('retry-after')))
      return null
    }
    const data = await res.json()
    const content = data.choices?.[0]?.message?.content
    return content ? JSON.parse(content) : null
  } catch (err) {
    if (err instanceof AiLimitError) throw err // no point retrying
    console.error('OpenAI call error:', err?.name || 'error')
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function run(event, job) {
  const started = Date.now()
  if (event.httpMethod !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.')

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey || !process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) {
    console.error('Server is missing required environment variables.')
    return fail(500, 'not_configured', 'The report service is not configured yet.')
  }

  // 1. Authenticate: identity comes ONLY from the verified token.
  const token = (event.headers.authorization || event.headers.Authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return fail(401, 'unauthorized', 'Please sign in.')
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: userData, error: authErr } = await admin.auth.getUser(token)
  if (authErr || !userData?.user) return fail(401, 'unauthorized', 'Your session has expired. Please sign in again.')
  const userId = userData.user.id
  job.admin = admin
  job.userId = userId

  // 2. Rate limit: reports and failures have separate hourly caps, so our own errors do not use up a user's reports.
  const since = new Date(Date.now() - 3600 * 1000).toISOString()
  const { data: recent, error: countErr } = await admin
    .from('plan_generation_attempts')
    .select('id, created_at, status')
    .eq('user_id', userId)
    .or('error_code.is.null,error_code.not.in.(rate_limited,busy)') // refusals themselves are not counted
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(200)
  if (countErr) { console.error('Rate-limit lookup failed.'); return fail(500, 'server_error', 'Something went wrong. Please try again.') }
  // Record a refusal so the browser can show the reason.
  const refuse = async (status, code, message) => {
    await admin.from('plan_generation_attempts').insert({ id: job.id, user_id: userId, status: 'failed', error_code: code, error_message: message })
    return fail(status, code, message)
  }
  // Only one running report per user (page refreshed, second tab), so the AI is not paid twice.
  const isRunning = (r) => r.id !== job.id && r.status === 'pending' && Date.now() - new Date(r.created_at).getTime() < STALE_MS
  if (recent.some(isRunning)) return refuse(409, 'busy', BUSY_MESSAGE)
  const message = rateLimitMessage(recent)
  if (message) return refuse(429, 'rate_limited', message)
  const { error: jobErr } = await admin.from('plan_generation_attempts').insert({ id: job.id, user_id: userId, status: 'pending' })
  if (jobErr) { console.error('Could not create job row.'); return fail(409, 'server_error', 'Something went wrong. Please try again.') }
  job.created = true

  // Two requests at the same moment both pass the check above: look again now that our row exists; the earliest one wins.
  const { data: running, error: runErr } = await admin
    .from('plan_generation_attempts')
    .select('id, created_at, status')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .gte('created_at', new Date(Date.now() - STALE_MS).toISOString())
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(1)
  if (runErr) { console.error('Running-job lookup failed.'); return fail(500, 'server_error', 'Something went wrong. Please try again.') }
  if (running.some(isRunning)) return fail(409, 'busy', BUSY_MESSAGE)

  // 3. Load the user's own saved assessment.
  const { data: row, error: rowErr } = await admin.from('user_diet_details').select('*').eq('user_id', userId).maybeSingle()
  if (rowErr) return fail(500, 'server_error', 'Something went wrong. Please try again.')
  if (!row || !row.is_complete) return fail(409, 'assessment_incomplete', 'Please complete and submit your diet assessment first.')

  // 4. Estimates (same code the website uses).
  const summary = metabolicSummary(row)
  if (!summary.target?.kcal || !summary.macros) {
    return fail(422, 'needs_professional', summary.target?.note || 'We cannot generate an automatic plan from the information provided. Please speak with a qualified healthcare professional.')
  }
  const ctx = { details: row, reasons: summary.reasons, calorieTarget: summary.target.kcal, macros: summary.macros }
  const payload = buildUserPayload(ctx)

  // 5. Generate + validate (one retry with feedback if the first answer fails safety checks).
  let plan = null
  let problems = []
  let answered = false
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0 && Date.now() - started > TIME_BUDGET_MS) break
    console.log(`generate-plan: asking AI (attempt ${attempt + 1}) after ${Math.round((Date.now() - started) / 1000)}s`)
    let candidate
    try {
      candidate = await callOpenAI(payload, problems)
    } catch (err) {
      if (err instanceof AiLimitError) return fail(503, 'ai_limit', aiLimitMessage(err.resetMs))
      throw err
    }
    answered = Boolean(candidate)
    if (!candidate) { problems = ['The AI service did not return a usable answer.']; if (attempt === 0) continue; break }
    problems = validatePlan(candidate, ctx)
    if (!problems.length) { plan = withTotals(candidate); break }
    console.warn('generate-plan: plan failed validation:', problems.join(' | '))
  }
  if (!plan && !answered) return fail(502, 'ai_unavailable', 'The AI service did not give a usable answer. Please try again in a moment.')
  if (!plan) return fail(502, 'generation_failed', 'We could not produce a plan that passed our safety checks. Please try again in a moment.')

  // 6. Save as a NEW immutable history row. Never overwrite earlier reports.
  const snapshot = { ...row }
  for (const k of ['id', 'user_id', 'created_at', 'updated_at']) delete snapshot[k]
  const generated = {
    version: 1,
    generated_at: new Date().toISOString(),
    model: process.env.OPENAI_MODEL,
    estimates: {
      bmi: summary.bmi, bmi_category: summary.bmiCategory, bmr: summary.bmr, tdee: summary.tdee,
      calorie_target: summary.target.kcal, calorie_note: summary.target.note, macro_targets: summary.macros,
    },
    review: { needed: summary.reasons.length > 0, reasons: summary.reasons },
    plan,
    disclaimers: DISCLAIMERS,
  }
  const { data: saved, error: saveErr } = await admin
    .from('diet_plan_history')
    .insert({ user_id: userId, diet_details_snapshot: snapshot, generated_plan: generated })
    .select('id, created_at')
    .single()
  if (saveErr) { console.error('Saving report failed.'); return fail(500, 'save_failed', 'We could not save your report. Please try again.') }

  console.log(`generate-plan: saved report in ${Math.round((Date.now() - started) / 1000)}s`)

  // 7. Best-effort "report ready" email. The report is already saved: an email problem must never fail this request.
  let timer
  const mail = await Promise.race([
    deliverEmail(admin, {
      user: { id: userId, email: userData.user.email },
      name: row.full_name,
      kind: 'plan_created',
      key: saved.id,
      data: { reportId: saved.id, when: new Date(saved.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }) },
    }),
    new Promise((resolve) => { timer = setTimeout(() => resolve({ status: 'skipped', reason: 'timeout' }), 6000) }),
  ]).catch(() => ({ status: 'failed' }))
  clearTimeout(timer)
  console.log('generate-plan: email', mail.status, mail.reason || '')

  job.reportId = saved.id
  return json(200, { ok: true, data: { id: saved.id, created_at: saved.created_at } })
}

// Background function: the HTTP response is ignored by Netlify (it answers 202 itself), so the outcome is written to the job row.
export const handler = async (event) => {
  const job = { id: null, admin: null, userId: null, created: false, reportId: null }
  let res
  try {
    let jobId = null
    try { jobId = JSON.parse(event.body || '{}').jobId } catch { /* ignore */ }
    if (typeof jobId !== 'string' || !UUID_RE.test(jobId)) { console.error('generate-plan: missing or invalid jobId'); return fail(400, 'bad_request', 'Invalid request.') }
    job.id = jobId
    res = await run(event, job)
  } catch (err) {
    console.error('generate-plan: unhandled error:', err?.name, String(err?.message || '').slice(0, 300))
    res = fail(500, 'server_error', 'Something went wrong while creating your report. Please try again.')
  }
  if (job.created) {
    let body = {}
    try { body = JSON.parse(res.body) } catch { /* ignore */ }
    const patch = body.ok
      ? { status: 'done', report_id: job.reportId }
      : { status: 'failed', error_code: body.error?.code || 'server_error', error_message: body.error?.message || 'Something went wrong. Please try again.' }
    const { error } = await job.admin.from('plan_generation_attempts').update(patch).eq('id', job.id).eq('user_id', job.userId)
    if (error) console.error('generate-plan: could not update job row')
  }
  return res
}
