# Phase 6 setup: AI Nutrition Assistant

## 1. Run the database migration (once)
Supabase Dashboard → **SQL Editor** → **New query** → paste the whole of
`supabase/migrations/004_ai_quota.sql` → **Run**. Run 001, 002 and 003 first if you have not. It is safe to re-run.

It creates:
- `ai_message_log` (no browser access) and the functions `reserve_ai_message`, `finish_ai_message`, `release_ai_message` (only the server's service-role key can call them) and `get_ai_quota` (a signed-in user can read only their own count).

## 2. Environment variables
No new ones. The assistant uses the same server-side values as report generation:
`SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL` (and `VITE_SUPABASE_URL`).
`OPENAI_MODEL` must be a model that works with `max_completion_tokens` on the Chat Completions API.

## 3. Run locally
Two terminals, as in Phase 4/5:
```
npm run dev:functions     # serves /.netlify/functions on port 9999
npm run dev               # the website (restart it if it was already running)
```
Open `/assistant` after signing in.

## 4. How the limits work (all server-side)
| Rule | Where it is enforced |
|---|---|
| Login required | Function verifies the Supabase token; the user id comes only from it |
| 20 messages per India day, across all chats | `reserve_ai_message` (Postgres), day = `Asia/Kolkata` date; resets at 00:00 IST |
| No simultaneous overshoot | The user's `ai_usage` row is locked `FOR UPDATE` while reserving, plus `CHECK (messages_used <= 20)` |
| 1 request at a time | A reservation not yet finished blocks new ones (auto-expires after 90 s if a function dies) |
| 5 messages per minute | Counted from `ai_message_log` |
| AI failure doesn't use quota | The function calls `release_ai_message` (refunds once only) |
| Input ≤ 1000 chars | Checked in the function before reserving (invalid input costs nothing) |
| Output ≤ 500 tokens | `max_completion_tokens: 500` |
| Latest 10 messages as context | The new message + the latest 9 earlier turns; the client's history is re-sanitised |
| New chat doesn't reset quota | "New chat" only clears the on-screen conversation; quota lives in the database |

Only the user's messages count. The browser can only *read* the remaining count; it cannot change it.

## 5. Personalisation and safety
- The function reads the signed-in user's own saved assessment and latest report and sends a compact summary to the AI: diet preference, allergies, intolerances, foods to avoid/like, goal, activity, age, height, weights, meals per day, latest meals and calorie/macro targets. **Name, email, medications and free-text medical history are not sent.**
- Each answer is tagged **General nutrition info** or **Personalised guidance**. Without a saved profile/plan an answer can only be General.
- The prompt forbids diagnosis, medicine/supplement advice and result promises, and refers medical, pregnancy and eating-disorder questions to a professional. If a reply mentions a food on the user's allergy/avoid list, a reminder is appended.
- Prompts reduce risk but cannot guarantee the AI never says something wrong; the persistent on-page disclaimer says so.

## 6. Test checklist
1. Signed out → `/assistant` redirects to login.
2. Send a question → reply with a badge; remaining count drops by 1.
3. Click **New chat** → conversation clears, remaining count stays the same.
4. Refresh the page → remaining count unchanged.
5. Send 6 messages within a minute → the 6th is refused ("too quickly"), and a refused message does not use quota.
6. Paste more than 1000 characters → the counter turns red and Send is disabled.
7. Temporarily set a wrong `OPENAI_API_KEY` → you get an error and the remaining count does **not** drop.
8. After 20 messages the box is disabled and shows the IST reset time.
