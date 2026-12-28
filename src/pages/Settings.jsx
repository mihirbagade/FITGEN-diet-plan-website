import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'
import Avatar from '../components/Avatar.jsx'

// Account info comes from Google and is read-only; name/diet details are edited in the assessment.
export default function Settings() {
  const { displayName, email, avatarUrl, profile, saveThemePreference, updateProfile, signOut } = useAuth()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const [mailState, setMailState] = useState({ saving: false, error: '' })
  const emailsOn = profile?.email_notifications !== false

  const choose = (t) => { setTheme(t); saveThemePreference(t) }
  async function toggleEmails(on) {
    setMailState({ saving: true, error: '' })
    const { error } = await updateProfile({ email_notifications: on })
    setMailState({ saving: false, error: error ? 'Could not save this setting. Make sure the Phase 7 database migration has been run, then try again.' : '' })
  }
  async function logout() { await signOut(); navigate('/', { replace: true }) }

  return (
    <section className="section">
      <div className="container settings-wrap">
        <h1>Settings</h1>

        <div className="form-card">
          <h2>Account</h2>
          <div className="profile-row">
            <Avatar url={avatarUrl} name={displayName} size={56} />
            <div><strong>{displayName}</strong><p className="small">{email}</p></div>
          </div>
          <p className="small">Your sign-in is managed by Google. To change your name or diet details, <Link to="/profile">edit your assessment</Link>.</p>
        </div>

        <div className="form-card">
          <h2>Appearance</h2>
          <div className="choice-grid" role="radiogroup" aria-label="Theme">
            {[['light', '☀️ Light'], ['dark', '🌙 Dark']].map(([v, l]) => (
              <label key={v} className={`choice-card${theme === v ? ' selected' : ''}`}>
                <input type="radio" name="theme" checked={theme === v} onChange={() => choose(v)} />
                <span><strong>{l}</strong></span>
              </label>
            ))}
          </div>
          <p className="small">Saved to your account and remembered on this device.</p>
        </div>

        <div className="form-card">
          <h2>Email notifications</h2>
          <label className="check">
            <input type="checkbox" checked={emailsOn} disabled={!profile || mailState.saving} onChange={(e) => toggleEmails(e.target.checked)} />
            <span>Email me when a new diet report is ready or my details are updated</span>
          </label>
          <p className="small">Sent to {email || 'your Google account email'}. The one-time welcome email is not affected. You can change this at any time.</p>
          {mailState.error && <p className="alert alert-error" role="alert">{mailState.error}</p>}
        </div>

        <div className="form-card">
          <h2>Your data</h2>
          <p>Your reports are kept until you delete them from <Link to="/plans">My Diet Plans</Link>. See the <Link to="/privacy">Privacy Policy</Link> for what is stored.</p>
          <div><button className="btn btn-outline" onClick={logout}>Log out</button></div>
        </div>
      </div>
    </section>
  )
}
