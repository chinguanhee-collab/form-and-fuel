# Android preview 0.2.4

Adds a direct Google Health connection for sleep, total and active calories, workouts, and resting heart rate in Profile > Connected services. Imports seven days ending on the selected date after explicit Google consent. Health Connect remains an optional alternative. Chrome now has a Google consent flow in source.

- Read-only health-metrics, sleep and activity scopes; no OAuth client secret in the APK.
- Verifies the Google account before reading and the Form & Fuel account before saving.
- Direct summaries have separate storage and source labels; no calorie double counting.
- Google Cloud API enablement and scope configuration were confirmed in the user's screenshots. Live OAuth/API access is still untested.
- 100 tests, lint and typecheck passed. Android and web exports passed before release versioning. Connection panel checked at 390, 768 and 1440 pixels.
- Package com.formandfuel.preview, versionCode 15. Uses existing EAS signing credentials.
- Build attempt blocked by Expo Free-plan Android build quota on 15 November 2026. Expo reports reset on 1 December 2026. No build ID or APK was created. Local Java/Android SDK tools are not installed. Artifact verification remains pending.

After installation: sign in with the Google Health account, open Profile > Connected services > Connect / sync Google Health, grant the read permission, and compare the selected day's resting heart rate. If Google blocks authorization, capture the exact message for diagnosis; API enablement alone does not guarantee restricted-scope approval.
