# Habit Journal

A habit tracker modelled on a handwritten monthly journal spread. Installable on phone and computer (PWA), works offline, and syncs between devices through a free Supabase account. Each person signs in with their own account and only they can read their data.

Plain static files: no build step.

## Files

| File | Purpose |
|---|---|
| `index.html` | The whole app |
| `config.js` | **You fill in** your Supabase URL and anon key |
| `supabase/schema.sql` | Database tables and the row-level security that keeps users' data private |
| `sw.js`, `manifest.webmanifest`, `icons/` | Make it installable and offline-capable |
| `vendor/supabase.js` | Supabase client, vendored so the app has no CDN dependency |

## Setup (about 10 minutes)

### 1. Create the Supabase project
1. Sign up at supabase.com and create a new project (free tier).
2. Open **SQL Editor -> New query**, paste all of `supabase/schema.sql`, and press **Run**.
3. Open **Project Settings -> API**. Copy the **Project URL** and the **anon public** key into `config.js`.
   Never use the `service_role` key. The anon key is meant to be public; the row-level security in the SQL is what protects the data.
4. **Authentication -> Providers -> Email**: leave it enabled. Optionally turn off "Confirm email" while testing (leave it on for real users).
5. **Authentication -> URL Configuration**: set **Site URL** to your hosted address from step 2 below (needed for password-reset and confirmation links).

### 2. Host it (GitHub Pages)
1. Push this repo to GitHub.
2. Repo **Settings -> Pages -> Build and deployment**: Source = *Deploy from a branch*, Branch = `main`, folder = `/ (root)`. Save.
3. After a minute the app is live at `https://<your-username>.github.io/HabitTracker/`.

### 3. Install it
- **iPhone (Safari):** Share -> Add to Home Screen.
- **Android (Chrome):** menu -> Install app.
- **Computer (Chrome/Edge):** install icon in the address bar.

Open the app, tap the sync button at the top right (it says "sign in to sync"), create an account, and sign in with the same account on your other devices.

## How sync works
- Everything is saved on the device first, so the app works offline.
- When online and signed in, changes upload and other devices update live.
- If two devices edit the same day, the most recent edit wins.
- Signing out clears this device's copy (your data stays in the cloud).
- "Delete my cloud data" in the account dialog removes your rows from the database.

## Test locally
Service workers need http, not file://. Serve the folder with any static server, e.g. `npx serve .` or `python -m http.server`, then open the address it prints.

## Notes if other people use it
You're storing people's weight and sleep. Keep Supabase email confirmation on, and tell users what is stored (what they enter, readable only by them).

## Updating an existing database
When a release changes `supabase/hardening.sql` (for example, the per-month habit plans raised the config size limit to 60000), open the Supabase SQL Editor, paste that file and run it again. It is safe to re-run.

## How habits per month work
- Each month can have its own habit list. A month without one inherits from the nearest earlier month, so a change applies "from this month onward".
- Earlier months are never rewritten, and removing a habit never deletes ticks: they stay stored and show in the months that used the habit. Removed habits can be brought back, history included, from the planner ("Used before").
