import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import Avatar from '../components/Avatar.jsx'
import CountUp from '../components/CountUp.jsx'
import { OPTIONS, fromRow, goalText, loadDietDetails } from '../lib/assessment.js'
import { metabolicSummary } from '../lib/metabolic.js'
import { formatDateTime, listReports } from '../lib/reports.js'
import { DAILY_LIMIT, getQuota } from '../lib/assistant.js'
import { relativeTime } from '../lib/format.js'
import '../dashboard.css'

const label = (list, v) => list.find((o) => o[0] === v)?.[1] || ''
const decimalsOf = (n) => (Number.isInteger(n) ? 0 : 1)
const MACRO = [['protein', 'Protein', 'var(--m-protein)'], ['carbs', 'Carbs', 'var(--m-carbs)'], ['fat', 'Fat', 'var(--m-fat)']]

function MacroBar({ mt }) {
  if (!mt) return null
  return (
    <div className="db-macros">
      <div className="db-macro-bar" role="img" aria-label={`Protein ${mt.protein_pct}%, carbs ${mt.carbs_pct}%, fat ${mt.fat_pct}%`}>
        {MACRO.map(([k, , c], i) => <span key={k} className="grow-x" style={{ width: `${mt[`${k}_pct`]}%`, background: c, '--i': i }} />)}
      </div>
      <ul className="db-macro-legend">
        {MACRO.map(([k, name, c]) => <li key={k}><i style={{ background: c }} />{name} <b>{mt[`${k}_g`]} g</b></li>)}
      </ul>
    </div>
  )
}

// BMI marker on a 15-40 scale (screening estimate only).
function BmiScale({ bmi }) {
  const pos = Math.min(100, Math.max(0, ((bmi - 15) / 25) * 100))
  return (
    <div className="db-bmi" aria-hidden="true">
      <div className="db-bmi-track"><span style={{ width: '14%' }} /><span style={{ width: '26%' }} /><span style={{ width: '20%' }} /><span style={{ width: '40%' }} /><i style={{ '--pos': `${pos}%` }} /></div>
      <div className="db-bmi-scale"><span>15</span><span>18.5</span><span>25</span><span>30</span><span>40</span></div>
    </div>
  )
}

