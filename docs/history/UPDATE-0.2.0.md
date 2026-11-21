# Form & Fuel 0.2.0 — reference-led visual refresh

Android version code 11, package com.formandfuel.preview.

The supplied muscle-selection and workout-card references guide this update.
The existing dark palette, coral data accent, Inter family and user logo stay.

- Larger screen titles, 16px body type, soft 28px cards and clearer neutral controls.
- Filled anatomical regions with coral highlights and front/back selection.
- Quick 44px muscle buttons, including a reliable alternative for small neck regions.
- Existing muscle subdivisions, exercise search, favourites and demonstrations retained.
- Training summaries from real records: seven-day completed sessions, profile weight,
  a 12-week training-day grid and external load multiplied by completed repetitions.
- Routine cards show concise previews. Start/resume precedes the preview list.
- On phones the workout list appears before activity history; on desktop summary
  and activity sit side by side, with routines in two columns.
- Subtitles use the full width and bottom navigation has safe side padding.
- Web selection semantics use explicit pressed/selected state; native selection
  accessibility remains in place. Existing motion respects reduced-motion settings.

No account, fitness record, schema, storage key or cloud synchronization change.
No new generated media, Higgsfield credits or Sites tools were used. Reference
images are not embedded in the app. Public main website is not changed.

Verification: 84 unit tests, lint, TypeScript, core workout/nutrition/profile flows,
all five tabs at 360/390/768/1440px, muscle front/back/neck selection, 44px chip
targets, working profile/calendar actions and byte-for-byte preserved sample
records after visual interactions. Isolated browser checks make no account calls.
The push-up video and five anatomical animations retain their playback checks.
Taste inspection has zero failures and zero remaining warnings with one explicit
36px-title allowance to match the user's reference. Before/after and decisions
are in .taste-skill/reference-refresh.

Install the new signed APK over the existing app. Build/download/signing evidence
is under .artifacts; BUILD-INFO.md identifies the latest verified release.
Physical Android appearance remains a handset check after installation.
