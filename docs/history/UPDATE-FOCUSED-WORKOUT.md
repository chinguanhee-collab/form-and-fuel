# Focused workouts — 16 November 2026

Active workouts now show one exercise/set at a time. Weight and reps (or seconds/metres) remain editable and valid values save immediately. Complete set records values and enters rest atomically. Rest defaults to 90 seconds with 60/90/120-second presets; the selection stays with the workout. Rest expiration never starts a set. Skip rest makes Start next available, and Start next explicitly opens the next set. The final set goes straight to Finish workout.

Pause freezes workout elapsed time and remaining rest. Resume restores the stage/deadline. Ordinary background time still counts, with immediate recalculation on foreground. Valid saved values and runner position survive reload; invalid text remains an in-memory draft protected by the existing leave guard. Pausing preserves that draft without claiming it was saved.

Rest completion produces three slow 1.6-second red pulses on the workout timer surface, followed by steady muted red. Reduced motion uses steady red. Hidden/paused views stop animation. The countdown uses 56px numerals as a deliberate functional exception to the design skill's general figure-size cap; other typography and the existing dark/Inter theme stay consistent. Primary actions fill their row; duration presets fit a phone row. New stage headings receive web keyboard focus, and native headings use polite accessibility announcements without announcing every timer tick.

Technique and previous values are secondary controls. Workout options contains set management, exercise search, rest preferences, confirmed early finish, save/close and confirmed discard. Completed-workout review/corrections retain their existing full-list editor. Previous values fill the correct original set positions while preserving completed sets.

## Persistence and compatibility

`Session.runner` is optional and includes current set ID, exercise order, exercise/rest/complete phase, rest duration, pause start/accumulated time and frozen rest remainder. Existing `restUntil` remains the live deadline. Pure reducer transitions reject duplicate set completion, premature/repeated Start next and repeated pause/resume. Exercise order stays stable even when sets were appended after other exercises and earlier sets are removed. Validation and backups retain runner fields. Legacy unfinished sessions derive the first incomplete set and preserve any prior rest deadline. No new external API, cloud path or paid service is used.

## Verification

- 141 unit tests passed; typecheck and lint passed.
- Focused workout browser flows passed at 390/768/1440: single set, invalid/zero input, paused draft, double taps, frozen rest, reload, rest restart/expiry, explicit continuation, skipping, duration tracking and final finish. Visual colour samples confirmed exactly three pulses and static reduced-motion output. Keyboard focus at rest completion was verified.
- Previous-value browser test confirmed completed set 1 stays unchanged and subsequent sets receive matching prior values.
- Full existing browser regression passed four responsive widths. Editor QA passed set management, timed holds, completed corrections, backup refusal/restore, safety snapshots and corrupt-storage recovery. The prior eleven-improvement regression passed three widths.
- PWA update/recovery and offline routes passed. The taste inspector reviewed the Training shell; active exercise, rest and ready dialogs were separately reviewed using actual browser screenshots at phone/tablet/desktop sizes.
- The shell inspector reported existing warnings about the 36px Training title, differing card heights, a mixed-weight heading and neutral empty-chart marks. These are outside the focused-workout dialog; this change does not claim the whole app passes every design heuristic.
- Android JS/assets exported successfully to `.qa/workout-android`; no new APK was built or installed on a physical phone. Private signed-in account/watch flows were not changed or tested against real user data.

Web build cache: `form-fuel-shell-ae5da74f6869299a`. Mobile-app-only deployment result: `.artifacts/pwa-focused-workout-deployment.json`.
