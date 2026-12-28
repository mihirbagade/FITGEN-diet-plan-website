import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import Logo from './Logo.jsx'
import ThemeToggle from './ThemeToggle.jsx'
import UserMenu from './UserMenu.jsx'
import { useAuth } from '../context/AuthContext.jsx'

// Public links point to anchors on the landing page; they work from any route.
const publicLinks = [
  { to: '/#home', label: 'Home' },
  { to: '/#about', label: 'About' },
  { to: '/#features', label: 'Features' },
  { to: '/#contact', label: 'Contact' },
]

const privateLinks = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/generate', label: 'Generate Diet Plan' },
  { to: '/plans', label: 'My Diet Plans' },
  { to: '/assistant', label: 'AI Nutrition Assistant' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(() => window.scrollY > 6)
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  const navRef = useRef(null)
  const barRef = useRef(null)
  const close = () => setOpen(false)

  // Shadow appears once the page is scrolled.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Sliding underline: rests under the active link, glides to whichever link is hovered or focused.
  // It is moved by writing styles directly (no React state), so hovering never re-renders the bar.
  useEffect(() => {
    const nav = navRef.current
    const bar = barRef.current
    if (!nav || !bar) return undefined
    const place = (el) => {
      if (!el) { bar.style.opacity = '0'; return }
      bar.style.opacity = '1'
      bar.style.width = `${el.offsetWidth}px`
      bar.style.top = `${el.offsetTop + el.offsetHeight + 6}px`
      bar.style.transform = `translateX(${el.offsetLeft}px)`
    }
    const rest = () => place(nav.querySelector('a.active'))
    const links = [...nav.querySelectorAll(':scope > a:not(.btn)')]
    const enter = (e) => place(e.currentTarget)
    links.forEach((a) => { a.addEventListener('mouseenter', enter); a.addEventListener('focus', enter); a.addEventListener('mouseleave', rest); a.addEventListener('blur', rest) })
    rest()
    window.addEventListener('resize', rest)
    return () => {
      links.forEach((a) => { a.removeEventListener('mouseenter', enter); a.removeEventListener('focus', enter); a.removeEventListener('mouseleave', rest); a.removeEventListener('blur', rest) })
      window.removeEventListener('resize', rest)
    }
  }, [pathname, user, loading])

  return (
    <header className={`navbar${scrolled ? ' scrolled' : ''}`}>
      <div className="container navbar-inner">
        <Logo />
        <button
          className={`nav-toggle${open ? ' is-open' : ''}`}
          aria-expanded={open}
          aria-controls="primary-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          <span /><span /><span />
        </button>
        <nav id="primary-nav" ref={navRef} className={`nav-links${open ? ' open' : ''}`} aria-label="Primary">
          <span className="nav-underline" ref={barRef} aria-hidden="true" />
          {user ? (
            <>
              {privateLinks.map((l, i) => (
                <NavLink key={l.to} to={l.to} onClick={close} style={{ '--i': i }}>{l.label}</NavLink>
              ))}
              <ThemeToggle />
              <UserMenu onNavigate={close} />
            </>
          ) : (
            <>
              {publicLinks.map((l, i) => (
                <Link key={l.label} to={l.to} onClick={close} style={{ '--i': i }}>{l.label}</Link>
              ))}
              <ThemeToggle />
              {!loading && <NavLink to="/login" className="btn btn-outline btn-sm" onClick={close}>Login</NavLink>}
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
