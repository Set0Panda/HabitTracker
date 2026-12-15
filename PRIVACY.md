# Privacy

Habit Tracker is a small personal project, not a company. This page explains in plain English what the app stores, where, and who can see it.

## What's stored

- **Your account:** your email address and password. Sign-in is handled by Supabase, which stores the password in scrambled (hashed) form, so nobody, including the app's owner, can read it.
- **Your journal:** your habits, ticks, rest days, notes and mantras, plus weight, sleep hours, sleep score and steps.
- **Your settings:** theme, font, language, units and goals, so they match on all your devices.
- **All of it is encrypted on your device before it's uploaded** (AES-256), locked with your password. A recovery key, shown to you once, can also unlock it. Neither your password nor your recovery key is stored anywhere.
- **On your device:** a copy of all of the above is kept on your phone or computer, so the app works offline.

## Watch and health data (Android app only)

The Android app reads steps, sleep and weight from Health Connect or Samsung Health on your phone. It uploads only **daily totals**: steps, sleep hours, sleep score and weight. It does not upload heart rate, location, workouts or minute-by-minute records.

If you turn on background sync, your phone seals these daily totals before uploading them, so only your own devices can open them. It uses a device key that can do one thing only: drop off sealed totals for your journal. The server stores only a scrambled copy (a hash) of that key. Signing out or turning background sync off removes it.

## Who can see it

- **Other users can't.** The database only lets each account read and change its own data.
- **The app's owner can't either.** The database only holds your journal in encrypted form. Whoever runs it can see your email address, which days have entries, when they were changed and how big they are, but not what's in them.
- **Nobody can rescue a lost journal.** If you forget your password *and* lose your recovery key, your journal can't be unlocked by anyone. You can start over, which deletes the locked copy.
- **It relies on honest code.** As with any web app, encryption only works if the app's code does what it says. The code is public on GitHub for anyone to check.

## What the app doesn't do

- No ads.
- No tracking or analytics.
- No selling or sharing of your data.
- Fonts and code come with the app, so it doesn't contact Google or other outside services when it loads.

## Outside services

- **Supabase** (supabase.com): stores accounts and journals.
- **Cloudflare Turnstile** (cloudflare.com): the "are you human?" check when you sign up, sign in or reset your password. It sees your browser and IP address for that check.
- **GitHub Pages** (github.com): hosts the app's files. Like any website host, it can see your IP address when the app loads.

## Your control

- **Download everything:** More → Your data → download a backup (JSON) or a spreadsheet (CSV).
- **Delete everything:** More → Your data → Delete my account. This permanently removes your account and all your data from the server. It can't be undone.
- **Use it without an account:** if you don't sign in, everything stays on your device only.

## Questions

Ask the person who shared the app with you.
