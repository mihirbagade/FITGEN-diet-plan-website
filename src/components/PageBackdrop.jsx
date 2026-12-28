import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../lib/motion.js'

// emoji, left %, top %, size px, float seconds, start offset seconds. Fixed values so renders stay pure.
const FLOATERS = [
  ['🥑', 4, 6, 34, 9, 0], ['🍎', 92, 10, 30, 11, -3], ['🥬', 26, 2, 28, 11, -6], ['🍌', 72, 3, 28, 10, -2],
  ['🥦', 7, 26, 38, 10, -5], ['💧', 95, 34, 26, 8, -2], ['🥕', 3, 48, 32, 12, -7], ['🍋', 90, 56, 34, 9, -4],
  ['🫐', 8, 70, 28, 11, -6], ['🥜', 94, 78, 30, 10, -1], ['🍇', 5, 88, 34, 12, -8], ['🌿', 88, 92, 36, 9, -3],
]

// Living page background: drifting colour blobs, a slow colour-wash, floating foods, and a soft glow that follows the mouse
// (the blobs also shift slightly with it). Put it first inside a <section className="has-bg">.
// Pointer effects write CSS variables directly (no React state) and run only while the mouse is moving.
export default function PageBackdrop() {
  const ref = useRef(null)

  useEffect(() => {
    const root = ref.current
    if (!root || prefersReducedMotion()) return undefined
    const target = { x: 0, y: 0, px: 0, py: 0 }
    const cur = { x: 0, y: 0, px: 0, py: 0 }
    let raf = 0
    const frame = () => {
      let moving = false
      for (const k of ['x', 'y', 'px', 'py']) {
        const d = target[k] - cur[k]
        cur[k] += d * 0.12
        if (Math.abs(d) > (k.length === 1 ? 0.5 : 0.002)) moving = true
      }
      root.style.setProperty('--mx', `${cur.x.toFixed(1)}px`)
      root.style.setProperty('--my', `${cur.y.toFixed(1)}px`)
      root.style.setProperty('--px', cur.px.toFixed(3))
      root.style.setProperty('--py', cur.py.toFixed(3))
      raf = moving ? requestAnimationFrame(frame) : 0
    }
    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return
      const r = root.getBoundingClientRect()
      target.x = e.clientX - r.left
      target.y = e.clientY - r.top
      target.px = (e.clientX / window.innerWidth) * 2 - 1
      target.py = (e.clientY / window.innerHeight) * 2 - 1
      if (!root.classList.contains('is-live')) { cur.x = target.x; cur.y = target.y; root.classList.add('is-live') }
      if (!raf) raf = requestAnimationFrame(frame)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
  }, [])

  return (
    <div className="page-bg" ref={ref} aria-hidden="true">
      <span /><span /><span /><span />
      <div className="page-bg-glow" />
      {FLOATERS.map(([e, x, y, s, d, dl]) => (
        <i key={e} style={{ '--x': `${x}%`, '--y': `${y}%`, '--s': `${s}px`, '--d': `${d}s`, '--dl': `${dl}s` }}>{e}</i>
      ))}
    </div>
  )
}
