# App reliability update — version 0.1.1

## Implemented

- Persistent Expo Router tabs with a 220 ms shifting transition, animated selection and press feedback. Reduced motion disables transitions.
- Separate retained scroll position, exercise search and muscle filters per tab.
- Profile account panel, Google identity/avatar, personal details, date of birth and goals.
- Native Google Credential Manager integration through Expo-recommended Nitro Google Sign-In; Firebase Authentication and per-user app cloud snapshots.
- Account-scoped device caches, revision-checked cloud writes, offline checkpoints, explicit conflict resolution and signed-out record import. Existing website records remain in their original namespace and are not migrated.
- Atomic workout set updates, durable rest deadline, completed-session corrections, timed/distance set units, and guarded unfinished forms.
- Correct selected-date nutrition/recovery, sleep hours/minutes, historical meal edits, improved calendar and muscle picker.
- Backup import review and safety copies, including recovery of damaged storage without erasing original bytes.

## Verification

- TypeScript and Expo ESLint pass.
- All 70 domain, editor, persistence, cloud coordinator and workspace tests pass.
- Prior focused Chrome tests cover drafts, rest timers, completed corrections, restore/undo and damaged storage recovery.
- Final web/Android bundle export and responsive browser regression are recorded in VERIFICATION.md after completion.
- No physical Android device or emulator is available here. Native Google sign-in, native keyboard behaviour and actual Firebase cloud access still require device verification.

## Remaining activation step

The user approved registration of com.formandfuel.preview and its signing certificate in the existing form-and-fuel Firebase project. Local browser control is currently disabled in Work settings, so registration could not be completed. No google-services.json is present. app.config.ts enables the Google config plugin and obtains the public OAuth web client ID once the correct file is supplied. The native account button clearly reports setup pending until then.

Android registration package: com.formandfuel.preview
Signing certificate SHA-1: 54:43:27:6E:C9:F8:93:A4:4B:9C:58:11:68:67:9E:08:87:7F:8D:3F
Signing certificate SHA-256: 6C:86:8C:32:0B:ED:90:5F:8F:01:34:FE:B0:1B:D4:BF:57:6A:E0:46:45:DC:01:CA:00:2C:56:F7:49:36:B6:BE

Do not distribute a new APK as Google-enabled before registering the Android app and adding its public google-services.json. Keep the same package and Expo signing key when building versionCode 2 to preserve installed device records.

No public website deployment, GitHub push, or production data migration was performed in this update.

## Android Firebase activation

The existing form-and-fuel project now has Android app 1:341518746868:android:31961bd6279f404fda8aa1 for com.formandfuel.preview. Its APK SHA-1 is registered. Google provider was verified enabled. The configuration file was assembled from observed public Firebase project, app and OAuth client fields after the console download stalled. No OAuth client secret is present. Signed APK build18184cd9-0bfd-447d-a354-e0cb3565848b was submitted with the existing remote signing key. Build completion and physical-device sign-in verification remain pending.
