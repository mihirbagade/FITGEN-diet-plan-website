import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { OPTIONS, goalText } from '../lib/assessment.js'
import { SLOT_LABELS, SLOT_ORDER, formatDateTime, loadReport } from '../lib/reports.js'

const label = (list, v) => list.find((o) => o[0] === v)?.[1] || ''

const val = (r) => {
  const d = r.diet_details_snapshot
  const e = r.generated_plan.estimates
  const p = r.generated_plan.plan
  return {
    goal: goalText(d),
    diet: label(OPTIONS.diet, d.dietary_preference),
    activity: label(OPTIONS.activity, d.activity_level),
    meals: d.meals_per_day,
    weight: d.current_weight_kg, target: d.target_weight_kg,
    bmi: e.bmi, bmr: e.bmr?.value, tdee: e.tdee, calories: e.calorie_target,
    protein: p.totals.protein_g, carbs: p.totals.carbs_g, fat: p.totals.fat_g,
    mealKcal: Object.fromEntries(p.meals.map((m) => [m.slot, m.calories])),
  }
}

function Delta({ a, b, unit = '' }) {
  if (a == null || b == null || typeof a !== 'number' && Number.isNaN(Number(a))) return <td>—</td>
  const diff = Math.round((Number(b) - Number(a)) * 10) / 10
  if (diff === 0) return <td className="delta">No change</td>
  return <td className={`delta ${diff > 0 ? 'up' : 'down'}`}>{diff > 0 ? '+' : '−'}{Math.abs(diff)}{unit}</td>
}

// Side-by-side comparison of two of the user's own reports (older on the left, newer on the right).
export default function Compare() {
  const [params] = useSearchParams()
  const a = params.get('a'), b = params.get('b')
  const [state, setState] = useState({ loading: true, reports: null, error: false })

  useEffect(() => {
    let cancelled = false
    if (!a || !b || a === b) { Promise.resolve().then(() => { if (!cancelled) setState({ loading: false, reports: null, error: true }) }); return () => { cancelled = true } }
    Promise.all([loadReport(a), loadReport(b)])
      .then(([x, y]) => { if (!cancelled) setState({ loading: false, reports: x && y ? [x, y] : null, error: !(x && y) }) })
      .catch(() => { if (!cancelled) setState({ loading: false, reports: null, error: true }) })
    return () => { cancelled = true }
  }, [a, b])

  if (state.loading) return <div className="page-loading" role="status">Loading reports…</div>
  if (state.error || !state.reports) {
    return (
      <section className="section page-narrow"><div className="container"><div className="auth-card">
        <h1>Can’t compare these reports</h1>
        <p>Choose two different reports from your history. They must be yours and still exist.</p>
        <Link to="/plans" className="btn btn-primary">Back to My Diet Plans</Link>
      </div></div></section>
    )
  }

  const [ra, rb] = state.reports
  const A = val(ra), B = val(rb)
  const slots = SLOT_ORDER.filter((s) => s in A.mealKcal || s in B.mealKcal)

  const rows = [
    ['Goal', A.goal, B.goal], ['Diet preference', A.diet, B.diet], ['Activity level', A.activity, B.activity], ['Meals per day', A.meals, B.meals],
  ]
  const numeric = [
    ['Current weight', 'weight', ' kg'], ['Target weight', 'target', ' kg'], ['BMI (est.)', 'bmi', ''], ['BMR (est.)', 'bmr', ' kcal'], ['TDEE (est.)', 'tdee', ' kcal'],
    ['Daily calories (est.)', 'calories', ' kcal'], ['Protein', 'protein', ' g'], ['Carbohydrates', 'carbs', ' g'], ['Fat', 'fat', ' g'],
  ]

  return (
    <section className="section">
      <div className="container plans-wrap">
        <div className="plans-head">
          <div><h1>Compare reports</h1><p>The older report is on the left, the newer on the right. All figures are estimates.</p></div>
          <Link to="/plans" className="btn btn-outline">← My Diet Plans</Link>
        </div>

        <div className="table-scroll">
          <table className="report-table compare-table">
            <thead>
              <tr>
                <th>Measure</th>
                <th>Older<br /><small>{formatDateTime(ra.created_at)}</small></th>
                <th>Newer<br /><small>{formatDateTime(rb.created_at)}</small></th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([k, x, y]) => (
                <tr key={k}><td>{k}</td><td>{x}</td><td>{y}</td><td className={x === y ? 'delta' : 'delta changed'}>{x === y ? 'Same' : 'Changed'}</td></tr>
              ))}
              {numeric.map(([k, key, unit]) => (
                <tr key={k}><td>{k}</td><td>{A[key]}{unit}</td><td>{B[key]}{unit}</td><Delta a={A[key]} b={B[key]} unit={unit} /></tr>
              ))}
              <tr className="section-row"><td colSpan="4">Calories by meal</td></tr>
              {slots.map((s) => (
                <tr key={s}>
                  <td>{SLOT_LABELS[s]}</td>
                  <td>{A.mealKcal[s] ?? '—'}{A.mealKcal[s] != null ? ' kcal' : ''}</td>
                  <td>{B.mealKcal[s] ?? '—'}{B.mealKcal[s] != null ? ' kcal' : ''}</td>
                  <Delta a={A.mealKcal[s]} b={B.mealKcal[s]} unit=" kcal" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="report-actions">
          <Link to={`/plans/${ra.id}`} className="btn btn-outline btn-sm">Open older report</Link>
          <Link to={`/plans/${rb.id}`} className="btn btn-outline btn-sm">Open newer report</Link>
        </div>
      </div>
    </section>
  )
}
