import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { loadReport } from '../lib/reports.js'
import ReportView from '../components/ReportView.jsx'

export default function Report() {
  const { id } = useParams()
  const [state, setState] = useState({ loading: true, report: null, error: false })

  useEffect(() => {
    let cancelled = false
    loadReport(id)
      .then((report) => { if (!cancelled) setState({ loading: false, report, error: false }) })
      .catch(() => { if (!cancelled) setState({ loading: false, report: null, error: true }) })
    return () => { cancelled = true }
  }, [id])

  if (state.loading) return <div className="page-loading" role="status">Loading report…</div>
  if (state.error || !state.report) {
    return (
      <section className="section page-narrow"><div className="container"><div className="auth-card">
        <h1>Report not found</h1>
        <p>This report doesn’t exist or isn’t yours.</p>
        <Link to="/dashboard" className="btn btn-primary">Back to dashboard</Link>
      </div></div></section>
    )
  }
  return <ReportView report={state.report} />
}
