// "3 days ago", "yesterday", "just now". `now` is passed in so components stay pure.
export function relativeTime(iso, now) {
  const diff = new Date(iso).getTime() - now
  const abs = Math.abs(diff)
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  if (abs < 60 * 1000) return 'just now'
  if (abs < 3600 * 1000) return rtf.format(Math.round(diff / 60000), 'minute')
  if (abs < 86400 * 1000) return rtf.format(Math.round(diff / 3600000), 'hour')
  if (abs < 30 * 86400 * 1000) return rtf.format(Math.round(diff / 86400000), 'day')
  return rtf.format(Math.round(diff / (30 * 86400000)), 'month')
}