// Calorie-target trend across saved reports (oldest on the left). Pure SVG, no chart library.
function Trend({ items }) {
  const pts = [...items].reverse().map((r) => ({ kcal: r.estimates?.calorie_target, at: r.created_at })).filter((p) => typeof p.kcal === 'number')
  if (pts.length < 2 || new Set(pts.map((p) => p.kcal)).size < 2) return null // nothing to show if the target never changed
  const W = 320, H = 70, PX = 10, PY = 12
  const min = Math.min(...pts.map((p) => p.kcal)), max = Math.max(...pts.map((p) => p.kcal))
  const span = max - min || 1
  const xy = pts.map((p, i) => [PX + (i / (pts.length - 1)) * (W - PX * 2), max === min ? H / 2 : H - PY - ((p.kcal - min) / span) * (H - PY * 2)])
  const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${PX},${H} ${line} ${W - PX},${H}`
  const first = pts[0], last = pts[pts.length - 1]
  const change = last.kcal - first.kcal
  return (
    <div className="db-trend rv">
      <div className="db-trend-head">
        <span>Calorie target trend</span>
        <strong className={change > 0 ? 'up' : change < 0 ? 'down' : ''}>{change === 0 ? 'No change' : `${change > 0 ? '▲' : '▼'} ${Math.abs(change)} kcal`}</strong>
      </div>
      <svg className="db-draw" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Calorie target changed from ${first.kcal} to ${last.kcal} kcal across ${pts.length} reports`}>
        <defs><linearGradient id="dbTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--green-500)" stopOpacity="0.28" /><stop offset="100%" stopColor="var(--green-500)" stopOpacity="0" /></linearGradient></defs>
        <polygon points={area} fill="url(#dbTrendFill)" />
        <polyline points={line} fill="none" stroke="var(--green-500)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="db-trend-dots" aria-hidden="true">
        {xy.map(([x, y], i) => <i key={i} style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, '--i': i }} className={i === xy.length - 1 ? 'last' : ''} title={`${pts[i].kcal} kcal`} />)}
      </div>
      <div className="db-trend-axis"><span>{new Date(first.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {first.kcal}</span><span>{new Date(last.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {last.kcal}</span></div>
    </div>
  )
}

// Shows only the user's real saved data.
export default function Dashboard() {
  const { user, displayName, email, avatarUrl } = useAuth()
  const [state, setState] = useState({ loading: true, row: null, error: false })
  const [reports, setReports] = useState([])
  const [quota, setQuota] = useState(null)
  const [now] = useState(() => Date.now())

  useEffect(() => {
    let cancelled = false
    loadDietDetails(user.id)
      .then((row) => { if (!cancelled) setState({ loading: false, row, error: false }) })
      .catch(() => { if (!cancelled) setState({ loading: false, row: null, error: true }) })
    return () => { cancelled = true }
  }, [user.id])

  useEffect(() => {
    let cancelled = false
    listReports(user.id, 6).then((r) => { if (!cancelled) setReports(r) }).catch(() => {})
    getQuota().then((q) => { if (!cancelled && q) setQuota(q) })
    return () => { cancelled = true }
  }, [user.id])

  const { row } = state
  const v = row ? fromRow(row) : null
  const summary = v ? metabolicSummary(v) : null
  const complete = Boolean(row?.is_complete)
  const latest = reports[0] || null
  const previous = reports[1] || null

  const kcal = latest?.estimates?.calorie_target ?? summary?.target?.kcal ?? null
  const macros = latest?.estimates?.macro_targets ?? summary?.macros ?? null
  const bmi = summary?.bmi ?? null
  const cur = Number(v?.current_weight_kg) || null
  const tgt = Number(v?.target_weight_kg) || null
  const diff = cur && tgt ? Math.round((tgt - cur) * 10) / 10 : null
  const goal = v ? goalText(v) : ''
  const usedAssistant = quota ? quota.used > 0 : false
  const steps = [
    ['Complete your assessment', complete, '/generate'],
    ['Generate your first report', Boolean(latest), '/generate-report'],
    ['Try the AI assistant', usedAssistant, '/assistant'],
  ]
  const doneCount = steps.filter((s) => s[1]).length

  return (
    <section className="section dashboard">
      <div className="container db">
        {/* ---------- Hero ---------- */}
        <div className="db-hero rv">
          <div className="db-hero-main">
            <h1>Hello, {displayName}! <span className="db-wave" aria-hidden="true">👋</span></h1>
            <p>
              {complete
                ? 'Your assessment is saved. Update it any time as your goals or lifestyle change.'
                : 'Welcome to FITGEN. Complete a short assessment so we can personalise your diet plan.'}
            </p>
            <div className="db-hero-cta">
              <Link to="/generate" className="btn btn-primary">{complete ? 'Update My Assessment' : row ? 'Continue My Assessment' : 'Create My Diet Plan'}</Link>
              {complete && <Link to="/generate-report" className="btn btn-outline">{latest ? 'Generate updated plan' : 'Generate my report'}</Link>}
            </div>
          </div>
          <div className="db-checklist" aria-label="Getting started">
            <div className="db-check-head"><strong>Getting started</strong><span>{doneCount}/{steps.length}</span></div>
            <div className="db-check-bar" aria-hidden="true"><span className="grow-x" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
            <ul>
              {steps.map(([text, done, to], i) => (
                <li key={text} className={`${done ? 'done' : ''}${!done && steps.findIndex((s) => !s[1]) === i ? ' next' : ''}`} style={{ '--i': i }}>
                  <span className="db-tick" aria-hidden="true">{done ? '✓' : ''}</span>
                  {done ? <span>{text}</span> : <Link to={to}>{text}</Link>}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {state.error && <div className="alert alert-warn" role="alert">We couldn’t load your saved details. Make sure the Supabase migrations have been run.</div>}
        {row?.needs_professional_review && (
          <div className="db-review rv" role="note">
            <span aria-hidden="true">⚠️</span>
            <div><strong>Professional review recommended.</strong> Please have any plan reviewed by a qualified healthcare professional before following it. FITGEN gives general information only.</div>
          </div>
        )}

        {/* ---------- KPI tiles ---------- */}
        <div className="db-kpis">
          <article className="db-kpi rv" style={{ '--i': 1 }}>
            <small>Daily calorie target (est.)</small>
            <strong><CountUp value={kcal} /><em> kcal</em></strong>
            {macros ? <MacroBar mt={macros} /> : <p className="db-muted">{state.loading ? 'Loading…' : 'Complete your assessment to see this.'}</p>}
          </article>

          <article className="db-kpi rv" style={{ '--i': 2 }}>
            <small>BMI (estimate)</small>
            <strong><CountUp value={bmi} decimals={1} /></strong>
            {bmi ? (
              <>
                <span className="db-chip">{summary.bmiCategory}</span>
                <BmiScale bmi={bmi} />
              </>
            ) : <p className="db-muted">Needs your height and weight.</p>}
          </article>

          <article className="db-kpi rv" style={{ '--i': 3 }}>
            <small>Weight goal</small>
            <strong><CountUp value={cur} decimals={decimalsOf(cur)} /><em> kg</em>{tgt ? <span className="db-arrow"> → <CountUp value={tgt} decimals={decimalsOf(tgt)} /> kg</span> : null}</strong>
            {diff != null
              ? <span className="db-chip">{diff === 0 ? 'At target' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} kg to target`}</span>
              : <p className="db-muted">Set in your assessment.</p>}
            {goal && <p className="db-muted">🎯 {goal}</p>}
          </article>

          <article className="db-kpi rv" style={{ '--i': 4 }}>
            <small>AI assistant today</small>
            <strong><CountUp value={quota ? quota.remaining : null} /><em> / {DAILY_LIMIT} left</em></strong>
            <div className="db-quota-bar" aria-hidden="true"><span className="grow-x" style={{ width: `${quota ? (quota.remaining / DAILY_LIMIT) * 100 : 0}%` }} /></div>
            <p className="db-muted">Resets at midnight IST. <Link to="/assistant">Ask a question →</Link></p>
          </article>
        </div>

        {/* ---------- Quick actions ---------- */}
        <div className="db-actions">
          {[
            ['📝', complete ? 'Update assessment' : 'Start assessment', 'Keep your details current', '/generate'],
            ['📄', latest ? 'Generate updated plan' : 'Generate report', complete ? 'Create a fresh personalised plan' : 'Finish your assessment first', complete ? '/generate-report' : '/generate'],
            ['💬', 'AI Nutrition Assistant', 'Ask everyday food questions', '/assistant'],
            ['🗂️', 'My Diet Plans', 'View, compare and download', '/plans'],
          ].map(([icon, title, sub, to], i) => (
            <Link key={title} to={to} className="db-action rv" style={{ '--i': i + 5 }}>
              <span className="db-action-icon" aria-hidden="true">{icon}</span>
              <span><strong>{title}</strong><small>{sub}</small></span>
              <span className="db-go" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>

        {/* ---------- Latest report + profile ---------- */}
        <div className="db-two">
          <article className="db-card db-latest rv" style={{ '--i': 9 }}>
            <div className="db-card-head"><h2>Latest diet report</h2>{latest && <span className="db-chip good">{relativeTime(latest.created_at, now)}</span>}</div>
            {latest ? (
              <>
                <p className="db-muted">Generated {formatDateTime(latest.created_at)}</p>
                <div className="db-latest-kcal">
                  <strong><CountUp value={latest.estimates?.calorie_target} duration={1100} /></strong><span>kcal / day (est.)</span>
                  {previous && latest.estimates?.calorie_target !== previous.estimates?.calorie_target && (
                    <em className={latest.estimates.calorie_target > previous.estimates.calorie_target ? 'up' : 'down'}>
                      {latest.estimates.calorie_target > previous.estimates.calorie_target ? '▲' : '▼'} {Math.abs(latest.estimates.calorie_target - previous.estimates.calorie_target)} vs previous
                    </em>
                  )}
                </div>
                <MacroBar mt={latest.estimates?.macro_targets} />
                <div className="db-card-actions">
                  <Link to={`/plans/${latest.id}`} className="btn btn-primary btn-sm">View report</Link>
                  <Link to="/plans" className="btn btn-outline btn-sm">All reports</Link>
                </div>
              </>
            ) : (
              <div className="db-empty">
                <span aria-hidden="true">🥗</span>
                <p>No reports yet.{complete ? ' Generate your first one now.' : ' Complete your assessment to generate one.'}</p>
                <Link to={complete ? '/generate-report' : '/generate'} className="btn btn-primary btn-sm">{complete ? 'Generate my report' : 'Start assessment'}</Link>
              </div>
            )}
          </article>

          <article className="db-card db-profile rv" style={{ '--i': 10 }}>
            <div className="db-card-head"><h2>Your profile</h2><Link to="/generate" className="db-link">Edit</Link></div>
            <div className="db-person">
              <Avatar url={avatarUrl} name={displayName} size={60} />
              <div><strong>{displayName}</strong><p className="db-muted">{email}</p></div>
            </div>
            {v ? (
              <dl className="db-dl">
                {v.age && <div><dt>Age</dt><dd>{v.age} years</dd></div>}
                {v.height_cm && <div><dt>Height</dt><dd>{v.height_cm} cm</dd></div>}
                {v.activity_level && <div><dt>Activity</dt><dd>{label(OPTIONS.activity, v.activity_level)}</dd></div>}
                {v.dietary_preference && <div><dt>Diet</dt><dd>{label(OPTIONS.diet, v.dietary_preference)}</dd></div>}
                {v.meals_per_day && <div><dt>Meals / day</dt><dd>{v.meals_per_day}</dd></div>}
                {summary?.bmr && <div><dt>BMR (est.)</dt><dd>{summary.bmr.value} kcal</dd></div>}
              </dl>
            ) : <p className="db-muted">{state.loading ? 'Loading…' : 'Your details will appear here once you start the assessment.'}</p>}
          </article>
        </div>

        {/* ---------- History ---------- */}
        <div className="db-card db-history rv" style={{ '--i': 11 }}>
          <div className="db-card-head">
            <h2>Diet plan history {reports.length > 0 && <span className="db-count">{reports.length >= 6 ? '5+' : reports.length}</span>}</h2>
            {reports.length > 0 && <Link to="/plans" className="btn btn-outline btn-sm">View all &amp; compare</Link>}
          </div>
          {reports.length === 0 ? (
            <div className="db-empty">
              <span aria-hidden="true">🗂️</span>
              <p>Your generated reports will be listed here, newest first. Nothing is ever overwritten.</p>
              {complete && <Link to="/generate-report" className="btn btn-primary btn-sm">Generate my first report</Link>}
            </div>
          ) : (
            <>
              <Trend items={reports} />
              <ul className="db-timeline">
                {reports.slice(0, 5).map((r, i) => {
                  const older = reports[i + 1]
                  const d = older ? (r.estimates?.calorie_target ?? 0) - (older.estimates?.calorie_target ?? 0) : 0
                  const mt = r.estimates?.macro_targets
                  return (
                    <li key={r.id} className={`rv-left${i === 0 ? ' latest' : ''}`} style={{ '--i': i + 2 }}>
                      <span className="db-dot" aria-hidden="true" />
                      <div className="db-tl-main">
                        <strong>{formatDateTime(r.created_at)}</strong>
                        <span className="db-tl-meta">
                          <span className="db-muted">{relativeTime(r.created_at, now)}{r.weight ? ` · ${r.weight} kg` : ''}</span>
                          {i === 0 && <span className="db-chip good">Latest</span>}
                          {r.review?.needed && <span className="db-chip warn">Review advised</span>}
                        </span>
                      </div>
                      {mt && (
                        <div className="db-tl-macros" title={`Protein ${mt.protein_g} g · Carbs ${mt.carbs_g} g · Fat ${mt.fat_g} g`}>
                          <div className="db-macro-bar" role="img" aria-label={`Protein ${mt.protein_g} g, carbs ${mt.carbs_g} g, fat ${mt.fat_g} g`}>
                            {MACRO.map(([k, , c], j) => <span key={k} className="grow-x" style={{ width: `${mt[`${k}_pct`]}%`, background: c, '--i': j + i }} />)}
                          </div>
                          <small>P {mt.protein_g} · C {mt.carbs_g} · F {mt.fat_g} g</small>
                        </div>
                      )}
                      <div className="db-tl-kcal">
                        <strong><CountUp value={r.estimates?.calorie_target} /></strong>
                        <span>kcal/day</span>
                        {d !== 0 && <em className={d > 0 ? 'up' : 'down'}>{d > 0 ? '▲' : '▼'} {Math.abs(d)}</em>}
                      </div>
                      <Link to={`/plans/${r.id}`} className="btn btn-outline btn-sm">View</Link>
                    </li>
                  )
                })}
              </ul>
              {reports.length > 5 && <p className="db-more"><Link to="/plans">Showing your latest 5 reports. See all →</Link></p>}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
