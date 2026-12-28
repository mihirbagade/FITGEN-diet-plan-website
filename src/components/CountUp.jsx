import { useCountUp } from '../lib/motion.js'

// Animated number. Shows `fallback` when there is no value yet.
export default function CountUp({ value, decimals = 0, duration = 800, fallback = '—' }) {
  const v = useCountUp(value, { duration, decimals })
  if (v == null) return fallback
  return <span className="count-up">{decimals ? v.toFixed(decimals) : v}</span>
}
