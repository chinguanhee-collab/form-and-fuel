# Implementation checkpoints

## Complete: first local app foundation

Native React Native screens and flex layouts, shared pure data model, local repository with serialized writes and visible load/save failures, editable routine/session/meal/recovery/profile flows, calendar, muscle map, 50 text guides, two prototype motion sketches. Existing public website, GitHub checkout and Firebase records are unchanged.

The browser implementation and Android bundle are testable. The first signed APK is also built and available; physical-device testing is pending. This is not yet a cloud-connected beta, approved exercise library or watch integration.

## Next: Android install and staging identity

Expo account connection is complete: owner `potato0s-team`, project `formandfuel`, ID `e055de94-d1ab-4013-8657-23d96f58203b`. The existing local app is linked through `app.json`. Android preview build `d0d921ff-3f76-41bf-924d-edef2888765e` completed successfully with remote signing, version 0.1.0 / code 1. Source uploads use `.easignore` to exclude local exports, reports, dependencies, tests and environment files. This Expo build connection is separate from the future Firebase sign-in for app users. The free-plan meter reports one of fifteen Android builds used, with zero estimated charges.

1. Expo project and APK signing are complete; the first APK built successfully. Download/ARM64/archive verification passed. Install it on the Samsung S25 Ultra; see `BUILD-INFO.md`.
2. Verify native keyboard, Android Back, sheet scrolling, export, restart persistence, rest-timer behaviour and screen-reader labels.
3. Establish a separate Firebase staging environment and native Google sign-in. Use test accounts and fixture records until account isolation, security rules and error handling pass.
4. Add structured per-record cloud collections with ownership, revisions, deletion markers and offline retry. Preserve the existing production UID when production integration is later approved.
5. Implement backup restore and migration verification against copies of the current JSON snapshot format. Update both production clients together before permitting mobile writes. Keep the original snapshot and prevent old writers overwriting new records.

## Then: exercise media and Health Connect

Review the 50 text guides with a qualified person. Acquire individually verified open-license media, track author/source/licence for every asset, and replace prototype motion sketches where suitable footage is available. Match the exact exercise variation; do not substitute a similar-looking movement silently.

Add read-only Health Connect permissions and ingestion of sleep, steps, exercise sessions, active calories and total calories. Preserve provenance, source record IDs, timezone and timestamps; deduplicate and handle changed/deleted provider records. Display permission and sync state. Test Pixel Watch and Garmin paths physically. Direct provider APIs and an iPhone HealthKit implementation follow only after this works.

## Later: limited photo AI, then chatbot

Authenticated server endpoint, paid Gemini image understanding, nutrition database matching, explicit portion correction, three analyses per tester per day and a project-wide request quota. Validate costs and quality on representative local mixed dishes before enabling testers. Never let model output become a saved meal without review.

The chatbot comes last: approved exercise content, source-linked answers, optional user-record context, usage controls, and confirmation before any routine/target edits. Do not send watch records to an AI provider by default.

## Budget and rollout

Android first; small adult tester group; no paid exercise dataset initially; US$10–30/month operating target once backend/AI is enabled. No public deployment, service purchase or production data migration is included in this first checkpoint.
