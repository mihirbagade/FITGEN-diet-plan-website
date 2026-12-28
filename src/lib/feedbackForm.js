// Google Form embed URL. Set VITE_GOOGLE_FORM_URL to your form's address (it is public information, so VITE_ is fine).
// Only genuine Google Forms addresses are accepted, so a mistyped or malicious value can never be framed.
export function getFormUrl(raw = import.meta.env.VITE_GOOGLE_FORM_URL) {
  if (!raw || typeof raw !== 'string') return null
  let url
  try { url = new URL(raw.trim()) } catch { return null }
  if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com' || !url.pathname.startsWith('/forms/')) return null
  // "forms.gle" short links cannot be framed; the full docs.google.com/forms/... address is required.
  const openUrl = new URL(url)
  openUrl.searchParams.delete('embedded')
  url.searchParams.set('embedded', 'true')
  return { embedUrl: url.toString(), openUrl: openUrl.toString() }
}
