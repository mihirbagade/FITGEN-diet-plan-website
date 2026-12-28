// Email helpers (Resend). Server only. Pure template functions + a delivery function that:
//  - never throws (a failed email must never break the feature that triggered it),
//  - claims a (user, kind, key) row first so the same email cannot be sent twice,
//  - sends only to the address of the VERIFIED user (never an address from the request).
import { BRAND } from '../../../src/lib/brand.js'

export const KINDS = ['welcome', 'plan_created', 'profile_updated']
const SEND_TIMEOUT_MS = 8000
const STALE_CLAIM_MS = 5 * 60 * 1000

// ---------- Config ----------

export function emailConfig() {
  const apiKey = process.env.RESEND_API_KEY
  const from = (process.env.EMAIL_FROM || '').trim()
  // A header-injection guard: no line breaks in the From value.
  if (!apiKey || !from || /[\r\n]/.test(from)) return null
  let site = (process.env.SITE_URL || '').trim().replace(/\/+$/, '')
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(site)) site = ''
  return { apiKey, from, site }
}

// ---------- Templates ----------

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const firstName = (name) => String(name || '').replace(/[\r\n\t]+/g, ' ').trim().split(/\s+/)[0]?.slice(0, 40) || 'there'

const CONTENT = {
  welcome: (n) => ({
    subject: 'Welcome to FITGEN',
    preheader: 'Your personalised nutrition journey starts here.',
    title: `Welcome to FITGEN, ${n}!`,
    paragraphs: [
      'Thanks for joining FITGEN. Here is how to get the most out of it:',
    ],
    bullets: [
      'Complete the short diet assessment (you can save your progress and come back).',
      'Generate your personalised diet report and download it as a PDF.',
      'Ask the AI Nutrition Assistant everyday food questions (20 messages a day).',
    ],
    cta: { label: 'Complete my assessment', path: '/generate' },
  }),
  plan_created: (n, d) => ({
    subject: 'Your FITGEN diet report is ready',
    preheader: 'Your new diet report has been saved to My Diet Plans.',
    title: 'Your new diet report is ready',
    paragraphs: [
      `Hi ${n}, your new diet report${d.when ? ` (${d.when})` : ''} has been generated and saved to My Diet Plans. Your earlier reports are kept, so you can compare them any time.`,
      'Figures in the report are estimates and general guidance, not medical advice. If the report recommends a professional review, please speak to a qualified doctor or registered dietitian.',
    ],
    cta: { label: 'View my report', path: d.reportId ? `/plans/${d.reportId}` : '/plans' },
  }),
  profile_updated: (n) => ({
    subject: 'Your FITGEN details were updated',
    preheader: 'Your diet assessment was saved.',
    title: 'Your details were updated',
    paragraphs: [
      `Hi ${n}, your FITGEN diet assessment was just saved.`,
      'If you did not make this change, please contact us using the details below.',
      'Want a plan based on your latest answers? You can generate an updated report at any time. Your older reports are never overwritten.',
    ],
    cta: { label: 'Generate an updated plan', path: '/generate-report' },
  }),
}

