# First checkpoint verification

- TypeScript: passes.
- Expo ESLint: passes without errors or warnings. Navigation uses Expo Router with addressable routes and shared preview state.
- Domain tests: eight pass, covering local date/week/leap-day keys, effective target dates, meal upsert/move/delete totals, sleep in minutes and separate energy fields, session persistence, invalid storage rejection, age/birthday boundaries, and catalogue links.
- Exported browser flow: routine creation, set entry, reload/resume, workout completion, meal save/edit and saved dish, manual target changes, sleep + energy fields, calendar, exercise play/pause/favourites, profile. Meal editing is also exercised with the browser offline.
- Responsive screenshots: all five tabs at 360, 390, 768 and 1440px; profile sheets inspected after their fade completes. The narrow-phone form fields and calendar spacing were corrected after review.
- Web production export: passes. Three font weights are bundled locally.
- Android Hermes/Metro bundle export: passes. This verifies bundling, not compilation of an APK or physical-device behaviour.
- Signed Android cloud build: FINISHED successfully, build `d0d921ff-3f76-41bf-924d-edef2888765e`, version 0.1.0 / code 1. Download verified with HTTP 200, expected APK contents and ARM64 libraries. See `BUILD-INFO.md` for the download link and checksum.
- Taste lint/inspector: no FAILs. Remaining warnings concern ISO date padding, workout order numbers, dash markers for missing data, React Native's font-family/number rendering, the equal-width bottom-navigation edge labels, and asymmetric functional columns. Those are intentional: missing data must remain distinct from zero, dates need padding, and separate functional columns do not need artificially stretched panels.

Limits: no emulator/Android SDK/ADB device detected; the cloud-built APK has not been installed or launched on a physical device here. No in-app Google login, cloud progress sync, Health Connect, AI backend, notifications or production migration has been tested or activated. Expo developer/build sign-in is connected separately from app-user authentication. The two original exercise animations are simplified prototypes, and the written exercise material requires qualified review before a real external beta.

Existing website files, deployment, GitHub and production data were not changed. All generated previews and sample records belong to the separate `form-fuel-mobile` project.

Production-dependency audit: five moderate advisory entries in Expo tooling's glob/minimatch dependency chain; no high/critical advisory entries reported. Including development/lint tooling, npm reported twelve moderate entries. Kept the SDK-compatible dependency set instead of applying npm's suggested multi-major Expo downgrade. Reassess before distributing a beta.

## Version 0.1.1 validation

- TypeScript: PASS.
- Expo ESLint: PASS.
- Automated data/editor/save/cloud/workspace tests: 70/70 PASS.
- Final production web export: PASS.
- Final Android Hermes bundle export: PASS (7.2 MB JavaScript bundle). This is not a signed APK build or a device runtime test.
- Chrome regression: PASS across 360, 390, 768 and 1440 px, all five destinations; screenshots captured after transitions settle.
- Flows verified: routine creation, set logging, reload/resume/finish, meal save/edit, targets, hours/minutes sleep, calendar totals, muscle keyboard selection, exercise motion and profile editing.
- Settled phone profile/muscle and tablet calendar screenshots reviewed visually; no page overflow or console errors reported by the regression suite.
- Android Google activation blocked by disabled local browser control. Registration is approved but not executed; google-services.json has not been added. Native Google sign-in and live Firebase read/write are unverified.
- No new signed version 0.1.1 APK has been distributed. Existing public website and website cloud records were not modified.

Version 0.1.1 signed APK: build finished, HTTP 200 download, APK archive and ARM64 contents passed, original signing certificate matched. Native Google login requires device verification.
