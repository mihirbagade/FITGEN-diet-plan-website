// Metabolic estimates. All outputs are ESTIMATES for general education, not medical advice.
//
// BMI        = weight(kg) / height(m)^2. Does not distinguish muscle from fat; less reliable for
//              athletes, older adults and some ethnic groups.
// BMR        = Mifflin-St Jeor (1990) by default:
//                male   10w + 6.25h - 5a + 5
//                female 10w + 6.25h - 5a - 161
//                other  midpoint of the two (-78)
//              If body-fat % is provided we use Katch-McArdle instead: 370 + 21.6 x lean mass(kg).
//              Both typically carry an error of roughly +/-10%.
// TDEE       = BMR x activity factor (Harris-Benedict style multipliers). Activity self-reports
//              are often over-estimated, so treat the result as a starting point.
// Calories   = TDEE adjusted for the goal (about -15% fat loss, +10% muscle gain), never below a
//              conservative minimum.

export const ACTIVITY_FACTORS = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725, extra: 1.9 }

const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v))

export function calcBMI(weightKg, heightCm) {
  const w = num(weightKg), h = num(heightCm)
  if (!w || !h) return null
  const m = h / 100
  return Math.round((w / (m * m)) * 10) / 10
}

export function bmiCategory(bmi) {
  if (bmi == null) return ''
  if (bmi < 18.5) return 'Below the typical range'
  if (bmi < 25) return 'Within the typical range'
  if (bmi < 30) return 'Above the typical range'
  return 'Well above the typical range'
}

export function calcBMR({ weightKg, heightCm, age, gender, bodyFatPct }) {
  const w = num(weightKg), h = num(heightCm), a = num(age), bf = num(bodyFatPct)
  if (!w || !h || !a) return null
  if (bf) {
    const lean = w * (1 - bf / 100)
    return { value: Math.round(370 + 21.6 * lean), formula: 'Katch-McArdle (uses your body-fat %)' }
  }
  if (!gender) return null
  const offset = gender === 'male' ? 5 : gender === 'female' ? -161 : -78
  return { value: Math.round(10 * w + 6.25 * h - 5 * a + offset), formula: 'Mifflin-St Jeor' }
}

export function calcTDEE(bmr, activityLevel) {
  const f = ACTIVITY_FACTORS[activityLevel]
  if (!bmr || !f) return null
  return Math.round(bmr * f)
}

// Returns { kcal, note } or { kcal: null, note } when a personalised target should not be given automatically.
export function calcCalorieTarget({ tdee, goal, gender, conditions = [], flagged = false }) {
  if (!tdee) return null
  if (conditions.includes('pregnancy') || conditions.includes('eating_disorder')) {
    return {
      kcal: null,
      note: 'Because of the situation you selected, we do not give an automatic calorie target. Please speak with a qualified healthcare professional first.',
    }
  }
  // When professional review is recommended we do NOT apply a deficit or surplus automatically.
  const factor = flagged ? 1 : goal === 'fat_loss' ? 0.85 : goal === 'muscle_gain' ? 1.1 : 1
  let kcal = Math.round((tdee * factor) / 10) * 10
  let note = flagged && (goal === 'fat_loss' || goal === 'muscle_gain')
    ? 'Because professional review is recommended for you, this is a maintenance-level estimate rather than a deficit or surplus.'
    : ''
  const floor = gender === 'male' ? 1500 : 1200
  if (kcal < floor) {
    kcal = floor
    note = `Raised to a conservative minimum of ${floor} kcal/day; very low intakes should only be followed under professional supervision.`
  }
  return { kcal, note }
}

// Reasons this person should have a qualified professional review any plan.
export const CONDITION_LABELS = {
  diabetes: 'Diabetes',
  hypertension: 'Hypertension (high blood pressure)',
  thyroid: 'Thyroid disorder',
  digestive: 'Digestive condition',
  pregnancy: 'Pregnant or breastfeeding',
  eating_disorder: 'Current or past eating disorder',
  other: 'Other health condition',
}

export function reviewReasons(v) {
  const reasons = []
  for (const c of v.health_conditions || []) reasons.push(CONDITION_LABELS[c] || c)
  if (v.other_conditions?.trim() && !(v.health_conditions || []).includes('other')) reasons.push('Other health condition')
  if (v.nutritional_deficiencies?.trim()) reasons.push('Known nutritional deficiency')
  if (v.medications?.trim()) reasons.push('Taking medication')
  const age = num(v.age)
  if (age && age >= 65) reasons.push('Age 65 or over')
  const bmi = calcBMI(v.current_weight_kg, v.height_cm)
  if (bmi && bmi < 18.5) reasons.push('Current BMI below 18.5')
  const targetBmi = calcBMI(v.target_weight_kg, v.height_cm)
  if (targetBmi && targetBmi < 18.5) reasons.push('Target weight gives a BMI below 18.5')
  return [...new Set(reasons)]
}

// Macro targets. Deterministic (not AI-generated): protein by body weight and goal, fat ~28% of energy,
// carbohydrate fills the remainder. Protein is capped at 30% of energy.
export function calcMacros({ kcal, weightKg, goal, flagged = false }) {
  const w = num(weightKg)
  if (!kcal || !w) return null
  const perKg = flagged ? 1.0 : goal === 'muscle_gain' ? 1.8 : goal === 'fat_loss' || goal === 'athletic' ? 1.6 : 1.2
  const protein = Math.min(Math.round(w * perKg), Math.round((kcal * 0.3) / 4))
  const fat = Math.round((kcal * 0.28) / 9)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  const pct = (g, k) => Math.round(((g * k) / kcal) * 100)
  return { protein_g: protein, carbs_g: carbs, fat_g: fat, protein_pct: pct(protein, 4), carbs_pct: pct(carbs, 4), fat_pct: pct(fat, 9) }
}

// Several goals can be ticked; the first of these that is ticked is the "primary" goal used for calories and macros.
const GOAL_PRIORITY = ['fat_loss', 'muscle_gain', 'athletic', 'general_health', 'maintenance', 'other']
export const primaryGoal = (goals) => GOAL_PRIORITY.find((g) => (goals || []).includes(g)) || null

// Full metabolic summary from form values.
export function metabolicSummary(v) {
  const bmi = calcBMI(v.current_weight_kg, v.height_cm)
  const bmr = calcBMR({ weightKg: v.current_weight_kg, heightCm: v.height_cm, age: v.age, gender: v.gender })
  const tdee = calcTDEE(bmr?.value, v.activity_level)
  const reasons = reviewReasons(v)
  const target = calcCalorieTarget({ tdee, goal: primaryGoal(v.fitness_goals) || v.fitness_goal, gender: v.gender, conditions: v.health_conditions || [], flagged: reasons.length > 0 })
  const macros = target?.kcal ? calcMacros({ kcal: target.kcal, weightKg: v.current_weight_kg, goal: primaryGoal(v.fitness_goals) || v.fitness_goal, flagged: reasons.length > 0 }) : null
  return { bmi, bmiCategory: bmiCategory(bmi), bmr, tdee, target, macros, reasons }
}
