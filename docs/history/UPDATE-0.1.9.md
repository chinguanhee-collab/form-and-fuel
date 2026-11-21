# Form & Fuel 0.1.9 — illustrated push-up

Android version code: 10. Package remains com.formandfuel.preview.

The standard push-up guide now opens the approved illustrated animation in both
the exercise library and saved-workout technique panels. The video is bundled in
the APK for offline playback: 2.8-second continuous loop, 854×480, 30 fps.

- Play/pause and 0.5×/1× speed controls.
- Muscle view retains the existing highlighted anatomical guide.
- Reduced motion pauses automatic playback; Play opts in.
- Leaving the app pauses playback. Closing the guide releases the video player.
- If the video cannot load, the anatomical guide remains available.

Other exercises keep their existing guides. The push-up clip is not relabelled as
an incline, knee or close-grip variation. No new Higgsfield generation was used.
This remains an AI-generated visual study requiring exercise-technique review.

Validation: 82 unit tests; lint and TypeScript; web and Android bundle exports;
browser checks at 390/768/1440px for looping, speed, pause/resume, reduced motion,
background pause, muscle-view switching, workout reuse and video-error fallback.
All five existing anatomical animations pass their normal/reduced-motion checks.
No account calls were made by the isolated browser verification.

This release adds expo-video native playback. Install the new signed APK over the
existing app to receive it. Fitness records, account identity, storage keys and
cloud schema are unchanged. Build/download/signing evidence is stored under
.artifacts for this version. BUILD-INFO.md identifies the latest verified artifact.

Physical Android playback still needs a handset check. Browser verification and
APK inspection do not substitute for that.
