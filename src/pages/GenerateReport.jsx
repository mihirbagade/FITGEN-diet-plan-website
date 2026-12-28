import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { fromRow, goalText, loadDietDetails, OPTIONS } from '../lib/assessment.js'
import { metabolicSummary } from '../lib/metabolic.js'
import { generateReport } from '../lib/reports.js'

const label = (list, v) => list.find((o) => o[0] === v)?.[1] || ''

// Explicit confirmation step so a report (and an AI call) is never triggered by a page refresh.
export default function GenerateReport() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState({ loading: true, row: null, error: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    loadDietDetails(user.id)
      .then((row) => { if (!cancelled) setState({ loading: false, row, error: false }) })
      .catch(() => { if (!cancelled) setState({ loading: false, row: null, error: true }) })
    return () => { cancelled = true }
  }, [user.id])

  async function handleGenerate() {
    setError('')
    setBusy(true)
    const result = await generateReport()
    if (result.ok) {
      navigate(`/plans/${result.id}`, { replace: true })
    } else {
      setError(result.message)
      setBusy(false)
    }
  }

  if (state.loading) return <div className="page-loading" role="status">Loading…</div>

  const row = state.row
  if (state.error || !row?.is_complete) {
    return (
      <section className="section page-narrow"><div className="container"><div className="auth-card">
        <h1>Complete your assessment first</h1>
        <p>{state.error ? 'We couldn’t load your assessment.' : 'Your personalised report is built from your assessment answers.'}</p>
        <Link to="/generate" className="btn btn-primary">Go to assessment</Link>
      </div></div></section>
    )
  }

  const v = fromRow(row)
  const s = metabolicSummary(v)

  return (
    <section className="section page-narrow">
      <div className="container">
        <div className="auth-card wide rv-pop gen-card">
          <h1>Generate your diet report</h1>
          <p>We’ll use your saved assessment to build a new report. Your earlier reports are never overwritten.</p>
          <dl className="mini-list left">
            <div><dt>Diet</dt><dd>{label(OPTIONS.diet, v.dietary_preference)}</dd></div>
            <div><dt>Goal</dt><dd>{goalText(v)}</dd></div>
            <div><dt>Meals/day</dt><dd>{v.meals_per_day}</dd></div>
            <div><dt>Calories (est.)</dt><dd>{s.target?.kcal ? `${s.target.kcal} kcal/day` : 'Not available'}</dd></div>
          </dl>
          {s.reasons.length > 0 && <div className="alert alert-warn left">Professional review recommended ({s.reasons.join('; ')}). The plan will be balanced and non-restrictive.</div>}
          {!s.target?.kcal && s.target?.note && <div className="alert alert-warn left">{s.target.note}</div>}
          {error && <div className="alert alert-error left" role="alert">{error}</div>}
          {busy && (
            <div className="gen-busy" role="status">
              <div className="indeterminate" aria-hidden="true" />
              <p className="small">Creating your report… this can take up to a minute. Please don’t close this page.</p>
            </div>
          )}
          <button className={`btn btn-primary${busy ? ' is-busy' : ''}`} onClick={handleGenerate} disabled={busy || !s.target?.kcal}>{busy && <span className="btn-spin" aria-hidden="true" />}{busy ? 'Generating…' : 'Generate my report'}</button>
          <Link to="/generate" className="small">Update my assessment first</Link>
        </div>
      </div>
    </section>
  )
}
