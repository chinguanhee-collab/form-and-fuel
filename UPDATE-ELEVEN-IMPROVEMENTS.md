# Eleven review improvements — 16 November 2026

## Functional changes
1. Shared watch status now distinguishes updating, complete update, incomplete charts/categories, reconnect and failure across automatic sync, Today and Services. Successful completion is recorded only after chart caching finishes. Older success text is hidden after a newer error. On reload, an import timestamp is labelled as an import rather than a fully completed chart sync.
2. Previous-set reuse matches each exercise's original set positions and skips completed current sets. Missing/incomplete previous slots stay empty. Live browser fixture verified current set 1 at 99 kg stays unchanged while sets 2/3 reuse 15/20 kg.
3. Routines with alternatives offer Start usual workout and Change exercises. Only swappable rows appear in the chooser. Last choices persist in an optional validated routine field; removed options fall back to the primary exercise. Saved primary movements and completed sessions remain unchanged.
4. Quick meals offer portion presets, duplicate-tap protection and Undo for the most recent addition batch. Undo only removes new IDs; saved dishes and original meals stay intact. Visible Add/Repeat labels are short with contextual accessible names.
5. Progress has previous/next period controls and a visible date span above the charts. Future navigation is disabled/capped at today.

## Visual changes
6. Chart panels use 16px padding and 153px plots, reducing blank space while keeping daily labels.
7. Summaries/averages are prominent; titles and coverage use smaller muted text.
8. Heart rate, sleep, nutrition and body-weight colours share a palette; calorie progress tracks now use nutrition amber.
9. Daily chart columns respond to tap/keyboard focus and show the chosen date/value with a highlighted point and guide. Missing entries remain explicit.
10. Routine cards show exercise count, approximate duration, muscles and the usual selected exercises with a clear start action.
11. Chart period changes fade in over 220ms. Existing smooth button feedback is retained. Reduced motion skips the chart transition.

## Verification
133 unit tests passed; typecheck/lint passed. Full existing browser regression passed four responsive widths. New browser flows passed at 390/768/1440 with isolated labelled sample data: chart selection/period navigation, half portions, duplicate taps, Undo, alternative choice/persistence and direct usual start. Additional UI fixture confirms previous-set indexing. Live signed-in Google Health API failures were not induced against a private account; shared status transitions were tested with fixtures/unit tests. No APK build or paid service purchase.
