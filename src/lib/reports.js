import { supabase } from './supabase.js'

// Calls the secure Netlify function. Identity is the access token; no user id is ever sent.
export async function generateReport() {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { ok: false, message: 'Please sign in again.' }
  try {
    const res = await fetch('/.netlify/functions/generate-plan', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    })
    const isJson = (res.headers.get('content-type') || '').includes('application/json')
    const body = isJson ? await res.json().catch(() => null) : null
    if (body?.ok) return { ok: true, id: body.data.id }
    if (!body && res.status !== 404 && !(res.headers.get('content-type') || '').includes('text/html')) {
      // The function answered but not with our JSON: it crashed or timed out.
      return { ok: false, message: `The report service replied with an unexpected response (HTTP ${res.status}). It may have timed out; check the function terminal for details and try again.` }
    }
    if (!body) {
      // HTML/404: the request never reached the function (plain `npm run dev` serves no functions).
      return { ok: false, message: 'The report service is not running. In a second terminal run "npm run dev:functions", and restart "npm run dev" so the proxy is active.' }
    }
    return { ok: false, code: body?.error?.code, message: body?.error?.message || 'Could not generate your report. Please try again.' }
  } catch {
    return { ok: false, message: 'Could not reach the report service. If you are running locally, make sure "npm run dev:functions" is running in a second terminal.' }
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
