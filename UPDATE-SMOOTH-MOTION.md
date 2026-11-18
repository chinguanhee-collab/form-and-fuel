# Smoother web motion — 16 November 2026

The web app keeps its dark theme, Inter font, saved records and focused workout sequence. No animation package or paid media service was added.

## Changes

- Web page transitions use browser-owned opacity/transform motion over 160ms and 4px instead of the navigator's JS-driven large slide. Screens stay mounted, preserving filters, selected views and scroll position. The unused web navigator tween is disabled too.
- Shared button hover/press targets use CSS (1.02/0.98), resolve correctly after release/leave, and respect live reduced-motion changes. Navigation uses similarly restrained feedback; larger clickable rows change opacity/background without scaling.
- Dialog entrances use 180ms and exits 100ms. Editor exits begin only after existing validation/draft guards approve leaving. A single pending callback prevents duplicate close/navigation actions; stale exit animations cancel on unmount.
- Shared timings/easing come from motion tokens. Progress fills use left-anchored scale transforms, preserving track geometry. Charts wait for measured width and use restrained fades on data changes.
- Workout elapsed/readiness clocks are isolated from editable sets and stop polling when hidden, paused or complete. Visibility return recalculates from existing absolute deadlines. Session/history calculations are memoized. Stage transitions preserve the active input component during pause and reserve a 360px minimum stage area.
- Rest completion uses an opacity overlay: three gentle pulses, then steady red. Reduced motion is static. The cue defers animation start to avoid consuming it during initial effect cleanup/replay.
- Anatomical guides update their small SVG transform/path layer through refs at a retained-accumulator 60Hz target. Controls no longer rerender per frame. The four-second phase, pause/speed position and existing joint/foot geometry are preserved. Native pose rendering retains its 30Hz path.
- A 26KB first-frame poster extracted from the existing push-up MP4 covers loading until the first video frame is ready. It is included in the offline asset cache. The source video remains 30fps; no new frames or paid media were generated.

## Measurements

Headless desktop Chrome, isolated local sample workflows:

- Curl baseline: 26.33 pose updates/sec, 38.39ms mean update gap and 66 React commits over 2.5 seconds. Updated curl: 59.90 updates/sec, 16.66ms mean gap and zero React commits during the same sampling period.
- All six anatomical guides measured approximately 59.90–60.40 updates/sec and zero React commits during their samples. Slight values above 60 reflect finite sampling boundaries.
- A synthetic 4× CPU-throttled 15-tab-switch scenario measured maximum frame gap 237ms before versus 189ms after; gaps over 32ms were 19 versus 16. Stress stalls remain. These local traces are illustrative, not a physical-phone benchmark or a guaranteed frame rate.

Evidence: `.artifacts/exercise-cadence-before.json`, `exercise-cadence-after.json`, and navigation baseline/after metrics and Chrome traces.

## Verification

149 unit tests passed, including shared rig geometry, playback timing and clock lifecycle/visibility cases. Typecheck and lint passed. Browser checks covered:

- Shared hover/press/release, interruptions, live reduced motion, progress geometry, chart ranges and guarded dialogs at 390/768/1440px.
- Mounted-screen/filter/scroll preservation and rapid navigation.
- All six anatomical guides at normal/reduced motion: two complete cycles, pause/resume, speed and position controls. MP4 playback/looping/background pause/fallback passed three widths; delayed-load poster test preserved geometry.
- Focused workout values, paused drafts, repeated taps, rest expiry, explicit continuation, exactly three overlay peaks, reduced motion, reload and finish across three widths.
- Existing manual/suggested routines, meal edits, target calculator, recovery, profile and calendar flows across four responsive widths; completed-workout corrections, backups and damaged-storage recovery.
- PWA update/recovery and offline routes. Android JS/assets exported successfully; no APK build or physical-device installation was performed. Real signed-in health/account data was not used for QA.

The public release and cache identifier are recorded in `.artifacts/pwa-smooth-motion-deployment.json` and `dist/pwa-build.json`.

Published mobile-app hosting version `bb8cdbc6749889d0`, cache `form-fuel-shell-77afbbbf156697ee` (39 cached assets). Public build/recovery, shared control/dialog/progress motion and focused workout browser checks passed at 390/768/1440px after deployment, using isolated labelled sample records. The offline cache test also verified the poster bytes are available without network.
