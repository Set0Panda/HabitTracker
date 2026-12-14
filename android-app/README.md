# Android app

The Android app is a thin shell around the live site (https://set0panda.github.io/HabitTracker/),
plus native plugins for watch sync (Health Connect), Samsung's sleep score, reminders and background sync.

GitHub Actions builds it on every push that touches this folder, and publishes `HabitTracker.apk`
on the `android-latest` release.

## Updates install over the old app

Android only accepts an update signed with the same key and a higher version number, so the build:

- always signs with `debug.keystore` (SHA-256 `068eeea6…6371`), and fails if the APK has any other signature;
- sets the version to 1000 + the build's run number, so every build is newer than the last.

Web changes (everything outside this folder) don't need a new APK: reopening the app picks them up.