// Returns { subject, html, text }. `data` = { name, siteUrl, ...kindSpecific }.
export function buildEmail(kind, data) {
  const make = CONTENT[kind]
  if (!make) throw new Error('unknown email kind')
  const n = firstName(data.name)
  const c = make(n, data)
  const site = data.siteUrl || ''
  const ctaUrl = site && c.cta ? `${site}${c.cta.path}` : ''
  const settingsUrl = site ? `${site}/settings` : ''
  const contact = `${BRAND.name} | ${BRAND.tagline} | Contact: ${BRAND.contact} (${BRAND.contactNote})`

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.title)}</title></head>
<body style="margin:0;padding:0;background:#f3f7f4;font-family:Arial,Helvetica,sans-serif;color:#26332b;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(c.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f7f4;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #dfeae3;">
<tr><td style="background:#0b3d22;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:bold;letter-spacing:2px;">${esc(BRAND.name)}</td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#12261a;">${esc(c.title)}</h1>
${c.paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">${esc(p)}</p>`).join('\n')}
${c.bullets ? `<ul style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.6;">${c.bullets.map((b) => `<li style="margin-bottom:6px;">${esc(b)}</li>`).join('')}</ul>` : ''}
${ctaUrl ? `<p style="margin:22px 0;"><a href="${esc(ctaUrl)}" style="background:#178a47;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;font-size:15px;display:inline-block;">${esc(c.cta.label)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:18px 28px;background:#f7fbf8;border-top:1px solid #dfeae3;font-size:12px;line-height:1.6;color:#6b7a71;">
<strong style="color:#0b3d22;">${esc(BRAND.name)}</strong> | ${esc(BRAND.tagline)}<br>Contact: ${esc(BRAND.contact)} (${esc(BRAND.contactNote)})<br>
FITGEN gives general nutrition information, not medical advice.${settingsUrl && kind !== 'welcome' ? `<br>You can switch these emails off in <a href="${esc(settingsUrl)}" style="color:#178a47;">Settings</a>.` : ''}
</td></tr>
</table></td></tr></table></body></html>`

  const text = [
    c.title, '', ...c.paragraphs, ...(c.bullets ? ['', ...c.bullets.map((b) => `- ${b}`)] : []),
    ...(ctaUrl ? ['', `${c.cta.label}: ${ctaUrl}`] : []), '', '--', contact,
    'FITGEN gives general nutrition information, not medical advice.',
    ...(settingsUrl && kind !== 'welcome' ? [`Switch these emails off: ${settingsUrl}`] : []),
  ].join('\n')

  return { subject: c.subject, html, text }
}

// ---------- Delivery ----------

// India calendar date (used to limit "profile updated" emails to one per day).
export const istDate = (now = Date.now()) => new Date(now + 5.5 * 3600 * 1000).toISOString().slice(0, 10)

async function resendSend(cfg, { to, subject, html, text, idempotencyKey }) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS)
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: controller.signal,
      headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ from: cfg.from, to: [to], subject, html, text }),
    })
    if (res.ok) return { ok: true }
    const body = await res.json().catch(() => null)
    // Log only the provider's error name/status (no addresses, no content).
    console.error('email: Resend rejected the request:', res.status, body?.name || '', String(body?.message || '').slice(0, 120))
    return { ok: false, code: `http_${res.status}` }
  } catch (err) {
    console.error('email: Resend call error:', err?.name || 'error')
    return { ok: false, code: err?.name === 'AbortError' ? 'timeout' : 'network' }
  } finally {
    clearTimeout(timer)
  }
}

// Insert-first claim. Returns true if THIS call owns the right to send. A failed (or long-stuck) earlier attempt may be retried.
async function claim(admin, userId, kind, key) {
  const { error } = await admin.from('email_events').insert({ user_id: userId, kind, dedupe_key: key })
  if (!error) return true
  if (error.code !== '23505') throw new Error(`claim failed (${error.code || 'db'})`)
  const stale = new Date(Date.now() - STALE_CLAIM_MS).toISOString()
  const { data } = await admin
    .from('email_events')
    .update({ status: 'sending', error_code: null })
    .eq('user_id', userId).eq('kind', kind).eq('dedupe_key', key)
    .or(`status.eq.failed,and(status.eq.sending,updated_at.lt.${stale})`)
    .select('id')
  return Array.isArray(data) && data.length === 1
}

// Sends one email. NEVER throws. Returns { status: 'sent'|'skipped'|'failed', reason? }.
//   user = { id, email } from the verified token; name = display name.
export async function deliverEmail(admin, { user, name, kind, key, data = {} }) {
  try {
    const cfg = emailConfig()
    if (!cfg) return { status: 'skipped', reason: 'not_configured' }
    if (!KINDS.includes(kind) || !user?.id || !user?.email) return { status: 'skipped', reason: 'invalid' }

    // Welcome is a one-time transactional email; everything else respects the user's Settings choice.
    if (kind !== 'welcome') {
      const { data: prof } = await admin.from('profiles').select('email_notifications').eq('id', user.id).maybeSingle()
      if (prof && prof.email_notifications === false) return { status: 'skipped', reason: 'opted_out' }
    }

    if (!(await claim(admin, user.id, kind, key))) return { status: 'skipped', reason: 'duplicate' }

    const msg = buildEmail(kind, { ...data, name, siteUrl: cfg.site })
    const res = await resendSend(cfg, { to: user.email, ...msg, idempotencyKey: `${kind}-${user.id}-${key}`.slice(0, 250) })

    await admin.from('email_events')
      .update(res.ok ? { status: 'sent', error_code: null } : { status: 'failed', error_code: res.code })
      .eq('user_id', user.id).eq('kind', kind).eq('dedupe_key', key)
    return res.ok ? { status: 'sent' } : { status: 'failed', reason: res.code }
  } catch (err) {
    console.error('email: delivery error:', String(err?.message || '').slice(0, 120))
    return { status: 'failed', reason: 'error' }
  }
}
