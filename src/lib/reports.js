import { supabase } from './supabase.js'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const POLL_MS = 2500
const NOT_STARTED_MS = 25000 // the job row appears within seconds if the function started
const GIVE_UP_MS = 240000

// Starts the secure background function, then polls this user's own job row (RLS) until it finishes.
// Identity is the access token; the random jobId is only a handle for this one request.
export async function generateReport(onTick) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { ok: false, message: 'Please sign in again.' }
  const jobId = crypto.randomUUID()
  try {
    const res = await fetch('/.netlify/functions/generate-plan-background', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId }),
    })
    if (res.status !== 202 && res.status !== 200) {
      const html = (res.headers.get('content-type') || '').includes('text/html')
      return { ok: false, message: html || res.status === 404
        ? 'The report service is not running. In a second terminal run "npm run dev:functions", and restart "npm run dev" so the proxy is active.'
        : `The report service replied with an unexpected response (HTTP ${res.status}). Please try again.` }
    }
  } catch {
    return { ok: false, message: 'Could not reach the report service. If you are running locally, make sure "npm run dev:functions" is running in a second terminal.' }
  }

  const started = Date.now()
  for (;;) {
    await sleep(POLL_MS)
    const elapsed = Date.now() - started
    const { data: job, error } = await supabase
      .from('plan_generation_attempts')
      .select('status, error_code, error_message, report_id')
      .eq('id', jobId)
      .maybeSingle()
    if (!error && job) {
      if (job.status === 'done' && job.report_id) return { ok: true, id: job.report_id }
      if (job.status === 'failed') return { ok: false, code: job.error_code, message: job.error_message || 'Could not generate your report. Please try again.' }
      onTick?.(elapsed)
    } else if (elapsed > NOT_STARTED_MS) {
      return { ok: false, message: 'The report could not be started. Please sign in again and try once more. If it keeps happening, the server may not be fully set up yet.' }
    }
    if (elapsed > GIVE_UP_MS) return { ok: false, message: 'The report is taking longer than expected. Please check "My Diet Plans" in a minute; if it is not there, try again.' }
  }
}

// RLS guarantees a user can only read their own reports.
export async function loadReport(id) {
  const { data, error } = await supabase.from('diet_plan_history').select('id, created_at, diet_details_snapshot, generated_plan').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export async function loadLatestReport(userId) {
  const { data, error } = await supabase
    .from('diet_plan_history')
    .select('id, created_at, generated_plan')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data
}

export const SLOT_LABELS = {
  breakfast: 'Breakfast', mid_morning_snack: 'Mid-morning snack', lunch: 'Lunch',
  evening_snack: 'Evening snack', dinner: 'Dinner', bedtime_snack: 'Bedtime snack',
}
export const SLOT_ORDER = ['breakfast', 'mid_morning_snack', 'lunch', 'evening_snack', 'dinner', 'bedtime_snack']

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

// Lightweight list for history/dashboard: pulls only the few JSON fields needed, not whole reports.
export async function listReports(userId, limit = 100) {
  const { data, error } = await supabase
    .from('diet_plan_history')
    .select('id, created_at, estimates:generated_plan->estimates, goal:diet_details_snapshot->>fitness_goal, goals:diet_details_snapshot->fitness_goals, goal_other:diet_details_snapshot->>goal_other, diet:diet_details_snapshot->>dietary_preference, weight:diet_details_snapshot->>current_weight_kg, target:diet_details_snapshot->>target_weight_kg, review:generated_plan->review')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}

// Deletes one report. RLS only allows the owner; .select() lets us confirm a row was really removed.
export async function deleteReport(id) {
  const { data, error } = await supabase.from('diet_plan_history').delete().eq('id', id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('not-deleted')
}
