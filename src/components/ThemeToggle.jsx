import { flushSync } from 'react-dom'
import { useTheme } from '../context/ThemeContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { prefersReducedMotion } from '../lib/motion.js'

const svgProps = { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const { saveThemePreference } = useAuth()
  const dark = theme === 'dark'

  const onClick = (e) => {
    const next = dark ? 'light' : 'dark'
    const root = document.documentElement
    // Set the attribute first so the browser's "after" snapshot is already the new theme; React state follows.
    const apply = () => { root.setAttribute('data-theme', next); flushSync(() => setTheme(next)) }
    saveThemePreference(next)

    if (typeof document.startViewTransition === 'function' && !prefersReducedMotion()) {
      // The new theme grows out of the button as a circle.
      const r = e.currentTarget.getBoundingClientRect()
      const x = r.left + r.width / 2
      const y = r.top + r.height / 2
      const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
      const t = document.startViewTransition(apply)
      t.ready
        .then(() => root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 650, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
        ))
        .catch(() => {})
    } else if (prefersReducedMotion()) {
      apply()
    } else {
      root.classList.add('theme-fade') // browsers without View Transitions: a short colour cross-fade
      apply()
      setTimeout(() => root.classList.remove('theme-fade'), 450)
    }
  }

  return (
    <button
      type="button"
      className={`theme-toggle${dark ? ' is-dark' : ''}`}
      onClick={onClick}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'}
    >
      <span className="tt-icons" aria-hidden="true">
        <svg className="tt-sun" {...svgProps}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
        <svg className="tt-moon" {...svgProps}>
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
        </svg>
      </span>
    </button>
  )
}
