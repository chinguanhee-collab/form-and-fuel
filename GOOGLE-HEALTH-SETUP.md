# Direct Google Health connection

Implemented in source for Android and Chrome: user-triggered, read-only imports of sleep, total daily calories, active calories, workouts and resting heart rate. This has not yet been verified against a live Google Health account or installed in an updated APK.

## Required configuration

Google Cloud project: `form-and-fuel`. Google Health API enablement and the health-metrics scope were confirmed in user screenshots.

In Google Auth Platform > Data Access, keep these three read-only scopes:

- https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly
- https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly
- https://www.googleapis.com/auth/googlehealth.sleep.readonly

The last two must be added for the expanded import. Do not add unrelated restricted scopes. Google may require verification for access; no working live consent flow is claimed yet.

Chrome needs an HTTPS deployment whose domain is authorized in Firebase Authentication. The Google OAuth/Firebase configuration must permit that origin and the existing Firebase handler. Preview-only exports intentionally disable account access. The Chrome app is now published at https://form-and-fuel-mobile.web.app; this domain and its firebaseapp.com alias are authorized in Firebase. The pre-existing website remains separate.

## Import behavior

Sign in with the same Google account used in Google Health. Open Connected services and tap Connect / sync Google Health. Consent opens on the device or in Chrome. Reconnect when another sync is wanted; no unattended background sync is claimed.

- Imports seven days ending on the selected date.
- Resting heart rate uses the explicit daily summary. Corrected its resource path to `daily-resting-heart-rate` per Google's API schema.
- Sleep uses reconciled records and minutes actually asleep, assigned to the source's wake-up civil date. Missing summaries are not replaced with time in bed. Overlapping sleep records cause the import to fail rather than inflate totals.
- Calories use Google's reconciled daily rollups; active calories are separate from total calories.
- Workouts use reconciled sessions, active duration when present, recorded calories and average HR when available. No peak HR or sample count is fabricated from the average.
- Workout burn sums complete, nonoverlapping workout calorie summaries only. It never adds active calories to workout calories. Manual entries retain priority.
- Direct imported values take precedence over Health Connect where present. Existing Health Connect remains an optional alternative.
- Denied categories preserve previous imports and display a permission message. Allowed categories continue to sync. Other errors prevent a partial commit.
- OAuth tokens remain in memory. The OAuth account must match the signed-in Google identity before health reads; account identity is checked again before committing.
- Summaries save under `googleHealth` in the existing per-user mobile workspace. Website records remain separate. Backup validation accepts old records and validates added workout fields.
- Remove imports deletes direct summaries. Manage Google account access opens Google's access controls.

## Verification

100 automated tests passed, including civil dates, sleep awakenings, duplicate and overlapping records, missing data, partial consent, account mismatch, malformed responses, pagination, storage validation, manual priority and calorie separation. Lint and TypeScript checks passed. Web and Android bundle exports succeeded. Seeded direct-import dashboards passed browser checks at 390, 768 and 1440 pixels; these are synthetic verification records, not live Google imports. Live Google consent and returned values still require a configured hosted origin or updated APK and a handset test.

APK 0.2.4 cloud build is blocked by the Expo monthly quota until its reported reset on 1 December 2026. The new source can be exported to web without that Android build quota.

Primary documentation: https://developers.google.com/health/reference/rest/v4/users.dataTypes.dataPoints/reconcile ; https://developers.google.com/health/reference/rest/v4/users.dataTypes.dataPoints/dailyRollUp ; https://developers.google.com/health/setup ; https://firebase.google.com/docs/auth/web/google-signin
## 15 November 2026: sync failure correction

Published Chrome app release cb0bb471df7abdb6 corrects the resting HR filter to daily_resting_heart_rate.date (snake_case), and accepts unnamed computed daily summaries. Adds separate safe messages for invalid requests, malformed responses and Google service errors, with operation names where available. No raw Google error text, tokens or health values are included in diagnostics. 101 tests, lint, typecheck and PWA export passed. The new build and service worker hashes were verified on the live domain. Cross-origin requests from the hosted origin can read Google 401 responses with an intentionally invalid token, ruling out a blanket CORS restriction in that test. Actual authenticated imports still require user retry; the screenshot alone does not establish which failing step was hit.

## Watch detail views — 15 November 2026
- Tappable resting-heart-rate and workout rows open the shared mobile detail sheet.
- On-demand Google Health reconciled heart-rate observations use physical-time windows, account verification, pagination, bounded requests and in-memory results only.
- Daily resting summary is separate from intraday observations. No synthetic heart rates, inferred zones or interpolated gaps.
- Chart plus paginated timestamp table; missing observations and permission/network failures are explicit.
- 106 unit tests passed, lint/typecheck passed; local browser detail, chart and pagination checks at 390/768/1440 pixels using labelled sample fixtures. Real-account timeline consent/fetch requires user verification. No new APK built.
- API contract: https://developers.google.com/health/filters and discovery HeartRate/ObservationSampleTime schemas.

