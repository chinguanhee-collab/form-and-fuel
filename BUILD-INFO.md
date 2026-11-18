# Android preview 0.2.1

Latest verified APK: [Download Form & Fuel 0.2.1](https://expo.dev/artifacts/eas/b4iPiI1QiHXxoK11gzKqzanK3h6jK3zmXSia1U_9HQU.apk).

- Build: https://expo.dev/accounts/potato0s-team/projects/formandfuel/builds/060cad23-d9d6-4886-a26d-d78d3f29abf8
- Android version code 12; package com.formandfuel.preview.
- Size: 112286218 bytes.
- SHA-256: db5281270b42bc71085e8428cf3aa3a482da9603146ecbbab53d01e9d1895a87.
- Previous signing certificate verified: install over the existing app.

Adds recorded resting heart rate and watch workouts, including badminton duration and average/peak HR samples. Shortens Health Connect copy. Source records are required; missing readings remain unavailable. Allow the three new read permissions through Connect your watch, select Google Health and sync.

88 unit tests, lint, typecheck, four responsive widths and main browser flows passed. Final APK CRC, certificate, all six health permissions, summary UI, Google sign-in native library and retained push-up video passed. Physical handset imports remain untested. Production website is unchanged. See UPDATE-0.2.1.md.

# Previous release: 0.2.0

# Android preview build

The latest verified APK is Form & Fuel 0.2.0, Android version code 11.

- [Download Form & Fuel 0.2.0](https://expo.dev/artifacts/eas/DcrmBuGFQKP-qkP4GHBNHAFGh-p8I7il9xORY3fH_gU.apk).
- [Successful Expo build](https://expo.dev/accounts/potato0s-team/projects/formandfuel/builds/90d3fc4a-c61e-40da-b7a2-8f869b6cda16).
- Package: com.formandfuel.preview.
- Size: 112282174 bytes (about 112 MB).
- Local copy: .artifacts/Form-Fuel-Preview-0.2.0.apk.
- SHA-256: da78cfd3609cf25d4ce681a7c92ba723ea81968ef770232dfa1cf534d611c96a.
- Signing certificate SHA-1: 54:43:27:6E:C9:F8:93:A4:4B:9C:58:11:68:67:9E:08:87:7F:8D:3F, matching earlier installed previews.

Install over the existing app to retain device records. No Expo Go or connection to the development laptop is needed to run the installed APK.

## What changed

Reference-led visual refresh: larger headings and readable body text, soft neutral cards, filled interactive anatomy with coral highlighting, front/back segments and 44px muscle selector buttons. Training adds real seven-day session counts/profile weight, a 12-week training-day grid and recorded load-times-repetitions. Saved routines appear before secondary history on phones, with Start/resume before exercise previews; desktop uses paired summary/activity and a two-column routine collection. The existing dark palette, logo and coral accent remain.

The push-up video, other exercise guides, Google sign-in, nutrition, recovery and Health Connect are retained. Storage keys and account/fitness schemas are unchanged. No new video generation or Higgsfield credits were used.

## Verification

84 unit tests, lint and TypeScript pass. Main routine/session/nutrition/profile flows, all five tabs and new selectors/actions were checked at 360/390/768/1440px. Sample records remain unchanged after visual interactions, and isolated browser checks make no fitness-account calls. The push-up and five anatomical guides retain their playback checks. Taste inspection has zero failures and warnings with an explicit 36px-title allowance matching the reference. See .taste-skill/reference-refresh for before/after evidence.

The cloud build succeeded. The downloaded APK passes CRC, previous signing certificate, ARM64 Google sign-in library, retained health permissions, new native video module and the refreshed UI's identifying labels. Its single embedded push-up video matches the approved source exactly. Evidence: .artifacts/apk-verification-0.2.0.json and .artifacts/illustrated-apk-verification-0.2.0.json.

Physical handset rendering has not been tested here; check it after installation. The [temporary sample preview](https://cluster-six-korean-jesus.trycloudflare.com/muscle) is separate from account data and needs its local server/tunnel running. The production website is unchanged. See UPDATE-0.2.0.md for release notes.

# Previous release: 0.1.9

The previous verified APK is Form & Fuel 0.1.9, Android version code 10.

- [Download Form & Fuel 0.1.9](https://expo.dev/artifacts/eas/Yl7iDqEOjWpiC5g3638vXXQFqp8qyFLFyXQxdM14GVE.apk).
- [Successful Expo build](https://expo.dev/accounts/potato0s-team/projects/formandfuel/builds/262dff7b-8412-4129-9576-6f0b71ebacc5).
- Package: com.formandfuel.preview.
- Size: 112274798 bytes, approximately 112 MB.
- Local copy: .artifacts/Form-Fuel-Preview-0.1.9.apk.
- File SHA-256: 600466c8ff7f865b98c4b8ceea1b2395fa6ab27a922dfb8d81bfd9b924d0d864.
- Signing certificate SHA-1: 54:43:27:6E:C9:F8:93:A4:4B:9C:58:11:68:67:9E:08:87:7F:8D:3F, matching earlier installed previews.

Install over the existing app to retain device records. This is a standalone APK; the laptop and Expo Go are not needed to run it.

## What changed

Muscle > search Push-up > open its exercise guide > Animation. The same player appears inside a saved workout's View technique panel. The approved illustrated MP4 is bundled once for offline playback: 2.8-second loop, 854 by 480, 30 fps. Play/pause and 0.5x/1x speed are available. Muscle view retains the original highlighted anatomy guide. Other exercise guides are unchanged. This reuse spent no additional Higgsfield credits.

## Release verification

The cloud build finished successfully. Download HTTP status, full APK CRC, ARM64 Google sign-in library, previous signing certificate, retained health permissions, new native ExpoVideo registration, new player UI and an exact SHA-256 match for the single embedded video all passed. Evidence: .artifacts/apk-verification-0.1.9.json and .artifacts/illustrated-apk-verification-0.1.9.json. The original Kotlin class name is optimized by R8; the checker verifies stable native module/event registrations instead.

Lint and TypeScript passed for this release. The feature also passed 82 unit tests, web and Android bundle exports, browser layouts at 390/768/1440px, playback/loop/speed controls, reduced motion, background pause, anatomical fallback and workout reuse. All five existing anatomical animations pass their normal/reduced-motion checks.

Physical Android playback has not been tested on this computer. Qualified exercise-technique review remains necessary before a public instructional release. Existing storage keys, Google account identity, Firebase fitness schema and production website were not changed.

See UPDATE-0.1.9.md for the release notes and the retained Health Connect setup below.

# Previous release: 0.1.8

The previous verified APK is Form & Fuel 0.1.8, Android version code 9.

- Download [Form & Fuel 0.1.8](https://expo.dev/artifacts/eas/FEWXfcSzj0C2swCfreOye_cnGrVgBnPjRsxOD4n3yNI.apk).
- [Successful Expo build](https://expo.dev/accounts/potato0s-team/projects/formandfuel/builds/240833fe-ce3e-4432-929a-3571922c22d1).
- Package `com.formandfuel.preview`.
- Size 110,107,154 bytes, approximately 110 MB.
- Local copy `.artifacts/Form-Fuel-Preview-0.1.8.apk`.
- File SHA-256 `7789114a8c1d48bff4a4ff4093277e122bddea6c3f86247f8d2626a25ed12b9a`.
- Signing certificate SHA-1 `54:43:27:6E:C9:F8:93:A4:4B:9C:58:11:68:67:9E:08:87:7F:8D:3F` matches the earlier installed preview.

Install over the existing app to retain its device records. The app runs independently of the preview laptop and Expo Go.

Version 0.1.8 uses the user's supplied Form & Fuel artwork as the launcher icon, adaptive foreground, preview favicon and in-app brand mark. The original JPEG is preserved; Expo's image utility contains it on a square black PNG without changing the lettering or colours. Circle and rounded-square masks retain the complete mark. Existing account identity, storage and fitness features are unchanged. See `assets/branding/README.md` for the assets and reproduction command.

The five continuously animated anatomical guides from 0.1.7 remain available. In Muscle, search Standing dumbbell curl and open its guide. They use illustrative 2D anatomical models with exercise-specific red muscle highlights.

## Health Connect setup

1. Enable Google Health sharing with Health Connect on your phone.
2. Open Profile → Connected services → Connect Health Connect in Form & Fuel.
3. Allow the desired read permissions and choose Google Health as the source.
4. Use Sync now, then compare a completed day's sleep and calorie data in Progress.

The app imports sleep, total daily calories and available active-calorie data. Foreground sync refreshes the last seven days. Manual recovery entries take priority. Imported summaries save with the current app workspace and its account snapshot when signed in.

## Verification

The cloud build succeeded after setting the Android minimum SDK to 26 for Health Connect. Download and APK archive checks passed, including ARM64 libraries, the native health module, the privacy activity and the three read permissions. The signing certificate matches earlier releases. Test fixture code is absent from the packaged JavaScript.

For 0.1.8, lint and TypeScript checks passed, as did live-browser logo layout checks at 360/390/768/1440px. The source artwork was preserved, the output is opaque RGB 1024x1024 PNG, and significant artwork pixels fit inside the adaptive-icon safe circle. The signed APK includes the updated brand module. Its compiled adaptive foreground and round launcher bitmap were extracted using the Android resource table and visually confirmed to contain the supplied logo. Native launcher appearance remains a physical-phone check.

The unchanged fitness logic retains 0.1.7's 81-test and responsive-flow verification, including continuous anatomical movement, pause/resume, reduced motion, fixed bone lengths and bridge alignment. Health Connect's permissions and provider behaviour retain the earlier verification limits. The user confirmed installation and a Google Health daily-calorie import on 0.1.5.
