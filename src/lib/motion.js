import { useEffect, useRef, useState } from 'react'

export const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// A number that eases up/down to `target` (null/undefined stays null). Reduced-motion users get the final value straight away.
export function useCountUp(target, { duration = 800, decimals = 0 } = {}) {
  const [value, setValue] = useState(0)
  const current = useRef(0)
  useEffect(() => {
    if (typeof target !== 'number' || Number.isNaN(target)) return undefined
    const from = current.current
    const dur = prefersReducedMotion() ? 0 : duration
    const t0 = performance.now()
    const f = 10 ** decimals
    let raf
    const tick = (t) => {
      const p = dur ? Math.min(1, (t - t0) / dur) : 1
      current.current = Math.round((from + (target - from) * (1 - (1 - p) ** 3)) * f) / f
      setValue(current.current)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration, decimals])
  return typeof target === 'number' && !Number.isNaN(target) ? value : null
}
