# Daily resting heart rate and routine alternatives — 16 November 2026

- Progress includes a daily resting-heart-rate line series under the existing 7/30-day selector. Direct Google Health values take priority over Health Connect for each day; missing dates remain gaps. The displayed average is calculated over available daily resting values, not workout or all-day HR samples.
- Routines may save optional per-exercise alternatives. Routine editing supports adding/searching/removing options. Starting a routine with alternatives opens a choice sheet and logs the selected movement in that session while retaining the routine's original primary movement and options. Duplicate selections, including aliases, cannot start.
- Optional data field validates and survives backups; pre-existing routines remain compatible. Completed sessions are not rewritten by routine edits.
- 129 tests passed; typecheck/lint passed. Labelled sample-browser flows at 390/768/1440 covered RHR source/gaps/window selection and saved pulldown-to-pull-up alternative selection followed by actual session-set creation. No native APK built.
