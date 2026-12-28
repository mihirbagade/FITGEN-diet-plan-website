import { supabase } from './supabase.js'
import { primaryGoal, reviewReasons } from './metabolic.js'

export const STEPS = [
  { id: 'personal', title: 'Personal information', short: 'Personal', icon: '👤', desc: 'The basics we need to estimate your energy needs.' },
  { id: 'metabolic', title: 'Metabolic information', short: 'Metabolic', icon: '🔥', desc: 'Your BMI and BMR, calculated from your answers.' },
  { id: 'activity', title: 'Activity & lifestyle', short: 'Lifestyle', icon: '🏃', desc: 'How active you are day to day, and how you sleep and cope.' },
  { id: 'health', title: 'Health & medical history', short: 'Health', icon: '🩺', desc: 'Helps us avoid unsuitable suggestions. Everything here is optional.' },
  { id: 'goals', title: 'Fitness goals', short: 'Goals', icon: '🎯', desc: 'What you want your plan to help you achieve.' },
  { id: 'food', title: 'Food preferences', short: 'Food', icon: '🥗', desc: 'Your diet, allergies and the foods you like or avoid.' },
  { id: 'pantry', title: 'Foods you eat & have at home', short: 'Pantry', icon: '🧺', desc: 'Tick the foods you regularly eat or can easily get. Your plan will use them, and future reports can tell you what to keep, add or cut back.' },
  { id: 'final', title: 'Final preferences', short: 'Final', icon: '🕒', desc: 'Meal timings, cooking habits and anything else we should know.' },
  { id: 'review', title: 'Review & submit', short: 'Review', icon: '✅', desc: 'Check your answers, then submit to save them.' },
]

export const OPTIONS = {
  gender: [['female', 'Female'], ['male', 'Male'], ['other', 'Other / prefer not to say']],
  activity: [
    ['sedentary', 'Sedentary', 'Desk job, little or no exercise'],
    ['light', 'Lightly active', 'Light exercise 1–3 days/week'],
    ['moderate', 'Moderately active', 'Moderate exercise 3–5 days/week'],
    ['very', 'Very active', 'Hard exercise 6–7 days/week'],
    ['extra', 'Highly active', 'Very hard exercise or a physical job plus training'],
  ],
  activityTypes: [['walking', 'Walking'], ['running', 'Running / cardio'], ['gym', 'Gym / weights'], ['yoga', 'Yoga / stretching'], ['sports', 'Sports'], ['cycling_swimming', 'Cycling / swimming'], ['none', 'None']],
  stress: [['low', 'Low'], ['moderate', 'Moderate'], ['high', 'High']],
  conditions: [
    ['diabetes', 'Diabetes'], ['hypertension', 'Hypertension'], ['thyroid', 'Thyroid disorder'],
    ['digestive', 'Digestive condition'], ['pregnancy', 'Pregnant or breastfeeding'],
    ['eating_disorder', 'Current or past eating disorder'], ['other', 'Other (describe below)'],
  ],
  goals: [['fat_loss', 'Fat loss'], ['muscle_gain', 'Muscle gain'], ['maintenance', 'Weight maintenance'], ['general_health', 'General health improvement'], ['athletic', 'Athletic performance'], ['other', 'Other']],
  diet: [['vegetarian', 'Vegetarian'], ['non_vegetarian', 'Non-vegetarian']],
  budget: [['low', 'Budget-friendly'], ['medium', 'Moderate'], ['high', 'Flexible']],
  cooking: [['daily', 'Every day'], ['some_days', 'Some days'], ['rarely', 'Rarely']],
  eating: [['home', 'Mostly home-cooked'], ['mixed', 'A mix'], ['outside', 'Mostly eating out']],
}

const NUMERIC = ['age', 'height_cm', 'current_weight_kg', 'target_weight_kg', 'target_body_fat_pct', 'body_fat_pct', 'muscle_mass_kg', 'waist_cm', 'exercise_frequency', 'sleep_hours', 'meals_per_day']
const ARRAYS = ['foods_carbs', 'foods_proteins', 'foods_fats', 'foods_vitamins', 'foods_minerals', 'fitness_goals', 'measurements_unknown', 'activity_types', 'health_conditions']
const TEXT = [
  'full_name', 'email', 'gender', 'body_composition_notes', 'activity_level', 'work_routine', 'stress_level', 'daily_schedule',
  'other_conditions', 'nutritional_deficiencies', 'medications', 'medical_history', 'fitness_goal', 'goal_other', 'goal_description',
  'dietary_preference', 'allergies', 'intolerances', 'foods_liked', 'foods_disliked', 'foods_to_avoid', 'preferred_cuisine', 'budget',
  'food_availability', 'water_intake', 'foods_other', 'meal_timings', 'cooking_availability', 'eating_style', 'supplement_use', 'additional_instructions',
]

export const EMPTY = Object.fromEntries([
  ...NUMERIC.map((k) => [k, '']), ...TEXT.map((k) => [k, '']), ...ARRAYS.map((k) => [k, []]),
])

// DB row -> form values (nulls become empty strings, numbers become strings).
export function fromRow(row) {
  const v = { ...EMPTY }
  if (!row) return v
  for (const k of [...NUMERIC, ...TEXT]) v[k] = row[k] == null ? '' : String(row[k])
  for (const k of ARRAYS) v[k] = Array.isArray(row[k]) ? row[k] : []
  if (!v.fitness_goals.length && v.fitness_goal) v.fitness_goals = [v.fitness_goal] // saved before multi-select existed
  return v
}

