import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import Avatar from './Avatar.jsx'

export default function UserMenu({ onNavigate }) {
  const { displayName, email, avatarUrl, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const go = () => { setOpen(false); onNavigate?.() }

  async function handleLogout() {
    setOpen(false)
    onNavigate?.()
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <div className={`user-menu${open ? ' is-open' : ''}`} ref={ref}>
      <button type="button" className="avatar-btn" aria-haspopup="menu" aria-expanded={open} aria-label="Open account menu" onClick={() => setOpen((o) => !o)}>
        <Avatar url={avatarUrl} name={displayName} size={38} />
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <div className="dropdown-head" style={{ '--i': 0 }}>
            <Avatar url={avatarUrl} name={displayName} size={42} />
            <div>
              <strong>{displayName}</strong>
              <span>{email}</span>
            </div>
          </div>
          <Link role="menuitem" to="/profile" onClick={go} style={{ '--i': 1 }}><span aria-hidden="true">👤</span> My Profile</Link>
          <Link role="menuitem" to="/plans" onClick={go} style={{ '--i': 2 }}><span aria-hidden="true">🗂️</span> My Diet Plans</Link>
          <Link role="menuitem" to="/settings" onClick={go} style={{ '--i': 3 }}><span aria-hidden="true">⚙️</span> Settings</Link>
          <button role="menuitem" type="button" className="dropdown-logout" onClick={handleLogout} style={{ '--i': 4 }}><span aria-hidden="true">⎋</span> Log Out</button>
        </div>
      )}
    </div>
  )
}
