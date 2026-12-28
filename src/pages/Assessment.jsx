import { useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { requestEmail } from '../lib/email.js'
import { EMPTY, OPTIONS, STEPS, fromRow, goalText, loadDietDetails, saveDietDetails, validateStep, firstInvalidStep } from '../lib/assessment.js'
import { metabolicSummary, reviewReasons, CONDITION_LABELS } from '../lib/metabolic.js'
import '../assessment.css'
import CountUp from '../components/CountUp.jsx'
import { FOOD_GROUPS, WATER_OPTIONS } from '../lib/foodOptions.js'
import { TextField, NumberField, SelectField, TextAreaField, RadioGroup, CheckboxGroup, Explainer } from '../components/Fields.jsx'

const label = (list, v) => list.find((o) => o[0] === v)?.[1] || ''

export default function Assessment() {
  const { user, profile, displayName, email, updateProfile } = useAuth()
  const userId = user.id

  const [values, setValues] = useState(EMPTY)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('loading') // loading | ready | saving | done | loadError
  const [notice, setNotice] = useState('')
  const [consent, setConsent] = useState(false)
  const [hadSaved, setHadSaved] = useState(false)

  // Load any previously saved answers, otherwise prefill name/email from the Google account.
  useEffect(() => {
    let cancelled = false
    loadDietDetails(userId)
      .then((row) => {
        if (cancelled) return
        const v = fromRow(row)
        if (!v.full_name) v.full_name = profile?.full_name || displayName || ''
        v.email = email || v.email
        setValues(v)
        setHadSaved(Boolean(row))
        // saved progress from before the Body step was removed: steps after it moved up by one
        const saved = row?.form_step || 0
        setStep(row && !row.is_complete ? Math.min((saved >= 2 ? saved - 1 : saved) + (saved >= 6 ? 1 : 0), STEPS.length - 1) : 0)
        setStatus('ready')
      })
      .catch(() => { if (!cancelled) setStatus('loadError') })
    return () => { cancelled = true }
    // Run once per signed-in user; profile/email only seed defaults.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  const set = (k) => (val) => {
    setValues((p) => ({ ...p, [k]: val }))
    setErrors((p) => (p[k] ? { ...p, [k]: undefined } : p))
    setNotice('')
  }

  const current = STEPS[step]
  const summary = useMemo(() => metabolicSummary(values), [values])
  const reasons = useMemo(() => reviewReasons(values), [values])
  const percent = Math.round((step / (STEPS.length - 1)) * 100)

  async function persist(nextStep, opts = {}) {
    setStatus('saving')
    try {
      await saveDietDetails(userId, values, { step: nextStep, ...opts })
      setHadSaved(true)
      setStatus('ready')
      return true
    } catch {
      setStatus('ready')
      setNotice('We could not save your answers. Please check your connection and try again.')
      return false
    }
  }

  async function handleSaveProgress() {
    if (await persist(step)) setNotice('Progress saved. You can leave and continue later.')
  }

  async function next() {
    const e = validateStep(current.id, values)
    setErrors(e)
    if (Object.keys(e).length) return
    // Auto-save partial progress on each step.
    if (await persist(step + 1)) {
      setStep(step + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function goToStep(i) {
    if (i >= step || saving) return
    setStep(i)
    setErrors({})
    setNotice('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function back() {
    setStep(Math.max(0, step - 1))
    setErrors({})
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function submit() {
    const bad = firstInvalidStep(values)
    if (bad) {
      setStep(STEPS.findIndex((s) => s.id === bad))
      setErrors(validateStep(bad, values))
      setNotice('Please complete the highlighted section first.')
      return
    }
    if (!consent) { setNotice('Please tick the confirmation box to continue.'); return }
    if (await persist(STEPS.length - 1, { complete: true, consent: true })) {
      // Keep the account name in sync with what the user confirmed.
      if (values.full_name.trim() && values.full_name.trim() !== profile?.full_name) await updateProfile({ full_name: values.full_name.trim() })
      requestEmail('profile_updated') // best effort, silent; the server limits this to one email per day
      setStatus('done')
      window.scrollTo({ top: 0 })
    }
  }

  if (status === 'loading') return <div className="page-loading" role="status">Loading your assessment…</div>
  if (status === 'loadError') {
    return (
      <section className="section page-narrow"><div className="container"><div className="auth-card">
        <h1>Couldn’t load your assessment</h1>
        <p>Please check that the database migrations have been run in Supabase, then refresh the page.</p>
      </div></div></section>
    )
  }
  if (status === 'done') {
    return (
      <section className="section page-narrow assessment"><div className="container"><div className="auth-card rv-pop">
        <h1>Assessment saved <span className="saved-tick" aria-hidden="true">✓</span></h1>
        <p>Your answers are stored securely and linked to your account. You can now generate your personalised diet report.</p>
        <Link to="/generate-report" className="btn btn-primary">Generate my diet report</Link>
        <Link to="/dashboard" className="btn btn-outline">Go to dashboard</Link>
        <button className="btn btn-outline" onClick={() => { setStatus('ready'); setStep(0) }}>Edit my answers</button>
      </div></div></section>
    )
  }

  const e = errors
  const saving = status === 'saving'

  return (
    <section className="section assessment">
      <div className="container assessment-wrap">
        <header className="assessment-head rv">
          <h1>Diet assessment</h1>
          <p>{hadSaved ? 'Your saved answers are loaded. Update anything that has changed.' : 'Answer a few questions so we can build your personalised plan.'}</p>
          <p className="assessment-privacy">🔒 Private to you. Your progress is saved each time you press Next.</p>
        </header>

        <nav className="steps-nav rv" style={{ '--i': 1 }} aria-label="Assessment sections">
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Form progress">
            <div className="progress-bar" style={{ width: `${percent}%` }} />
          </div>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.id} className={i === step ? 'current' : i < step ? 'done' : ''}>
                <button type="button" className="step-btn" onClick={() => goToStep(i)} disabled={i >= step || saving}
                  aria-current={i === step ? 'step' : undefined} aria-label={`${s.title}${i < step ? ' (completed, click to edit)' : ''}`}>
                  <span className="step-dot" aria-hidden="true">{i < step ? '✓' : i + 1}</span>
                  <span className="step-name">{s.short}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="form-card step-anim" key={step}>
          <div className="step-head">
            <span className="step-icon" aria-hidden="true">{current.icon}</span>
            <div>
              <p className="step-count">Step {step + 1} of {STEPS.length} · {percent}% complete</p>
              <h2>{current.title}</h2>
              <p className="step-desc">{current.desc}</p>
            </div>
          </div>

          {current.id === 'personal' && (
            <div className="form-grid">
              <TextField label="Full name" required value={values.full_name} onChange={set('full_name')} error={e.full_name} maxLength={120} hint="Prefilled from your Google account; you can change it." />
              <TextField label="Email" value={values.email} readOnly onChange={() => {}} hint="From your Google account." />
              <NumberField label="Age" unit="years" required value={values.age} onChange={set('age')} error={e.age} min={18} max={100} step={1} hint="FITGEN is designed for adults (18+)." />
              <SelectField label="Gender" required value={values.gender} onChange={set('gender')} options={OPTIONS.gender} error={e.gender} hint="Used only in the BMR formula." />
              <NumberField label="Height" unit="cm" required value={values.height_cm} onChange={set('height_cm')} error={e.height_cm} min={100} max={250} />
              <NumberField label="Current body weight" unit="kg" required value={values.current_weight_kg} onChange={set('current_weight_kg')} error={e.current_weight_kg} min={30} max={300} />
              <NumberField label="Target body weight" unit="kg" required value={values.target_weight_kg} onChange={set('target_weight_kg')} error={e.target_weight_kg} min={30} max={300} />
              <NumberField label="Target body fat" unit="%" value={values.target_body_fat_pct} onChange={set('target_body_fat_pct')} error={e.target_body_fat_pct} min={3} max={60} hint="Optional. Leave blank if you don't have a target." />
            </div>
          )}

          {current.id === 'metabolic' && (
            <>
              <p className="step-intro">These are <strong>estimates calculated from your answers</strong>, not measurements. Nothing to fill in here.</p>
              <div className="stat-grid">
                <div className="stat"><span>BMI</span><strong>{summary.bmi ?? '—'}</strong><small>{summary.bmiCategory}</small></div>
                <div className="stat"><span>BMR (estimate)</span><strong>{summary.bmr ? `${summary.bmr.value} kcal` : '—'}</strong><small>{summary.bmr?.formula}</small></div>
              </div>
              <Explainer title="What is BMI?">Body Mass Index = weight ÷ height². It is a rough screening number. It can’t tell muscle from fat and is less reliable for athletes, older adults and some ethnic groups.</Explainer>
              <Explainer title="What is BMR?">Basal Metabolic Rate is the energy your body uses at complete rest. We use the Mifflin-St Jeor equation. Real values commonly differ by around ±10%.</Explainer>
              <Explainer title="What is TDEE?">Total Daily Energy Expenditure = BMR × an activity factor. It is calculated once you choose your activity level in the next section, and shown on the review screen together with your estimated daily calories.</Explainer>
            </>
          )}

          {current.id === 'activity' && (
            <>
              <RadioGroup label="Activity level" required value={values.activity_level} onChange={set('activity_level')} options={OPTIONS.activity} error={e.activity_level} hint="Be realistic — people tend to overestimate how active they are." />
              <CheckboxGroup label="Types of physical activity" values={values.activity_types} onChange={set('activity_types')} options={OPTIONS.activityTypes} />
              <div className="form-grid">
                <NumberField label="Exercise frequency" unit="days/week" value={values.exercise_frequency} onChange={set('exercise_frequency')} error={e.exercise_frequency} min={0} max={7} step={1} />
                <NumberField label="Sleep duration" unit="hours/night" value={values.sleep_hours} onChange={set('sleep_hours')} error={e.sleep_hours} min={3} max={14} step={0.5} />
              </div>
              <RadioGroup label="Stress level" value={values.stress_level} onChange={set('stress_level')} options={OPTIONS.stress} />
              <TextAreaField label="Daily work routine" value={values.work_routine} onChange={set('work_routine')} error={e.work_routine} hint="E.g. desk job 9–6, shift work, on my feet all day." />
              <TextAreaField label="Daily schedule" value={values.daily_schedule} onChange={set('daily_schedule')} error={e.daily_schedule} hint="Wake-up time, work hours, workout time, bedtime." />
            </>
          )}

          {current.id === 'health' && (
            <>
              <div className="alert alert-warn">
                <strong>Why we ask:</strong> so the plan avoids unsuitable suggestions and we can flag when you should check with a professional.
                This is sensitive information: it is visible only to you, and only what you enter here is stored. Everything on this page is optional. FITGEN does not diagnose conditions or advise on medication.
              </div>
              <CheckboxGroup label="Do any of these apply to you?" values={values.health_conditions} onChange={set('health_conditions')} options={OPTIONS.conditions} />
              <TextAreaField label="Other health conditions" required={values.health_conditions.includes('other')} value={values.other_conditions} onChange={set('other_conditions')} error={e.other_conditions} />
              <TextAreaField label="Known nutritional deficiencies" value={values.nutritional_deficiencies} onChange={set('nutritional_deficiencies')} error={e.nutritional_deficiencies} hint="E.g. low iron or vitamin D, as told by a doctor." />
              <TextAreaField label="Current medications" value={values.medications} onChange={set('medications')} error={e.medications} />
              <TextAreaField label="Relevant medical history" value={values.medical_history} onChange={set('medical_history')} error={e.medical_history} maxLength={2000} rows={4} />
              {reasons.length > 0 && (
                <div className="alert alert-info" role="status">
                  Based on your answers, we’ll recommend you have any plan reviewed by a qualified healthcare professional. We won’t automatically apply a restrictive diet.
                </div>
              )}
            </>
          )}

          {current.id === 'pantry' && (
            <>
              <p className="step-intro">Tick <strong>everything that applies</strong> in each list: foods you eat regularly or can easily get. It is fine to leave a list empty. We use this to build your plan from what you actually have, and later reports can suggest what to keep, add or reduce.</p>
              {FOOD_GROUPS.map((g) => (
                <PantryGroup key={g.key} group={g} values={values[g.key]} onChange={set(g.key)} />
              ))}
              <SelectField label="Water you drink in a day" value={values.water_intake} onChange={set('water_intake')} options={WATER_OPTIONS} hint="Includes plain water, not tea, coffee or juice." />
              <TextAreaField label="Other foods you have or eat regularly" value={values.foods_other} onChange={set('foods_other')} hint="Anything that isn't in the lists above." />
            </>
          )}

          {current.id === 'goals' && (
            <>
              <CheckboxGroup label="Your fitness goals" required hint="You can choose more than one." values={values.fitness_goals} onChange={set('fitness_goals')} options={OPTIONS.goals} error={e.fitness_goals} />
              {values.fitness_goals.includes('other') && <TextField label="Describe your goal" required value={values.goal_other} onChange={set('goal_other')} error={e.goal_other} maxLength={300} />}
              <TextAreaField label="Your goal in your own words" value={values.goal_description} onChange={set('goal_description')} error={e.goal_description} hint="Anything that helps us understand what you want to achieve." />
            </>
          )}

          {current.id === 'food' && (
            <>
              <RadioGroup label="Dietary preference" required value={values.dietary_preference} onChange={set('dietary_preference')} options={OPTIONS.diet} error={e.dietary_preference} />
              <div className="form-grid">
                <NumberField label="Meals per day" required value={values.meals_per_day} onChange={set('meals_per_day')} error={e.meals_per_day} min={2} max={6} step={1} hint="2 to 6." />
                <SelectField label="Food availability & budget" value={values.budget} onChange={set('budget')} options={OPTIONS.budget} />
              </div>
              <TextAreaField label="Food allergies" value={values.allergies} onChange={set('allergies')} error={e.allergies} hint="Your plan will exclude these. E.g. peanuts, shellfish." />
              <TextAreaField label="Food intolerances" value={values.intolerances} onChange={set('intolerances')} error={e.intolerances} hint="E.g. lactose, gluten." />
              <TextAreaField label="Foods you like" value={values.foods_liked} onChange={set('foods_liked')} error={e.foods_liked} />
              <TextAreaField label="Foods you dislike" value={values.foods_disliked} onChange={set('foods_disliked')} error={e.foods_disliked} />
              <TextAreaField label="Foods you want to avoid" value={values.foods_to_avoid} onChange={set('foods_to_avoid')} error={e.foods_to_avoid} hint="For any reason (religious, ethical, personal)." />
              <div className="form-grid">
                <TextField label="Preferred cuisine" value={values.preferred_cuisine} onChange={set('preferred_cuisine')} maxLength={300} hint="E.g. North Indian, South Indian, Mediterranean." />
              </div>
              <TextAreaField label="Food availability notes" value={values.food_availability} onChange={set('food_availability')} error={e.food_availability} hint="E.g. ingredients that are hard to get where you live." />
            </>
          )}

          {current.id === 'final' && (
            <>
              <TextAreaField label="Preferred meal timings" value={values.meal_timings} onChange={set('meal_timings')} hint="E.g. breakfast 8:00, lunch 13:00, dinner 20:00." rows={2} maxLength={500} />
              <RadioGroup label="Cooking availability" value={values.cooking_availability} onChange={set('cooking_availability')} options={OPTIONS.cooking} />
              <RadioGroup label="Home-cooked or eating out" value={values.eating_style} onChange={set('eating_style')} options={OPTIONS.eating} />
              <TextAreaField label="Supplement use" value={values.supplement_use} onChange={set('supplement_use')} rows={2} maxLength={500} hint="What you already take, if anything. FITGEN does not prescribe supplements." />
              <TextAreaField label="Additional instructions" value={values.additional_instructions} onChange={set('additional_instructions')} error={e.additional_instructions} maxLength={1500} />
            </>
          )}

          {current.id === 'review' && (
            <ReviewStep values={values} summary={summary} reasons={reasons} goTo={(id) => setStep(STEPS.findIndex((s) => s.id === id))} consent={consent} setConsent={setConsent} />
          )}

          {notice && <div className="alert alert-info" role="status">{notice}</div>}

          <div className="form-actions">
            <button className="btn btn-outline" onClick={back} disabled={step === 0 || saving}>← Previous</button>
            <button className="btn btn-outline" onClick={handleSaveProgress} disabled={saving}>{saving ? 'Saving…' : 'Save progress'}</button>
            {current.id !== 'review'
              ? <button className="btn btn-primary" onClick={next} disabled={saving}>Next →</button>
              : <button className="btn btn-primary" onClick={submit} disabled={saving}>Submit assessment</button>}
          </div>
        </div>
      </div>
    </section>
  )
}

// A card per food group: ticking its box opens the list of foods. Unticking closes it and clears that group's choices.
function PantryGroup({ group: g, values, onChange }) {
  const [open, setOpen] = useState(values.length > 0)
  const panelId = useId()
  const toggle = (on) => { setOpen(on); if (!on) onChange([]) }
  return (
    <div className={`pantry-card${open ? ' open' : ''}`}>
      <label className="pantry-head">
        <input type="checkbox" checked={open} onChange={(e) => toggle(e.target.checked)} aria-expanded={open} aria-controls={panelId} />
        <span className="pantry-box" aria-hidden="true" />
        <span className="pantry-title"><strong>{g.title}</strong><small>{g.hint}</small></span>
        <span className="pantry-count">{open ? `${values.length} of ${g.items.length} selected` : 'Tick if you eat these'}</span>
        <span className="pantry-chevron" aria-hidden="true">▾</span>
      </label>
      <div className="pantry-panel" id={panelId} inert={!open}>
        <div className="pantry-inner">
          <CheckboxGroup label={`${g.title}: choose all that apply`} values={values} onChange={onChange} options={g.items} />
          <div className="pantry-tools">
            <button type="button" className="link-btn" onClick={() => onChange(g.items.map((i) => i[0]))}>Select all</button>
            <button type="button" className="link-btn" onClick={() => onChange([])} disabled={!values.length}>Clear</button>
          </div>
        </div>
      </div>
    </div>
  )
}

function ReviewStep({ values: v, summary, reasons, goTo, consent, setConsent }) {
  const list = (a) => (a.length ? a.join(', ') : '')
  const sections = [
    ['personal', 'Personal information', [
      ['Name', v.full_name], ['Email', v.email], ['Age', v.age && `${v.age} years`], ['Gender', label(OPTIONS.gender, v.gender)],
      ['Height', v.height_cm && `${v.height_cm} cm`], ['Current weight', v.current_weight_kg && `${v.current_weight_kg} kg`], ['Target weight', v.target_weight_kg && `${v.target_weight_kg} kg`], ['Target body fat', v.target_body_fat_pct && `${v.target_body_fat_pct} %`],
    ]],
    ['activity', 'Activity & lifestyle', [
      ['Activity level', label(OPTIONS.activity, v.activity_level)], ['Activities', list(v.activity_types.map((a) => label(OPTIONS.activityTypes, a)))],
      ['Exercise', v.exercise_frequency !== '' && `${v.exercise_frequency} days/week`], ['Sleep', v.sleep_hours && `${v.sleep_hours} h`],
      ['Stress', label(OPTIONS.stress, v.stress_level)], ['Work routine', v.work_routine], ['Schedule', v.daily_schedule],
    ]],
    ['health', 'Health & medical history', [
      ['Conditions', list(v.health_conditions.map((c) => CONDITION_LABELS[c]))], ['Other conditions', v.other_conditions],
      ['Deficiencies', v.nutritional_deficiencies], ['Medications', v.medications], ['History', v.medical_history],
    ]],
    ['goals', 'Fitness goals', [
      ['Goals', goalText(v)], ['In your words', v.goal_description],
    ]],
    ['food', 'Food preferences', [
      ['Diet', label(OPTIONS.diet, v.dietary_preference)], ['Meals per day', v.meals_per_day], ['Budget', label(OPTIONS.budget, v.budget)],
      ['Allergies', v.allergies], ['Intolerances', v.intolerances], ['Likes', v.foods_liked], ['Dislikes', v.foods_disliked],
      ['Avoid', v.foods_to_avoid], ['Cuisine', v.preferred_cuisine], ['Availability', v.food_availability],
    ]],
    ['pantry', 'Foods you eat & have', [
      ...FOOD_GROUPS.map((g) => [g.title, list(v[g.key].map((x) => g.items.find((i) => i[0] === x)?.[1] || x))]),
      ['Water per day', label(WATER_OPTIONS, v.water_intake)], ['Other foods', v.foods_other],
    ]],
    ['final', 'Final preferences', [
      ['Meal timings', v.meal_timings], ['Cooking', label(OPTIONS.cooking, v.cooking_availability)], ['Eating', label(OPTIONS.eating, v.eating_style)],
      ['Supplements', v.supplement_use], ['Additional', v.additional_instructions],
    ]],
  ]

  return (
    <>
      <div className="stat-grid">
        <div className="stat rv-pop" style={{ '--i': 0 }}><span>BMI</span><strong><CountUp value={summary.bmi} decimals={1} /></strong><small>{summary.bmiCategory}</small></div>
        <div className="stat rv-pop" style={{ '--i': 1 }}><span>BMR (est.)</span><strong><CountUp value={summary.bmr?.value} /></strong><small>kcal/day · {summary.bmr?.formula}</small></div>
        <div className="stat rv-pop" style={{ '--i': 2 }}><span>TDEE (est.)</span><strong><CountUp value={summary.tdee} /></strong><small>kcal/day</small></div>
        <div className="stat rv-pop" style={{ '--i': 3 }}><span>Daily calories (est.)</span><strong><CountUp value={summary.target?.kcal} /></strong><small>kcal/day</small></div>
      </div>
      {summary.target?.note && <div className="alert alert-warn">{summary.target.note}</div>}
      <p className="small">All figures are estimates from general formulas and may differ from your real needs. They are not a prescription and no result is guaranteed.</p>

      {reasons.length > 0 && (
        <div className="alert alert-warn" role="status">
          <strong>Professional review recommended.</strong> Please have any plan checked by a qualified healthcare professional because of: {reasons.join('; ')}.
        </div>
      )}

      {sections.map(([id, title, rows], si) => {
        const shown = rows.filter(([, val]) => !(val === '' || val === undefined || val === false || val === null))
        return (
          <div key={id} className="review-section rv" style={{ '--i': si + 3 }}>
            <div className="review-head"><h3>{title}</h3><button type="button" className="link-btn" onClick={() => goTo(id)}>✎ Edit</button></div>
            {shown.length ? (
              <dl>{shown.map(([k, val]) => <div key={k}><dt>{k}</dt><dd>{val}</dd></div>)}</dl>
            ) : <p className="review-empty">Nothing entered.</p>}
          </div>
        )
      })}

      <label className="check consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>I confirm my answers are accurate, I agree to FITGEN storing them (including any health information I entered) to create my plan, and I understand the plan is general information, not medical advice.</span>
      </label>
    </>
  )
}