// Form values -> DB columns (empty strings become null, numeric strings become numbers).
export function toRow(v) {
  const r = {}
  for (const k of NUMERIC) r[k] = v[k] === '' ? null : Number(v[k])
  for (const k of TEXT) r[k] = typeof v[k] === 'string' && v[k].trim() !== '' ? v[k].trim() : null
  for (const k of ARRAYS) r[k] = v[k]
  r.fitness_goal = primaryGoal(v.fitness_goals) // the calorie/macro maths uses one goal
  return r
}

const inRange = (val, min, max) => val !== '' && Number(val) >= min && Number(val) <= max
const req = (v) => (v === '' || v === null || v === undefined || (Array.isArray(v) && v.length === 0))
const tooLong = (s, n) => typeof s === 'string' && s.length > n

// Readable goal list for a form-values object or a saved snapshot (older reports only have the single goal).
export function goalText(d) {
  const list = d?.fitness_goals?.length ? d.fitness_goals : d?.fitness_goal ? [d.fitness_goal] : []
  return list.map((g) => (g === 'other' ? d.goal_other || 'Other' : OPTIONS.goals.find((o) => o[0] === g)?.[1] || g)).join(', ')
}

// Returns { fieldName: 'message' } for the given step. Empty object = valid.
export function validateStep(stepId, v) {
  const e = {}
  if (stepId === 'personal') {
    if (!v.full_name.trim()) e.full_name = 'Please enter your name.'
    if (!inRange(v.age, 18, 100) || !Number.isInteger(Number(v.age))) e.age = 'Enter a whole number from 18 to 100. FITGEN is for adults.'
    if (req(v.gender)) e.gender = 'Please choose an option.'
    if (!inRange(v.height_cm, 100, 250)) e.height_cm = 'Enter your height in cm (100–250).'
    if (!inRange(v.current_weight_kg, 30, 300)) e.current_weight_kg = 'Enter your weight in kg (30–300).'
    if (!inRange(v.target_weight_kg, 30, 300)) e.target_weight_kg = 'Enter a target weight in kg (30–300).'
    if (!req(v.target_body_fat_pct) && !inRange(v.target_body_fat_pct, 3, 60)) e.target_body_fat_pct = 'Enter a value from 3 to 60 %, or leave it blank.'
  }
  if (stepId === 'activity') {
    if (req(v.activity_level)) e.activity_level = 'Please choose your activity level.'
    if (v.exercise_frequency !== '' && !(inRange(v.exercise_frequency, 0, 7) && Number.isInteger(Number(v.exercise_frequency)))) e.exercise_frequency = 'Enter 0–7 days.'
    if (v.sleep_hours !== '' && !inRange(v.sleep_hours, 3, 14)) e.sleep_hours = 'Enter 3–14 hours.'
    for (const k of ['work_routine', 'daily_schedule']) if (tooLong(v[k], 1000)) e[k] = 'Please keep this under 1000 characters.'
  }
  if (stepId === 'health') {
    if (v.health_conditions.includes('other') && !v.other_conditions.trim()) e.other_conditions = 'Please describe the other condition.'
    for (const k of ['other_conditions', 'nutritional_deficiencies', 'medications']) if (tooLong(v[k], 1000)) e[k] = 'Please keep this under 1000 characters.'
    if (tooLong(v.medical_history, 2000)) e.medical_history = 'Please keep this under 2000 characters.'
  }
  if (stepId === 'goals') {
    if (req(v.fitness_goals)) e.fitness_goals = 'Please choose at least one goal.'
    else if (v.fitness_goals.includes('maintenance') && (v.fitness_goals.includes('fat_loss') || v.fitness_goals.includes('muscle_gain'))) e.fitness_goals = 'Weight maintenance can’t be combined with fat loss or muscle gain. Please untick one.'
    if (v.fitness_goals.includes('other') && !v.goal_other.trim()) e.goal_other = 'Please describe your goal.'
    if (tooLong(v.goal_description, 1000)) e.goal_description = 'Please keep this under 1000 characters.'
  }
  if (stepId === 'food') {
    if (req(v.dietary_preference)) e.dietary_preference = 'Please choose vegetarian or non-vegetarian.'
    if (!(inRange(v.meals_per_day, 2, 6) && Number.isInteger(Number(v.meals_per_day)))) e.meals_per_day = 'Choose 2–6 meals per day.'
    for (const k of ['allergies', 'intolerances', 'foods_liked', 'foods_disliked', 'foods_to_avoid', 'food_availability']) if (tooLong(v[k], 1000)) e[k] = 'Please keep this under 1000 characters.'
  }
  if (stepId === 'final') {
    if (tooLong(v.additional_instructions, 1500)) e.additional_instructions = 'Please keep this under 1500 characters.'
  }
  return e
}

export function firstInvalidStep(v) {
  for (const s of STEPS) {
    if (s.id === 'metabolic' || s.id === 'review') continue
    if (Object.keys(validateStep(s.id, v)).length) return s.id
  }
  return null
}

export async function loadDietDetails(userId) {
  const { data, error } = await supabase.from('user_diet_details').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return data
}

// Upserts the user's single assessment row. user_id comes from the verified session; RLS enforces ownership.
export async function saveDietDetails(userId, values, { step, complete = false, consent = false }) {
  const reasons = reviewReasons(values)
  const row = {
    user_id: userId,
    ...toRow(values),
    needs_professional_review: reasons.length > 0,
    review_reasons: reasons,
    form_step: step,
  }
  if (complete) {
    row.is_complete = true
    row.submitted_at = new Date().toISOString()
    if (consent) row.health_data_consent_at = new Date().toISOString()
  }
  const { data, error } = await supabase.from('user_diet_details').upsert(row, { onConflict: 'user_id' }).select().single()
  if (error) throw error
  return data
}
