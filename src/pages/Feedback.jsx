import { getFormUrl } from '../lib/feedbackForm.js'
import { BRAND } from '../lib/brand.js'
import '../feedback.css'

// Shows the Google Form inside the site. The form address comes from VITE_GOOGLE_FORM_URL.
export default function Feedback() {
  const form = getFormUrl()
  return (
    <section className="section">
      <div className="container feedback-wrap">
        <h1>Feedback</h1>
        <p className="feedback-lead">Tell us what is working and what could be better. It helps us improve {BRAND.name}.</p>

        {form ? (
          <>
            <div className="feedback-frame">
              <iframe
                title="FITGEN feedback form"
                src={form.embedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                sandbox="allow-scripts allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              >
                Loading…
              </iframe>
            </div>
            <p className="small">Form not loading? <a href={form.openUrl} target="_blank" rel="noopener noreferrer">Open it in a new tab</a>. Please do not share sensitive health information in this form.</p>
          </>
        ) : (
          <div className="notice" role="status">
            <h3>Feedback form coming soon</h3>
            <p>The feedback form has not been connected yet. In the meantime you can reach us at <a href="mailto:bagadekabir25@gmail.com">bagadekabir25@gmail.com</a>.</p>
            {import.meta.env.DEV && (
              <p className="small"><strong>Developer note:</strong> placeholder shown because <code>VITE_GOOGLE_FORM_URL</code> is not set to a valid <code>https://docs.google.com/forms/…</code> address. See docs/phase7-setup.md.</p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
