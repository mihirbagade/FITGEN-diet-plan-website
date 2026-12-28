import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BRAND } from '../lib/brand.js'
import { OPTIONS, goalText } from '../lib/assessment.js'
import { CONDITION_LABELS } from '../lib/metabolic.js'
import { SLOT_LABELS, SLOT_ORDER, formatDateTime } from '../lib/reports.js'
import '../report.css'

const label = (list, v) => list.find((o) => o[0] === v)?.[1] || ''

const COLORS = { protein: '#178a47', carbs: '#e0a43a', fat: '#3b8ea5' }
const SLOT_COLORS = { breakfast: '#e0a43a', mid_morning_snack: '#8bc34a', lunch: '#178a47', evening_snack: '#3b8ea5', dinner: '#5b6fc7', bedtime_snack: '#9a6fc7' }

// Donut chart of where the day's calories come from (percentages are the stored macro targets).
function MacroDonut({ mt, kcal }) {
  const r = 46, c = 2 * Math.PI * r
  const parts = [['protein', mt.protein_pct], ['carbs', mt.carbs_pct], ['fat', mt.fat_pct]]
  let offset = 0
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={`Calories from protein ${mt.protein_pct}%, carbohydrates ${mt.carbs_pct}%, fat ${mt.fat_pct}%`}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--rp-track)" strokeWidth="20" />
        {parts.map(([k, pct]) => {
          const len = (pct / 100) * c
          const el = <circle key={k} cx="70" cy="70" r={r} fill="none" stroke={COLORS[k]} strokeWidth="20" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)" />
          offset += len
          return el
        })}
        <text x="70" y="68" textAnchor="middle" className="donut-num">{kcal}</text>
        <text x="70" y="84" textAnchor="middle" className="donut-unit">kcal / day</text>
      </svg>
      <ul className="legend">
        {[['protein', 'Protein', mt.protein_g, mt.protein_pct], ['carbs', 'Carbohydrates', mt.carbs_g, mt.carbs_pct], ['fat', 'Fat', mt.fat_g, mt.fat_pct]].map(([k, name, g, pct]) => (
          <li key={k}><span className="dot" style={{ background: COLORS[k] }} /><span>{name}</span><strong>{g} g</strong><em>{pct}%</em></li>
        ))}
      </ul>
    </div>
  )
}

// Horizontal bars: calories per meal.
function MealBars({ meals }) {
  const max = Math.max(...meals.map((m) => m.calories), 1)
  return (
    <ul className="bars">
      {meals.map((m) => (
        <li key={m.slot}>
          <span className="bar-label">{SLOT_LABELS[m.slot]}</span>
          <span className="bar-track"><span className="bar-fill" style={{ width: `${(m.calories / max) * 100}%`, background: SLOT_COLORS[m.slot] }} /></span>
          <strong className="bar-val">{m.calories}</strong>
        </li>
      ))}
    </ul>
  )
}

// BMI scale (15–40). A screening estimate only.
function BmiScale({ bmi }) {
  const pos = Math.min(100, Math.max(0, ((bmi - 15) / 25) * 100))
  return (
    <div className="bmi">
      <div className="bmi-track" role="img" aria-label={`BMI ${bmi} on a scale from 15 to 40`}>
        <span style={{ width: '14%' }} /><span style={{ width: '26%' }} /><span style={{ width: '20%' }} /><span style={{ width: '40%' }} />
        <i className="bmi-marker" style={{ left: `${pos}%` }} />
      </div>
      <div className="bmi-scale"><span>15</span><span>18.5</span><span>25</span><span>30</span><span>40</span></div>
    </div>
  )
}

function Section({ n, title, children, className = '' }) {
  return (
    <section className={`rp-section ${className}`}>
      <h2><span className="rp-num">{n}</span>{title}</h2>
      {children}
    </section>
  )
}

