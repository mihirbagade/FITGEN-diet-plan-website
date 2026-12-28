# Phase 2 setup: Supabase + Google login

## 1. Supabase project
1. https://supabase.com -> New project (note the database password).
2. Project Settings -> API: copy **Project URL** and the **anon public** key.
3. In the project folder: copy `.env.example` to `.env` and paste both values. Restart `npm run dev`.
   (Never use the service_role key here. `.env` is git-ignored.)

## 2. Create the profiles table
Supabase -> SQL Editor -> New query -> paste `supabase/migrations/001_profiles.sql` -> Run.

## 3. Google OAuth client
1. https://console.cloud.google.com -> create/select a project.
2. APIs & Services -> OAuth consent screen: User type External, app name FITGEN, your support email, save.
   (Add yourself as a Test user while the app is in "Testing".)
3. Credentials -> Create credentials -> OAuth client ID -> **Web application**.
4. Authorised redirect URI: `https://<YOUR-PROJECT-REF>.supabase.co/auth/v1/callback`
   (shown in Supabase under Authentication -> Providers -> Google).
5. Copy the Client ID and Client secret.

## 4. Enable Google in Supabase
Authentication -> Providers -> Google -> enable, paste Client ID + secret, save.

## 5. Redirect URLs
Authentication -> URL Configuration:
- Site URL: `http://localhost:5173` (change to your Netlify domain at deployment)
- Redirect URLs: add `http://localhost:5173/auth/callback` (and later `https://YOUR-DOMAIN/auth/callback`)

## 6. Test
`npm run dev` -> Login -> Continue with Google -> you land on the dashboard with "Hello, <your name>!",
your avatar top-right, and a row in Table Editor -> profiles. Log Out returns you to the landing page.
