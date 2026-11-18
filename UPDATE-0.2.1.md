# 0.2.1 — Watch summaries

- Shorter Health Connect setup text; existing dark/coral design retained.
- Today: recorded resting heart rate plus imported workout title, time and duration.
- Badminton and other workouts: average and peak of available same-source HR samples within the session.
- Explicit unavailable states; no resting-HR estimates from normal heart-rate samples.
- Watch sessions remain separate from logged strength sets. No calorie double-counting.
- Six read-only Health Connect permissions. No route, write or background access requested.
- Existing fitness records, Google identity and website remain unchanged.

## Setup
Install the new APK over the current app. Open Connect your watch, allow resting heart rate, heart rate and exercise access, choose Google Health, then sync. The source app must also share these records with Health Connect. Missing source records remain unavailable.

## Verification
88 unit tests, TypeScript and lint passed before packaging. Health summary was checked with labelled sample data at 360/390/768/1440px, including correct values and no overflow. Main browser app flows passed. Source-filtering, duplicate imports, partial permissions, sample time boundaries and save/reload are covered. Physical watch imports and native permission prompts still require handset verification.

APK build finished. [Download 0.2.1](https://expo.dev/artifacts/eas/b4iPiI1QiHXxoK11gzKqzanK3h6jK3zmXSia1U_9HQU.apk). Archive CRC, existing signing certificate, six health permissions, new summary labels, Google sign-in library and bundled exercise video verified. Install over the current app; no uninstall needed.