// Renders a saved report. Everything shown comes from the user's own submitted answers and the stored plan.
export default function ReportView({ report }) {
  const d = report.diet_details_snapshot
  const g = report.generated_plan
  const est = g.estimates
  const plan = g.plan
  const meals = [...plan.meals].sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot))
  const goal = goalText(d)
  const mt = est.macro_targets
  const avoid = [d.allergies, d.intolerances, d.foods_to_avoid, d.foods_disliked].filter(Boolean)
  const dateShort = new Date(report.created_at).toISOString().slice(0, 10)
  const fileTitle = `FITGEN Diet Report - ${d.full_name || 'User'} - ${dateShort}`

  const [pdfState, setPdfState] = useState({ busy: false, error: '' })

  // Builds a real PDF (selectable text, vector charts) from the report data and downloads it. No screenshot, no print dialog.
  async function downloadPdf() {
    setPdfState({ busy: true, error: '' })
    try {
      const { buildReportPdf } = await import('../pdf/buildReportPdf.jsx')
      const { blob, fileName } = await buildReportPdf(report)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      setPdfState({ busy: false, error: '' })
    } catch (err) {
      console.error('PDF generation failed:', err?.message)
      setPdfState({ busy: false, error: 'Could not create the PDF. Please try again.' })
    }
  }

  // Browsers use the page title as the default PDF file name.
  useEffect(() => {
    const previous = document.title
    document.title = fileTitle
    return () => { document.title = previous }
  }, [fileTitle])

  return (
    <section className="section report-page">
      <div className="container report-wrap">
        <div className="report-actions no-print">
          <button className="btn btn-primary btn-sm" onClick={downloadPdf} disabled={pdfState.busy}>{pdfState.busy ? 'Preparing PDF…' : '⬇️ Download PDF'}</button>
          <Link to="/generate-report" className="btn btn-outline btn-sm">Generate updated plan</Link>
          <Link to="/generate" className="btn btn-outline btn-sm">Update assessment</Link>
          <Link to="/dashboard" className="btn btn-outline btn-sm">Dashboard</Link>
        </div>
        {pdfState.error && <p className="alert alert-error no-print" role="alert">{pdfState.error}</p>}
        <p className="small no-print">“Download PDF” saves a ready-made A4 PDF (selectable text) with the FITGEN credit and page numbers on every page.</p>

        <article className="report">
          {/* ---------- Cover / summary ---------- */}
          <header className="rp-hero">
            <div className="rp-hero-top">
              <div className="rp-brand"><img src="/fitgen-logo.png" alt="" /><span>{BRAND.name}</span></div>
              <div className="rp-date"><small>Report generated</small><strong>{formatDateTime(report.created_at)}</strong></div>
            </div>
            <p className="rp-kicker">Personalised Diet Report</p>
            <h1>{d.full_name || 'Your diet report'}</h1>
            <div className="rp-chips">
              <span>{label(OPTIONS.diet, d.dietary_preference)}</span>
              <span>Goal: {goal}</span>
              <span>{d.meals_per_day} meals / day</span>
              <span>{label(OPTIONS.activity, d.activity_level)}</span>
            </div>
          </header>

          {g.review?.needed && (
            <div className="rp-warn">
              <strong>Professional review recommended.</strong> Please have this plan reviewed by a qualified healthcare professional before following it ({g.review.reasons.join('; ')}).
            </div>
          )}

          <div className="rp-kpis">
            <div><small>Daily calories (est.)</small><strong>{est.calorie_target}</strong><span>kcal</span></div>
            <div><small>Protein</small><strong>{mt.protein_g}</strong><span>g · {mt.protein_pct}%</span></div>
            <div><small>Carbohydrates</small><strong>{mt.carbs_g}</strong><span>g · {mt.carbs_pct}%</span></div>
            <div><small>Fat</small><strong>{mt.fat_g}</strong><span>g · {mt.fat_pct}%</span></div>
            <div><small>Hydration</small><strong>{plan.hydration.daily_litres}</strong><span>litres</span></div>
          </div>

          <div className="rp-charts">
            <div className="rp-card"><h3>Where your calories come from</h3><MacroDonut mt={mt} kcal={est.calorie_target} /></div>
            <div className="rp-card"><h3>Calories by meal (kcal)</h3><MealBars meals={meals} /></div>
          </div>

          <Section n="1" title="Personal profile summary">
            <p className="rp-lead">{plan.overview}</p>
            <dl className="kv">
              <div><dt>Name</dt><dd>{d.full_name}</dd></div>
              <div><dt>Age</dt><dd>{d.age} years</dd></div>
              <div><dt>Gender</dt><dd>{label(OPTIONS.gender, d.gender)}</dd></div>
              <div><dt>Activity level</dt><dd>{label(OPTIONS.activity, d.activity_level)}</dd></div>
              <div><dt>Diet</dt><dd>{label(OPTIONS.diet, d.dietary_preference)}</dd></div>
              <div><dt>Fitness goal</dt><dd>{goal}</dd></div>
              {d.health_conditions?.length > 0 && <div><dt>Health notes</dt><dd>{d.health_conditions.map((c) => CONDITION_LABELS[c]).join(', ')}</dd></div>}
            </dl>
          </Section>

          <Section n="2" title="Body measurements & energy estimates">
            <dl className="kv">
              <div><dt>Height</dt><dd>{d.height_cm} cm</dd></div>
              <div><dt>Current weight</dt><dd>{d.current_weight_kg} kg</dd></div>
              <div><dt>Target weight</dt><dd>{d.target_weight_kg} kg</dd></div>
              {d.target_body_fat_pct != null && <div><dt>Target body fat</dt><dd>{d.target_body_fat_pct} %</dd></div>}
              {d.body_fat_pct != null && <div><dt>Body fat</dt><dd>{d.body_fat_pct} %</dd></div>}
              {d.muscle_mass_kg != null && <div><dt>Muscle mass</dt><dd>{d.muscle_mass_kg} kg</dd></div>}
              {d.waist_cm != null && <div><dt>Waist</dt><dd>{d.waist_cm} cm</dd></div>}
            </dl>
            <div className="rp-keep">
            <div className="rp-metrics">
              <div className="rp-metric"><small>BMI (estimate)</small><strong>{est.bmi}</strong><span>{est.bmi_category}</span></div>
              <div className="rp-metric"><small>BMR (estimate)</small><strong>{est.bmr?.value}<em> kcal</em></strong><span>{est.bmr?.formula}</span></div>
              <div className="rp-metric"><small>TDEE (estimate)</small><strong>{est.tdee}<em> kcal</em></strong><span>BMR × activity</span></div>
              <div className="rp-metric rp-metric-accent"><small>Daily calorie target</small><strong>{est.calorie_target}<em> kcal</em></strong><span>for “{goal}”</span></div>
            </div>
            <BmiScale bmi={est.bmi} />
            {est.calorie_note && <p className="rp-note">{est.calorie_note}</p>}
            <p className="rp-note">BMI, BMR, TDEE and calories are estimates from general formulas and can differ from your real needs. BMI cannot tell muscle from fat.</p>
            </div>
          </Section>

          <Section n="3" title="Macronutrient recommendations" className="keep">
            <table className="rp-table">
              <thead><tr><th>Nutrient</th><th>Grams / day</th><th>Share of calories</th><th>Energy</th></tr></thead>
              <tbody>
                <tr><td><span className="dot" style={{ background: COLORS.protein }} />Protein</td><td>{mt.protein_g} g</td><td>{mt.protein_pct}%</td><td>{mt.protein_g * 4} kcal</td></tr>
                <tr><td><span className="dot" style={{ background: COLORS.carbs }} />Carbohydrates</td><td>{mt.carbs_g} g</td><td>{mt.carbs_pct}%</td><td>{mt.carbs_g * 4} kcal</td></tr>
                <tr><td><span className="dot" style={{ background: COLORS.fat }} />Fat</td><td>{mt.fat_g} g</td><td>{mt.fat_pct}%</td><td>{mt.fat_g * 9} kcal</td></tr>
              </tbody>
            </table>
          </Section>

          <Section n="4" title="Personalised meal schedule & nutrition (estimates)" className="keep">
            <table className="rp-table">
              <thead><tr><th>Meal</th><th>Time</th><th>kcal</th><th>Protein</th><th>Carbs</th><th>Fat</th></tr></thead>
              <tbody>
                {meals.map((m) => (
                  <tr key={m.slot}>
                    <td><span className="dot" style={{ background: SLOT_COLORS[m.slot] }} />{SLOT_LABELS[m.slot]}</td>
                    <td>{m.suggested_time}</td><td>{m.calories}</td><td>{m.protein_g} g</td><td>{m.carbs_g} g</td><td>{m.fat_g} g</td>
                  </tr>
                ))}
                <tr className="total"><td colSpan="2">Daily total</td><td>{plan.totals.calories}</td><td>{plan.totals.protein_g} g</td><td>{plan.totals.carbs_g} g</td><td>{plan.totals.fat_g} g</td></tr>
              </tbody>
            </table>
          </Section>

          <Section n="5" title="Your meals, portions & calories">
            <div className="meal-grid">
              {meals.map((m) => (
                <div className="meal-card" key={m.slot} style={{ '--accent': SLOT_COLORS[m.slot] }}>
                  <div className="meal-head">
                    <div><h3>{SLOT_LABELS[m.slot]}</h3><small>{m.suggested_time}</small></div>
                    <span className="meal-kcal">{m.calories}<small> kcal</small></span>
                  </div>
                  <ul className="meal-items">
                    {m.items.map((i, idx) => <li key={idx}><span>{i.food}</span><em>{i.quantity}</em></li>)}
                  </ul>
                  <div className="meal-macros">
                    <span>Protein <b>{m.protein_g} g</b></span><span>Carbs <b>{m.carbs_g} g</b></span><span>Fat <b>{m.fat_g} g</b></span>
                  </div>
                  {m.notes && <p className="meal-note">{m.notes}</p>}
                </div>
              ))}
            </div>
          </Section>

          <Section n="6" title="Hydration guidance" className="keep">
            <div className="rp-callout">
              <strong>About {plan.hydration.daily_litres} litres of fluids per day</strong> (estimate). {plan.hydration.guidance}
            </div>
          </Section>

          <Section n="7" title="Foods to prefer, and foods to avoid or limit" className="two-col">
            <div className="rp-list rp-list-good">
              <h3>Prefer</h3>
              <ul>{plan.foods_to_prefer.map((f, i) => <li key={i}>{f}</li>)}</ul>
            </div>
            <div className="rp-list rp-list-limit">
              <h3>Avoid or limit</h3>
              <ul>
                {avoid.map((a, i) => <li key={`u${i}`}><b>You asked to avoid:</b> {a}</li>)}
                {plan.foods_to_limit.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
          </Section>

          <Section n="8" title="Practical lifestyle recommendations" className="keep">
            <ul className="rp-tips">
              {[...plan.nutrition_tips, ...plan.lifestyle_tips].map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </Section>

          <Section n="9" title="Important nutrition & medical disclaimers" className="rp-disclaimer">
            <ul>{g.disclaimers.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </Section>

          <footer className="report-credit">
            <img src="/fitgen-logo.png" alt="" />
            <div>
              <strong>{BRAND.name}</strong> <span className="sep">|</span> {BRAND.tagline}
              <div>Contact: {BRAND.contact} ({BRAND.contactNote})</div>
            </div>
          </footer>
        </article>
      </div>
    </section>
  )
}
