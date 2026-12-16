# Habit Tracker

A habit tracker modelled on a handwritten monthly journal spread. Installable on phone and computer (PWA), works offline, and syncs between devices through a free Supabase account. Each person signs in with their own account and only they can read their data.

Plain static files: no build step.

## Files

| File | Purpose |
|---|---|
| `index.html` | The whole app |
| `config.js` | **You fill in** your Supabase URL and anon key |
| `PRIVACY.md` | Plain-English privacy notice (also in the app under More → Privacy) |
| `supabase/schema.sql` | Database tables, privacy rules and storage limits. Safe to re-run |
| `supabase/rls_test.sql` | Optional self-test that tries to read other users' data |
| `sw.js`, `version.js`, `manifest.webmanifest`, `icons/` | Make it installable and offline-capable |
| `vendor/supabase.js` | Supabase client, vendored so the app has no CDN dependency |

## Setup (about 10 minutes)

### 1. Create the Supabase project
1. Sign up at supabase.com and create a new project (free tier).
2. Open **SQL Editor -> New query**, paste all of `supabase/schema.sql`, and press **Run**. Re-run the same file after any app update that touches it: it is safe to repeat and never touches your entries.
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
- **More → Your data** lets people export their journal (backup file or spreadsheet), restore from a file, erase this device, delete their cloud copy, or delete their account. Deleting the account uses the `delete_my_account()` function in `supabase/schema.sql` (run that script once after updating the app).

## Test locally
Service workers need http, not file://. Serve the folder with any static server, e.g. `npx serve .` or `python -m http.server`, then open the address it prints.

## Notes if other people use it
You're storing people's weight and sleep. Keep Supabase email confirmation on, and tell users what is stored (what they enter, readable only by them).

## How habits per month work
- Each month can have its own habit list. A month without one inherits from the nearest earlier month, so a change applies "from this month onward".
- Earlier months are never rewritten, and removing a habit never deletes ticks: they stay stored and show in the months that used the habit. Removed habits can be brought back, history included, from the planner ("Used before").

## Android app with watch sync
`android-app/` wraps this web app in a native Android shell (Capacitor) and adds **More → Watch sync**: steps, sleep and weight are read from Health Connect, which a Samsung watch fills through Samsung Health. Values you type are never overwritten, and a habit named like "10,000 steps" ticks itself when you reach that number.

GitHub builds the APK for you (`.github/workflows/android.yml`). After a successful run, download **HabitTracker.apk** from the Releases page (tag `android-latest`), open it on the phone and allow "install unknown apps". The shell loads the hosted web app, so web updates reach it without a new APK. `android-app/debug.keystore` is a throwaway key that keeps updates installable over older builds.

## Shipping an update

Every change people will notice goes out with a note in What's new, in every language:

1. Add an entry at the top of `WHATS_NEW` in `app.js` (`v:"YYYY-MM-DD"`, newest first). It pops up once after the update and stays under More → What's new.
2. Put the same lines in a tab-separated file, one line per language code (`en` first), and run `perl tools/add-strings.pl that-file.tsv`. The script refuses to run if a language is missing.
3. Bump `APP_VERSION` in `version.js`. Phones then fetch the new files, and an app left open in the background offers to reload.
