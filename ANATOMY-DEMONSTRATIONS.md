# Anatomical exercise demonstrations

## Illustrated push-up update — 13 November 2026

The standard push-up now defaults to the previously generated illustrated video.
The same bundled MP4 is reused in exercise details and saved-workout technique
panels, through the shared MotionSketch entry point. The Muscle view button retains
the existing highlighted anatomical guide. Curl, squat, bridge and floor press
retain their existing animations. Knee, incline and close-grip push-ups are not
mapped to the standard push-up video because their setup differs.

The video is a silent 2.8-second loop at 854×480, 30 fps. It includes play/pause,
0.5×/1× speed, reduced-motion opt-in, background pausing and fallback to the anatomy
guide when playback fails. No further generation credits were used. Generated
motion remains a visual study requiring technique review before public instruction.

Verified: 82 unit tests, lint, TypeScript, web and Android bundle exports; video
controls, loop wrap, reduced-motion behaviour, background pause, muscle-view switch,
unavailable-video fallback and reuse inside a saved workout. Browser layouts at
390/768/1440 px pass with no runtime errors, overflow or account calls. All five
anatomical guides still repeat, pause and resume in both motion settings. Evidence
is in test-results/illustrated-verification.json and the illustrated-full screenshots.
The signed 0.1.9 APK is now built and verified to contain the exact approved video,
native player module and previous app's signing certificate. No physical Android
playback test was performed. Install the new APK to receive the native player.

The original anatomical-guide implementation and prior validation follow below.

The five movement guides use an original articulated SVG anatomical illustration inspired by the user's supplied front/back/side anatomy reference. The reference is not pasted over a moving skeleton. This is an illustrative 2D model, not a scanned or fully simulated 3D human.

The existing True-black flat Taste direction (seed 1332907466) is preserved. The screen answers “How does this movement work, and which muscles does it train?” The anatomical figure is its largest element. A light neutral drawing stage separates the muscle surfaces from the dark app; red carries the target-muscle information. Material shading is confined to the illustrated tissue and metal. App controls, navigation and saved records are unchanged. No new direction was drawn for this component refinement.

Muscles, tendons, face, hands and feet are vector pieces attached to the exercise's joint positions. Four-second repetitions, pause/resume, reduced-motion opt-in and background pausing are preserved. Static atlas pieces are reused with SVG Use transforms rather than recalculating every fibre path on every frame. Curl torso/leg proportions were adjusted for the anatomical silhouette.

## Highlight meaning

Red identifies selected muscles trained by the movement; it does not measure real-time activation, effort, fatigue or individual anatomy. Supporting muscles are not exhaustively highlighted. Biceps heads are not claimed to be isolated by a standard curl. The front deltoid region is highlighted for presses; the entire shoulder is not claimed as the target.

| Guide | Highlighted muscles |
| --- | --- |
| Standing dumbbell curl | Biceps, brachialis |
| Bodyweight squat | Quadriceps, glutes |
| Push-up | Chest, triceps, front deltoids |
| Floor glute bridge | Glutes, hamstrings |
| Dumbbell floor press | Chest, triceps, front deltoids |

Reviewed against [NASM's exercise library](https://www.nasm.org/workout-exercise-guidance), [ACE's exercise library](https://www.acefitness.org/resources/everyone/exercise-library/) and the existing exercise instructions. NASM's chest-press guidance supports the general press mapping; the illustration is specifically the floor-press variation already in the app. Qualified exercise/anatomy review remains necessary before a public beta.

Additional anatomy references: [ACE on elbow-flexion muscles](https://www.acefitness.org/fitness-certifications/ace-answers/exam-preparation-blog/3580/muscles-in-motion/?topicScope=exercise-science) and [ACE on the hamstrings assisting the glutes in hip extension](https://www.acefitness.org/resources/pros/expert-articles/8807/strength-training-the-glutes-an-evidence-based-approach/). The same red means “included training muscle”; its area and saturation do not rank contribution between muscles.

## Verification

Passed: 81 unit tests, lint and TypeScript checks; repeated-movement and pause/resume browser tests for all five guides in normal and reduced-motion modes; SVG bounds across full repetitions at 360px and representative curl/bridge guides at 768px and 1440px; full existing app flows at 360/390/768/1440px. Limb transforms map atlas pieces to the exact joint endpoints, and bone lengths stay fixed across 201 sampled positions per exercise. The bridge's top position is solved to align shoulders, hips and knees, following [NASM's floor-bridge instructions](https://www.nasm.org/resource-center/exercise-library/floor-bridge); an additional regression test verifies the alignment and planted ankle. The temporary phone preview is labelled sample data and made no account API requests in its smoke check. Physical Android rendering remains a separate device check.
