# Review implementation — 16 November 2026

The thirteen recommendations from the feature, visual and animation reviews are implemented in the shared mobile/web source. This release updates the Chrome app at https://form-and-fuel-mobile.web.app/. It does not produce a new APK or change the older website, authentication configuration, security rules or existing fitness records.

| Recommendation | Result |
| --- | --- |
| Prevent repeated meal saves during dialog exit | Synchronous submission lock, stable new-meal ID, disabled save and inert closing dialog. |
| Preserve typing when rest expires | Rest heading no longer takes focus on its automatic label change; web dialog scrolling no longer dismisses the focused input. |
| Offline exercise video | The service worker serves valid single byte ranges from bundled cached MP4s; playback and seeking work offline. |
| Consistent daily training status | Today and its summary use one shared selector for active, scheduled, complete, rest and empty states. |
| Correct the last completed set | Edit and Undo during rest and the finish summary. Editing preserves the timer; Undo returns to that set. Paused drafts and repeated actions are guarded. |
| Exercise-specific progress | Completed-set history by canonical exercise, best recorded load with reps, recent sessions and actual volume; seconds and metres remain separate. |
| Simplify Today | Contextual primary action, compact daily summary, calories/protein overview and expandable recovery details. One scheduled routine starts directly with its saved alternatives; multiple routines open Training. |
| Faster Nutrition | Quick meals and journal precede the full macro breakdown on phones. Desktop keeps the journal in the main column and detailed targets in the side column. |
| Organize Profile and weight/targets | Account summary plus Personal details, Goals, Connections, Backup & data and Preferences. Dated weigh-ins preserve newer body weight when backfilled. Calculator choices persist. Changed body details/goals offer target review; saved targets change only after explicit Save targets. |
| Larger muscle figure | Phone muscle list collapses behind a control, giving the full figure more room; Front/Back, SVG hit areas and matching exercises remain. |
| Selective Progress | One featured metric, metric controls, compact summaries and optional All trends. Date ranges, daily values and honest missing data remain. |
| Better chart keyboard navigation | One Tab stop per rendered daily chart. Arrow keys, Home and End select dates; longer charts open at the latest dates and keep keyboard selection visible. |
| Separate exercise autoplay preference | Profile → Preferences → Autoplay exercise demos. Applies to illustrated video and anatomy guides, persists with records and respects reduced motion; manual Play remains available. |

Additional fixes found during verification: web date entry commits on blur as well as Enter, avoiding accidental saves against the previous date; stable-width numerals and smaller app headings improve scanning.

## Validation

- TypeScript and Expo lint pass; 166 unit tests pass, including training state, history, workout correction, preference/backup validation and byte-range cases.
- Isolated browser flows at 390, 768 and 1440px cover Profile groups, duplicate meal activation, Nutrition ordering, chart keyboard navigation, weigh-ins, persisted playback preferences and overflow.
- Dedicated workout checks cover focus at rest expiry, edit deadline preservation, reload, Undo, repeated actions, paused drafts and final-summary corrections; the existing focused workout flow runs at all three widths.
- Target review checks cover saved alternatives in a one-click Today start, completed-state consistency, remembered calculator choices, reviewed saves and historical weigh-ins that preserve current weight.
- Offline tests verify cached video playback, seeking, partial responses and invalid-range refusal. Video controls, loop, reduced motion, workout reuse and unavailable-media fallback are checked separately.
- PWA checks cover installation, offline routes, waiting updates, editor protection and preservation of localStorage/IndexedDB records. Font checks inspect actual rendered Inter glyphs.
- Screenshots reviewed at phone, tablet and desktop widths. Taste inspector: no failures. Its remaining warnings are retained deliberately: the 32px mobile heading follows the existing brand hierarchy, and shorter desktop panels retain their natural height rather than adding empty space.
- Android JavaScript export passes. No new native APK was built. Physical-phone behavior and live Google account/watch authorization were not exercised by the isolated browser tests.

Evidence is in `.artifacts/review-*.txt`, `.artifacts/all-review-*.txt`, `.qa/all-review/` and `.taste-skill/all-review-inspection/`.

## Published verification

Firebase hosting version `12c1c193f267aa50`, shell cache `form-fuel-shell-dac4819b07e098ae` (39 assets). Public build metadata matches the tested local export. The public site passed the three-width feature flow, target-review/one-click-workout flow and offline-video checks using isolated browser records. The update recovery page responds successfully. Deployment evidence: `.artifacts/all-review-deployment.json`; public test results: `.artifacts/public-*-browser.txt`.
