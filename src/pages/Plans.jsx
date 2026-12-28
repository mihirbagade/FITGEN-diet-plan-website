import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { OPTIONS, goalText } from '../lib/assessment.js'
import { deleteReport, formatDateTime, listReports } from '../lib/reports.js'
import { relativeTime } from '../lib/format.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import CountUp from '../components/CountUp.jsx'
import '../plans.css'

const label = (list, v) => list.find((o) => o[0] === v)?.[1] || ''
const goalLine = (r) => goalText({ fitness_goal: r.goal, fitness_goals: r.goals, goal_other: r.goal_other })
const MACRO = [['protein', 'Protein', 'var(--m-protein)'], ['carbs', 'Carbs', 'var(--m-carbs)'], ['fat', 'Fat', 'var(--m-fat)']]

function Delta({ now, before }) {
  if (now == null || before == null || now === before) return null
  const d = now - before
  return <span className={`pl-delta ${d > 0 ? 'up' : 'down'}`} title="Compared with your previous report">{d > 0 ? '▲' : '▼'} {Math.abs(d)} kcal vs previous</span>
}

// Diet history: every generated report, newest first. Nothing is ever overwritten or deleted automatically.
export default function Plans() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState({ loading: true, items: [], error: false })
  const [selected, setSelected] = useState([])
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [notice, setNotice] = useState('')
  const [now] = useState(() => Date.now())

  useEffect(() => {
    let cancelled = false
    listReports(user.id)
      .then((items) => { if (!cancelled) setState({ loading: false, items, error: false }) })
      .catch(() => { if (!cancelled) setState({ loading: false, items: [], error: true }) })
    return () => { cancelled = true }
  }, [user.id])

  const toggle = (id) => {
    setNotice('')
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 2 ? [s[1], id] : [...s, id]))
  }

  function compare() {
    // Older report on the left, newer on the right.
    const [a, b] = state.items.filter((r) => selected.includes(r.id)).sort((x, y) => new Date(x.created_at) - new Date(y.created_at))
    navigate(`/plans/compare?a=${a.id}&b=${b.id}`)
  }

  async function confirmDelete() {
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteReport(toDelete.id)
      setState((s) => ({ ...s, items: s.items.filter((r) => r.id !== toDelete.id) }))
      setSelected((s) => s.filter((x) => x !== toDelete.id))
      setNotice(`Report from ${formatDateTime(toDelete.created_at)} was deleted.`)
      setToDelete(null)
    } catch {
      setDeleteError('We could not delete this report. Please try again.')
    }
    setDeleting(false)
  }

  const { items, loading, error } = state
  const latest = items[0]
  const previous = items[1]

  return (
    <section className="section">
      <div className="container plans-wrap pl">
        <header className="pl-head rv">
          <div>
            <h1>My Diet Plans</h1>
            <p>Every report you generate is saved here until you delete it. Older reports are never overwritten.</p>
          </div>
          <Link to="/generate-report" className="btn btn-primary">＋ Generate new plan</Link>
        </header>

        {notice && <div className="alert alert-info" role="status">{notice}</div>}
        {error && <div className="alert alert-warn" role="alert">We couldn’t load your reports. Please refresh the page.</div>}
        {loading && (
          <div className="pl-skeleton" role="status" aria-label="Loading your reports">
            <div /><div /><div />
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="pl-empty rv-pop">
            <div className="pl-empty-icon" aria-hidden="true">🥗</div>
            <h3>No reports yet</h3>
            <p>Complete your assessment and generate your first personalised report. It will appear here.</p>
            <Link to="/generate" className="btn btn-primary">Start assessment</Link>
          </div>
        )}

        {items.length > 0 && (
          <>
            <div className="pl-stats">
              <div className="pl-stat rv" style={{ '--i': 1 }}>
                <small>Reports saved</small>
                <strong><CountUp value={items.length} /></strong>
                <span>since you joined</span>
              </div>
              <div className="pl-stat rv" style={{ '--i': 2 }}>
                <small>Latest daily target</small>
                <strong><CountUp value={latest.estimates?.calorie_target} fallback="–" duration={1100} /><em> kcal</em></strong>
                <span>
                  {!previous ? 'Estimate'
                    : latest.estimates?.calorie_target === previous.estimates?.calorie_target ? 'Same as previous'
                      : <Delta now={latest.estimates?.calorie_target} before={previous.estimates?.calorie_target} />}
                </span>
              </div>
              <div className="pl-stat rv" style={{ '--i': 3 }}>
                <small>Last generated</small>
                <strong className="pl-stat-text">{relativeTime(latest.created_at, now)}</strong>
                <span>{formatDateTime(latest.created_at)}</span>
              </div>
            </div>

            <div className={`pl-toolbar rv${selected.length === 2 ? ' ready' : ''}`} style={{ '--i': 4 }} role="status">
              <span>
                {selected.length === 2
                  ? '✔ Ready to compare these 2 reports.'
                  : items.length < 2
                    ? 'Generate another report to compare how your plans change.'
                    : `Tick two reports to compare them side by side (${selected.length}/2 selected).`}
              </span>
              {items.length >= 2 && (
                <button className={`btn btn-sm ${selected.length === 2 ? 'btn-primary' : 'btn-outline'}`} onClick={compare} disabled={selected.length !== 2}>Compare selected</button>
              )}
            </div>

            <ul className="pl-list">
              {items.map((r, i) => {
                const mt = r.estimates?.macro_targets
                const isSel = selected.includes(r.id)
                const older = items[i + 1]
                return (
                  <li key={r.id} className={`pl-card rv${isSel ? ' selected' : ''}${i === 0 ? ' latest' : ''}`} style={{ '--i': Math.min(i, 8) + 5 }}>
                    <label className="pl-check">
                      <input type="checkbox" checked={isSel} onChange={() => toggle(r.id)} aria-label={`Select report from ${formatDateTime(r.created_at)} for comparison`} />
                      <span aria-hidden="true" />
                    </label>

                    <div className="pl-main">
                      <div className="pl-title">
                        <strong>{formatDateTime(r.created_at)}</strong>
                        <span className="pl-ago">{relativeTime(r.created_at, now)}</span>
                        {i === 0 && <span className="pl-badge good">Latest</span>}
                        {r.review?.needed && <span className="pl-badge warn" title="This report recommends a professional review">Review advised</span>}
                      </div>
                      <div className="pl-chips">
                        {goalLine(r) && <span>🎯 {goalLine(r)}</span>}
                        {label(OPTIONS.diet, r.diet) && <span>🍽️ {label(OPTIONS.diet, r.diet)}</span>}
                        {r.weight && <span>⚖️ {r.weight} kg{r.target ? ` → ${r.target} kg` : ''}</span>}
                      </div>
                      {mt && (
                        <div className="pl-macros">
                          <div className="pl-macro-bar" role="img" aria-label={`Protein ${mt.protein_pct}%, carbs ${mt.carbs_pct}%, fat ${mt.fat_pct}%`}>
                            {MACRO.map(([k, , color], j) => <span key={k} className="grow-x" style={{ width: `${mt[`${k}_pct`]}%`, background: color, '--i': j + i + 3 }} />)}
                          </div>
                          <ul className="pl-macro-legend">
                            {MACRO.map(([k, name, color]) => <li key={k}><i style={{ background: color }} />{name} <b>{mt[`${k}_g`]} g</b></li>)}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div className="pl-side">
                      <div className="pl-kcal">
                        <strong><CountUp value={r.estimates?.calorie_target} fallback="–" /></strong><span>kcal / day (est.)</span>
                        {older && <Delta now={r.estimates?.calorie_target} before={older.estimates?.calorie_target} />}
                      </div>
                      <div className="pl-actions">
                        <Link to={`/plans/${r.id}`} className="btn btn-primary btn-sm">View report</Link>
                        <button className="pl-delete" onClick={() => { setDeleteError(''); setToDelete(r) }} aria-label={`Delete report from ${formatDateTime(r.created_at)}`} title="Delete this report">🗑 Delete</button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this report?"
        confirmLabel="Delete report"
        danger
        busy={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        {toDelete && <p>The report generated on <strong>{formatDateTime(toDelete.created_at)}</strong> will be permanently deleted. This cannot be undone. Your other reports are not affected.</p>}
      </ConfirmDialog>
    </section>
  )
}
