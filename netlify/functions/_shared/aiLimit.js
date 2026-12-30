// OpenAI answered "429": the site's shared AI allowance is used up (this is not the user's own FITGEN limit).
export class AiLimitError extends Error {
  constructor(resetMs) {
    super('AI usage limit reached')
    this.name = 'AiLimitError'
    this.resetMs = resetMs // epoch ms, or null when OpenAI gives no reset time (e.g. no credit left)
  }
}

// Reads the wait from "Please try again in 8h58m58.255s" / "12.5s" / "300ms", or else the retry-after header (seconds).
export function limitResetMs(errBody, retryAfter, now = Date.now()) {
  if (errBody?.error?.code === 'insufficient_quota') return null // needs billing; waiting does not help
  const text = String(errBody?.error?.message || '').match(/try again in ((?:\d+(?:\.\d+)?(?:ms|d|h|m|s))+)/i)?.[1]
  let ms = 0
  const UNIT = { d: 86400000, h: 3600000, m: 60000, s: 1000, ms: 1 }
  for (const [, n, u] of (text || '').matchAll(/(\d+(?:\.\d+)?)(ms|d|h|m|s)/gi)) ms += Number(n) * UNIT[u.toLowerCase()]
  if (!ms && Number(retryAfter) > 0) ms = Number(retryAfter) * 1000
  return ms ? now + ms : null
}

// Shown to visitors. The real cause (OpenAI 429) is written to the Netlify function log.
export function aiLimitMessage(resetMs, now = Date.now()) {
  const start = 'FITGEN is temporarily under maintenance.'
  if (!resetMs) return `${start} Please try again later.`
  const reset = new Date(Math.ceil(resetMs / 60000) * 60000)
  const opt = { timeZone: 'Asia/Kolkata' }
  const day = (d) => d.toLocaleDateString('en-IN', { ...opt, day: 'numeric', month: 'short' })
  const time = reset.toLocaleTimeString('en-IN', { ...opt, hour: 'numeric', minute: '2-digit', hour12: true })
  const when = day(reset) === day(new Date(now)) ? `${time} IST` : `${time} IST on ${day(reset)}`
  return `${start} Please try again after ${when}.`
}
