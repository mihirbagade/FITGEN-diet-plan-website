# Phase 8 - Deploying FITGEN to Netlify

Live site: **https://fitgen-by-kabir.netlify.app**

Build settings come from `netlify.toml` (build `npm run build`, publish `dist`, functions `netlify/functions`, SPA redirect to `/index.html`). Nothing needs to be typed into the Netlify build settings screen.

## 1. Netlify environment variables

Netlify -> Site configuration -> Environment variables -> Add a variable. Use the same names as `.env.example`.

| Variable | Value | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase -> Project Settings -> API -> Project URL | public |
| `VITE_SUPABASE_ANON_KEY` | Supabase -> API -> `anon` public key | public |
| `VITE_GOOGLE_FORM_URL` | Google Forms -> Send -> link (optional) | public |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase -> API -> `service_role` key | **SECRET** |
| `OPENAI_API_KEY` | platform.openai.com -> API keys | **SECRET** |
| `OPENAI_MODEL` | exact model ID your OpenAI account can use | no |
| `RESEND_API_KEY` | resend.com -> API keys (optional) | **SECRET** |
| `EMAIL_FROM` | e.g. `FITGEN <noreply@your-verified-domain.com>` (optional) | no |
| `SITE_URL` | `https://fitgen-by-kabir.netlify.app` | no |

Rules:
- Never put a secret in a variable that starts with `VITE_` (those are visible in the browser).
- Mark the three secrets as "Contains secret values" when Netlify offers it.
- `VITE_*` values are baked in at build time: **after adding or changing any variable, run Deploys -> Trigger deploy -> Clear cache and deploy site.**

## 2. Supabase URL configuration

Supabase -> Authentication -> URL Configuration:
- **Site URL:** `https://fitgen-by-kabir.netlify.app`
- **Redirect URLs** (add each):
  - `https://fitgen-by-kabir.netlify.app/auth/callback`
  - `http://localhost:5173/auth/callback` (local development)

## 3. Google OAuth

Google Cloud Console -> APIs & Services -> Credentials -> your OAuth client:
- **Authorized redirect URI:** your Supabase callback, `https://<your-project-ref>.supabase.co/auth/v1/callback`. This does **not** change when the site moves to a new domain.
- **Authorized JavaScript origins** (add): `https://fitgen-by-kabir.netlify.app`

If the OAuth consent screen is still in "Testing", only listed test users can sign in. Publish it to let anyone log in.

## 4. Database

Run these in the Supabase SQL Editor (all are safe to re-run), in order: `001` ... `008` in `supabase/migrations/`. Saving the assessment fails until 006-008 are applied; emails need 005.

## 5. Resend (optional)

Without `RESEND_API_KEY` / `EMAIL_FROM`, emails are skipped and the rest of the site works. Resend's test sender can only deliver to your own Resend account address; to email users, verify a domain in Resend.

## 6. Function time limit (important for reports)

Generating a report calls OpenAI and typically takes 10-40 seconds. Netlify runs synchronous functions with a default limit of about 10 seconds, so on the default setting a report can fail with a timeout (the UI shows a generic error). Check Netlify's current limit for your plan under Site configuration -> Functions, raise it if your plan allows, and test a real report after deploying. If your plan cannot go high enough, reports need to be restructured to run as a background job (not done yet).

## 7. Smoke test after deploying

1. Open the site, switch theme, open on a phone width.
2. Sign in with Google (should return to the dashboard, not an error page).
3. Fill the assessment, generate a report, open and download the PDF.
4. Ask the AI assistant a question.
5. Browser console should show no red errors and no keys.

Quick health hint: opening `/.netlify/functions/generate-plan` returns `not_configured` until the environment variables above are set and the site is redeployed.
