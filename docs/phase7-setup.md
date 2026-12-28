# Phase 7 setup: Google Form feedback page + Resend emails

## 1. Run the database migration (once)
Supabase Dashboard → **SQL Editor** → **New query** → paste all of `supabase/migrations/005_emails.sql` → **Run**
(after 001–004; safe to re-run). It adds `profiles.email_notifications` and the server-only `email_events` table that stops duplicate emails.

## 2. Feedback page (Google Form)
1. Create a form at https://forms.google.com (do not ask for health information).
2. In the form: **Send → link icon** → copy the long address. It must look like
   `https://docs.google.com/forms/d/e/XXXXXXXX/viewform` (short `forms.gle` links cannot be embedded).
3. Put it in `.env`: `VITE_GOOGLE_FORM_URL=<that address>`, then restart `npm run dev`.
   In Netlify add the same variable (Site configuration → Environment variables) before deploying.

The page is `/feedback` (footer link "Feedback"). Until the variable is set, visitors see a friendly "coming soon" message with the contact email.
Only `https://docs.google.com/forms/...` addresses are ever embedded.

## 3. Emails (Resend)
1. Create an account at https://resend.com and an API key: **API Keys → Create** (sending access is enough).
2. **Domains → Add domain**, add the DNS records Resend shows, and wait for "Verified". Without a verified domain, Resend only delivers to your own Resend account email (fine for testing with `onboarding@resend.dev`).
3. Add to `.env` (and later to Netlify environment variables; NEVER use a `VITE_` prefix for these):
   ```
   RESEND_API_KEY=re_...
   EMAIL_FROM=FITGEN <noreply@your-verified-domain.com>
   SITE_URL=http://localhost:5173        # production: your https site address, no trailing slash
   ```
4. Restart `npm run dev:functions` so it reads the new values.

If `RESEND_API_KEY` or `EMAIL_FROM` is missing, emails are quietly skipped and nothing else is affected.

## 4. Which emails are sent
| Email | When | Duplicate rule |
|---|---|---|
| Welcome | First time the user signs in (asked once per browser session until it succeeds) | One per user, ever |
| Diet report ready | Right after `generate-plan-background` saves a report (sent by the server, not the browser) | One per report |
| Details updated | When the user submits their completed assessment | At most one per India day |

- Recipient is always the signed-in user's own email from the verified token. The browser cannot supply an address, subject or content.
- Emails contain no health figures: just a link and general text. The footer carries "FITGEN | Contact: Kabir Bagade (For more info)".
- "Report ready" and "Details updated" can be switched off in **Settings → Email notifications**. The one-time welcome email is not affected.
- A failed email is logged as `failed` in `email_events` and never breaks the feature: a report is already saved before its email is attempted. Failed welcome/update emails are retried later; there is no SMS.

## 5. Test checklist
1. Open `/feedback` → placeholder (no URL) or the embedded form (URL set).
2. Sign in with a **new** Google account → welcome email arrives once; sign out/in again → no second one.
3. Generate a report → "report ready" email with a working "View my report" link.
4. Submit the assessment twice in a day → only one "details updated" email.
5. Settings → untick Email notifications → generate another report → no email.
6. Remove `RESEND_API_KEY` → generating a report still succeeds.
7. Supabase → Table editor → `email_events` shows the `sent` / `failed` rows.
