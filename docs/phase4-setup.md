# Phase 4 setup: report generation (Netlify function + OpenAI)

## 1. Database
Supabase -> SQL Editor -> New query -> paste `supabase/migrations/003_generation_attempts.sql` -> Run.
(002 must already have been run.)

## 2. OpenAI API key
1. https://platform.openai.com -> Settings -> Billing: add a small prepaid credit (the API is billed separately from ChatGPT).
2. API keys -> Create new secret key. Copy it once.
3. Optional: set a monthly spend limit under Billing -> Limits.

## 3. Supabase service-role key
Supabase -> Project Settings -> API (or API Keys) -> copy the **service_role / secret** key.
This key bypasses all security rules. It must live ONLY in server environment variables.

## 4. Local environment
Open `.env` (git-ignored) and fill the server-side lines:
```
SUPABASE_SERVICE_ROLE_KEY=...
OPENAI_API_KEY=...
OPENAI_MODEL=<exact model ID from platform.openai.com/docs/models>
```
Never add `VITE_` in front of these.

## 5. Run locally WITH functions
`npm run dev` alone does not run Netlify Functions. Use:
```
npx netlify-cli dev
```
and open http://localhost:8888 (not 5173). The first run may ask you to install the CLI; accept.
Also add `http://localhost:8888/auth/callback` to Supabase -> Authentication -> URL Configuration -> Redirect URLs.

## 6. Test
Login -> complete the assessment -> "Generate my diet report". Check Table Editor -> `diet_plan_history`
for a new row each time you generate. Use "Print / Save as PDF" on the report.

## Notes
- Limit: 5 generation attempts per user per hour (stored in `plan_generation_attempts`).
- A report can take 10-40 seconds. On Netlify, check your plan's function timeout (default can be 10 s on some plans);
  if reports time out in production, raise the function timeout in Netlify settings.
- OPENAI_MODEL is required. Use a small, inexpensive model (the report is ~2k tokens).
- The AI never sees your name, email, medication or free-text medical history; only the fields needed for the plan.
