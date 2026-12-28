import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

// OAuth return URL. supabase-js exchanges the ?code= automatically during session restore;
// we wait for that, then route on the outcome (success, provider error, or nothing).
export default function AuthCallback() {
  const { user, loading } = useAuth()
  const { search, hash } = useLocation()

  const params = new URLSearchParams(search)
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''))
  const providerError = params.get('error_description') || hashParams.get('error_description') || params.get('error')

  if (providerError) {
    // Show a safe, generic message rather than echoing URL content.
    return <Navigate to="/login" replace state={{ authError: 'Google sign-in was cancelled or failed. Please try again.' }} />
  }
  if (loading) return <div className="page-loading" role="status">Signing you in…</div>
  if (user) return <Navigate to="/dashboard" replace />
  return <Navigate to="/login" replace state={{ authError: 'Sign-in could not be completed. Please try again.' }} />
}
