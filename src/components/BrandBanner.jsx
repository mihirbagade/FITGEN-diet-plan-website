import { useEffect, useRef, useState } from 'react'

const SPARKS = [[8, 0, 7], [18, 2.5, 9], [30, 1, 6], [42, 4, 10], [55, 0.5, 8], [66, 3, 7], [78, 1.5, 9], [90, 4.5, 6], [24, 5, 8], [72, 6, 10]]

// Animated brand banner built from SVG + CSS (replaces the old static image). Plays when it scrolls into view.
export default function BrandBanner() {
  const ref = useRef(null)
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    if (!('IntersectionObserver' in window)) { const t = setTimeout(() => setSeen(true), 0); return () => clearTimeout(t) }
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { setSeen(true); io.disconnect() } }, { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div className={`bb${seen ? ' in' : ''}`} ref={ref} role="img" aria-label="FITGEN. Smart nutrition. Better you. Powered by Kabir Bagade">
      <div className="bb-aurora" aria-hidden="true" />
      <div className="bb-grid" aria-hidden="true" />
      <div className="bb-sparks" aria-hidden="true">
        {SPARKS.map(([x, d, s], i) => <i key={i} style={{ '--x': `${x}%`, '--d': `${d}s`, '--s': `${s}px` }} />)}
      </div>

      <div className="bb-inner" aria-hidden="true">
        <svg className="bb-emblem" viewBox="0 0 200 240">
          <defs>
            <linearGradient id="bbRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#d4ff3a" /><stop offset="55%" stopColor="#5fe33a" /><stop offset="100%" stopColor="#12a84a" /></linearGradient>
            <linearGradient id="bbLeaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c6f53a" /><stop offset="100%" stopColor="#16a34a" /></linearGradient>
          </defs>
          <path className="bb-ring" pathLength="1" d="M100 8 C120 38 172 80 172 132 C172 172 140 200 100 226 C60 200 28 172 28 132 C28 80 80 38 100 8 Z" />
          <line className="bb-stem" x1="100" y1="64" x2="100" y2="196" />
          <path className="bb-leaf l" d="M100 142 C70 152 50 130 55 98 C86 96 105 114 100 142 Z" />
          <path className="bb-leaf r" d="M100 142 C130 152 150 130 145 98 C114 96 95 114 100 142 Z" />
        </svg>

        <div className="bb-word">
          <span className="bb-fit">{'FIT'.split('').map((c, i) => <b key={i} style={{ '--i': i }}>{c}</b>)}</span>
          <span className="bb-gen">{'GEN'.split('').map((c, i) => <b key={i} style={{ '--i': i + 3 }}>{c}</b>)}</span>
        </div>

        <div className="bb-tag"><i /><span>Smart nutrition. Better you.</span><i /></div>
        <div className="bb-pill"><i className="bb-dot" />Powered by <strong>Kabir Bagade</strong></div>
      </div>
    </div>
  )
}
