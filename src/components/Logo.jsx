import { useId } from 'react'
import { Link } from 'react-router-dom'

// Animated vector logo (replaces the old PNG): the leaf outline draws in, the sprout unfurls, then it gently glows.
export default function Logo({ light = false }) {
  const uid = useId().replace(/:/g, '')
  return (
    <Link to="/" className={`logo${light ? ' logo-light' : ''}`} aria-label="FITGEN home">
      <svg className="logo-mark" viewBox="0 0 200 240" width="34" height="40" aria-hidden="true">
        <defs>
          <linearGradient id={`lr${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c6f53a" /><stop offset="55%" stopColor="#4fd63a" /><stop offset="100%" stopColor="#12a84a" /></linearGradient>
        </defs>
        <path className="lm-ring" pathLength="1" stroke={`url(#lr${uid})`} d="M100 10 C120 40 172 82 172 134 C172 174 140 202 100 228 C60 202 28 174 28 134 C28 82 80 40 100 10 Z" />
        <line className="lm-stem" x1="100" y1="66" x2="100" y2="198" />
        <path className="lm-leaf l" fill={`url(#lr${uid})`} d="M100 142 C70 152 50 130 55 98 C86 96 105 114 100 142 Z" />
        <path className="lm-leaf r" fill={`url(#lr${uid})`} d="M100 142 C130 152 150 130 145 98 C114 96 95 114 100 142 Z" />
      </svg>
      <span className="logo-word"><b>FIT</b><em>GEN</em></span>
    </Link>
  )
}