## Concise copy and heart-rate line chart — 15 November 2026
- Replaced observation dots with a blue line and red segments above an adjustable visual threshold. Default marker is 75% of the observed min/max range, not a clinical or exercise-zone threshold.
- Segments split at threshold crossings; no lines across gaps longer than two minutes. Isolated readings remain visible.
- Readings table collapsed by default. Shortened repeated helper text across workout details, Today, Training, Nutrition, Progress and services; retained safety/account/data-loss messages.
- 109 tests passed; typecheck/lint passed. Browser checks at 390/768/1440 covered threshold entry, red path, disclosure, pagination and overflow using labelled sample data. No new APK.

## Heart-rate range bars — 15 November 2026
- Added Low/Medium/High timeline strip and per-range duration bars. Blue/amber/red match the line chart; gaps over two minutes remain grey.
- Defaults split the observed BPM range into thirds; both boundaries are editable. These are chart ranges, not personalised training or medical zones.
- Durations estimate threshold crossings between adjacent samples; duplicate times add no duration, missing periods are excluded from band totals. Time coverage is first through last returned observation.
- 112 tests pass, typecheck/lint pass, labelled-fixture browser review at 390/768/1440 confirms ranges, editing, responsive layout. No API/auth/data-storage change and no APK build.

## Simplified heart-rate trend — 15 November 2026
- Removed time-by-time readings table, disclosure and pagination entirely.
- Chart uses labelled non-overlapping one-minute averages with larger minute-only ticks and midpoint label. Missing minutes split the trend; raw observations and intensity-duration calculations remain unchanged.
- 114 tests pass, lint/typecheck pass; dense 3,571-observation sample verified at 390/768/1440, including absence of the table and range editing. Public Chrome update only, no APK.

## Reference-inspired heart-rate bars — 15 November 2026
- Replaced line chart with at most 36 rounded min/max bars; average BPM in the header and colour by each interval's mean. Empty intervals have no bar.
- Removed time-by-time readings remains enforced. Existing intensity range controls and raw-data duration summaries retained.
- 115 tests, lint and typecheck passed; dense sample reviewed at 390/768/1440. No APK build.

## Automatic workout chart — 16 November 2026
- Workout and resting-HR taps start Google authorization immediately in the click handler, then the detail sheet automatically fetches its time window. This preserves browser user activation for popup consent.
- Shows loading state, refresh on success, retry on error; request timeout, account checks and close/unmount cancellation retained. Authorization rejection is handled even when a sheet closes early.
- 115 tests, lint and typecheck passed. Signed-out/sample detail UI checked at 390/768/1440. Real-account consent and automatic fetch need user verification. No APK build.

## Saved workout charts — 16 November 2026
- Removed authorization, network fetch and Load/Retry/Refresh controls from workout details entirely.
- Google Health sync now downloads seven days of heart-rate observations and caches workout windows plus daily charts locally, scoped by Firebase account. Cached charts open immediately from memory or device storage, including with Google endpoints unavailable. Tokens are not saved.
- Compact timestamp-offset encoding preserves original samples; old cache entries retained up to 30 days since sync, imports removal clears cache. Partial chart failures preserve existing charts and report a short sync status.
- Existing installations need one Google Health sync to populate these new device caches. Data is device-local and not included in cloud backups; another device requires its own sync.
- 117 tests pass; lint/typecheck pass. Isolated labelled sample-account browser fixtures at 390/768/1440 verify chart rendering across reloads with zero Google requests/popups. Real-user chart download during sync still needs live account verification. No APK build.

## Web automatic watch sync — 16 November 2026
- Added a web-only account-workspace auto-sync component. Checks on workspace readiness, foreground/focus, restored connectivity and a minute timer; automatic attempts throttled to 15 minutes. It always fetches the current local date's seven-day range.
- Existing consent can be reused while its short-lived Google access is valid. Credentials are account/Google-ID scoped, retained in memory and tab-scoped sessionStorage for at most 50 minutes, excluded from fitness state/backups/cloud, removed on sign-out/account switching/import removal. This updates the earlier request-only credential behaviour.
- Automatic code never invokes interactive authorization. Expired/missing access displays Reconnect watch; persistent unattended renewal after browser access expiry needs a server-side OAuth refresh flow, not implemented here. Full service connect explicitly renews consent; the compact button reuses valid access.
- Shared account sync lock prevents manual/automatic overlap and shows Syncing in visible controls. Offline/sample/conflict/loading/guest workspaces do not start an automatic fetch; aborted/account-switched requests cannot commit to the current workspace.
- Native auto-sync component is a no-op; no new APK. Unit checks cover account and expiry validation, duplicate requests and throttling; 122 tests passed, lint/typecheck passed. Live signed-in automatic Google data access still needs user verification.
- Token model documentation: https://developers.google.com/identity/oauth2/web/guides/use-token-model
