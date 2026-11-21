Live web app (PWA): [form-and-fuel-mobile.web.app](https://form-and-fuel-mobile.web.app) · Current version: `0.2.4` · Historical release notes live in `docs/history/`.

# Form & Fuel — Mobile & Web App

An Expo / React Native + PWA implementation for Android and Chrome/Safari. Includes Google sign-in with Firebase, account-scoped cloud sync (`firestore.rules` tracked in repo), illustrated muscle guides, activity-aware watch analytics (Google Health & Android Health Connect), and automated GitHub Actions CI. App and website records remain separate.

## What works now

- Reference-led dark interface with larger titles, soft cards, clear selection states and accessible muscle buttons.
- Training summaries from real completed sessions, profile weight, recorded load x reps and a 12-week training-day grid.

- Five Expo Router destinations: Today, Training, Muscle, Nutrition and Progress. Browser routes can be reloaded directly.
- Create/edit routines, choose training days, select and order exercises.
- Log weights/repetitions, complete sets, add sets, run a rest timer, resume an unfinished workout after reloading, finish or discard it, and review completed sessions.
- Log/edit/delete meals, save/remove personal dishes, and reuse them when logging.
- Set manual nutrition/sleep targets effective on a selected day; older days retain their target history.
- Log sleep as hours + minutes. Workout burn and total daily burn remain separate values.
- Calendar with saved records and routine markers; shared selected day across tabs.
- Original selectable front/back muscle map, muscle subdivisions, exercise search and favourites.
- 79 written exercise guides. Five have original articulated anatomical illustrations: standing dumbbell curl, bodyweight squat, push-up, floor glute bridge, and dumbbell floor press. Red muscle regions match the named exercise targets beneath the figure.
- The anatomical guides repeat the complete movement in four-second cycles. Pause and resume retain the displayed position. With reduced motion enabled, press Play to opt into continuous playback.
- Push-up now defaults to the approved illustrated video: a bundled 2.8-second loop with play/pause, 0.5×/1× speed and a switch to the highlighted muscle view. It is reused in exercise details and saved-workout technique panels without additional generation credits.
- Editable local profile including date of birth, calculated age, height, weight and goal.
- Daily nutrition estimates from body stats, activity and goals. Review the calories and macros before saving to an effective date.
- Suggested weekly routines based on equipment, experience, available days, session length and training focus. Save the suggested sessions to My workouts.
- Android Health Connect imports sleep, total daily calories and available active-calorie records from a chosen source. Foreground sync refreshes the last seven days. Imported summaries retain source information and manual recovery entries take priority.
- Persistent device storage; opt-in labelled sample records; JSON backup export.

## Run on this computer

Node 24 was used for development. From this directory:

```powershell
npm ci
npm run web
```

Open **http://localhost:4185**. That link works on the computer running the server. It is **not** a public link and will not work on an unrelated phone/network.

For the production-style browser preview, without development overlays:

```powershell
npm run export:web
npm run preview
```

Stop the development server first if it already occupies port 4185. In Profile, choose **Try sample data** to populate a clearly labelled example workspace. Loading sample data replaces records in this preview only. Export a backup first if needed.

## Android installation

The signed [0.2.0 APK](https://expo.dev/artifacts/eas/DcrmBuGFQKP-qkP4GHBNHAFGh-p8I7il9xORY3fH_gU.apk) is about 112 MB. Install it over the existing app. It adds the reference-led dark UI refresh, filled muscle selector and real training summaries. The push-up animation, anatomical views, Google sign-in, saved records and Health Connect remain. Build, archive, updated UI labels, bundled video and signing-certificate checks passed. Physical appearance needs a phone check. See BUILD-INFO.md and UPDATE-0.2.0.md.

The Android JavaScript bundle can be validated without an emulator:

```powershell
npm run export:android -- --output-dir .artifacts/android
```

This produces a bundle, **not an APK**. The computer currently has no detected Android SDK, emulator or connected ADB device. Native UI, hardware Back, native file sharing, keyboard behaviour and actual device persistence have not yet been verified.

To create another signed preview APK from the linked Expo project, use:

```powershell
npx eas-cli@latest build --platform android --profile preview
```

The project is linked to `@potato0s-team/formandfuel` and the first signed internal APK build completed successfully. Future builds use this same preview profile and consume the account's build allowance. The app uses SDK 58; use the standalone APK for device testing rather than assuming the installed Expo Go version supports this SDK. No Google Play purchase or publication has been performed.

## Verification

```powershell
npm run typecheck
npm run lint
npm test
npm run test:browser
```

Browser tests require a running preview at port 4185 and Chrome at the Windows path in the test script. They cover routine creation, set logging, reload/resume, completion, meal editing, effective-date targets, separate calorie measures, sleep minutes, favourites and profile editing. Screenshots cover 360, 390, 768 and 1440px across all five tabs. Browser checks are not native-device certification.

## Connect Health Connect on Android

1. In the watch's companion app, enable sharing sleep and daily calories with Health Connect.
2. Open Form & Fuel, then Profile → Connected services → Connect Health Connect.
3. Allow the data types you want to import and choose the source app.
4. Check Today and Progress. Use Sync now to refresh or Stop sync to pause this device.

The browser preview explains how to connect in the APK. It does not access Health Connect. Sync requires the app to be open. Older dates can be refreshed individually within the last 28 days. Imported data can be removed from Connected services. Sleep sessions use the wake-up date in the phone's current time zone. Staged sleep excludes awake intervals, and session-only sleep is marked as estimated. Active calories and total daily calories have separate fields.

The Health Connect reader is covered with permission, paging, source, overnight-sleep, duplicate-record, deletion and manual-override tests. A local fixture adapter verifies the connection UI and cancellation during import. Actual watch-provider data and the Android system permission dialog require a physical-device check.

## Data and boundaries

Storage key: `form-fuel-mobile-preview-v1`. Sample mode is explicitly labelled. No credentials or service-account keys are included. Device storage is AsyncStorage, not an encrypted vault; uninstalling the app, clearing browser storage, or using another browser/device does not preserve these records. A backup is a readable JSON file. Reviewed backup restoration and safety copies are implemented. Website migration remains future work.

Google sign-in and revision-checked app cloud snapshots are configured. Imported health summaries join the current app workspace and cloud snapshot. The sync preference is stored per account on this device. AI meal analysis, push reminders and the chatbot are planned. No backend billing or paid media has been enabled.

Before real external testing: qualified review of exercise instructions and demonstrations, native accessibility/keyboard tests, staging authentication and database rules, tested import/export recovery, privacy disclosures and permission handling, and structured account migration are release gates.

The production-dependency audit found five moderate advisory entries through Expo's CLI/fingerprint dependencies (`glob` / `minimatch`); no high/critical entries were reported. Including development/lint tooling, twelve moderate entries were reported. The suggested automatic fix downgrades Expo several major versions and was not applied. These tooling dependencies need review/update before a distributed beta.

See `IMPLEMENTATION-STATUS.md` for the next milestones and `DESIGN-NOTES.md` for the visual decisions.

