import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { isSupabaseConfigured } from '../lib/supabase.js'

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.9 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

export default function Login() {
  const { user, loading, signInWithGoogle } = useAuth()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(location.state?.authError || '')

  if (!loading && user) return <Navigate to="/dashboard" replace />

  async function handleGoogle() {
    setError('')
    setBusy(true)
    const { error: err } = await signInWithGoogle()
    // On success the browser is redirected to Google, so we only reach here on failure.
    if (err) {
      setError('We could not start Google sign-in. Please try again.')
      setBusy(false)
    }
  }

  return (
    <section className="section page-narrow">
      <div className="container">
        <div className="auth-card">
          <h1>Welcome to FITGEN</h1>
          <p>Sign in with your Google account to create diet plans, view your history and use the AI assistant.</p>

          {!isSupabaseConfigured && (
            <div className="alert alert-warn" role="alert">
              Supabase is not configured yet. Copy <code>.env.example</code> to <code>.env</code>, add your Supabase URL and
              anon key, then restart the dev server.
            </div>
          )}
          {error && <div className="alert alert-error" role="alert">{error}</div>}

          <button className="btn btn-google" onClick={handleGoogle} disabled={busy || loading || !isSupabaseConfigured}>
            <GoogleIcon /> {busy ? 'Redirecting to Google…' : 'Continue with Google'}
          </button>
          <p className="small">By continuing you agree to our <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.</p>
          <p className="small"><Link to="/">← Back to home</Link></p>
        </div>
      </div>
    </section>
  )
}
