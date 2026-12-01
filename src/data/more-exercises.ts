import type { Exercise } from "../model";

// Additional core, chest, and lower-body exercises with clear form cues.
export const moreExercises = {
  crucifix: {
    name: "Crucifix",
    equipment: "Bodyweight · mat",
    muscles: ["abs", "obliques"],
    sets: "2–3 sets · 8–12 reps",
    steps: [
      "Lie on your back with your arms stretched wide to the sides in a T-shape and legs extended.",
      "Brace your core, curl your shoulders off the floor, and lift both legs into a controlled hollow hover (or draw into a V-tuck).",
      "Pause briefly with your lower back pressed gently toward the mat, then lower with control.",
    ],
    tip: "Keep your ribs drawn down and shorten the leg lever by bending your knees slightly if your lower back lifts.",
  },
  crunchReachThrough: {
    name: "Crunch reach-through",
    equipment: "Bodyweight · mat",
    muscles: ["abs"],
    sets: "2–3 sets · 10–15 reps",
    steps: [
      "Lie on your back with knees bent, feet planted slightly wider than hip-width, and hands extended between your thighs.",
      "Exhale as you curl your shoulder blades off the mat and reach both hands smoothly forward between your knees.",
      "Hold the top squeeze for a beat, then uncurl slowly back to the mat without yanking your neck.",
    ],
    tip: "Keep your chin softly tucked with space between chin and chest so your abs—not your neck—do the lifting.",
  },
  bicycleCrunch: {
    name: "Bicycle crunch",
    equipment: "Bodyweight · mat",
    muscles: ["obliques", "abs"],
    sets: "2–3 sets · 12–20 reps alternating",
    steps: [
      "Lie on your back with fingertips resting lightly behind your head and knees raised over your hips.",
      "Curl your shoulders up and rotate your ribcage to bring one shoulder toward the opposite knee while extending the other leg straight.",
      "Switch sides smoothly in a controlled pedalling rhythm without pulling on your head.",
    ],
    tip: "Slow the tempo and lead with your ribcage rather than just swinging your elbows across.",
  },
  switchingMountainClimber: {
    name: "Switching mountain climbers",
    equipment: "Bodyweight · mat",
    muscles: ["abs", "obliques", "shoulders"],
    sets: "2–3 sets · 16–24 reps alternating",
    steps: [
      "Start in a strong high plank with hands directly under your shoulders and a straight line from head to heels.",
      "Drive one knee smoothly forward under your chest while keeping your hips level and core braced.",
      "Quickly switch legs back and forth with light, controlled footwork without letting your hips bounce up.",
    ],
    tip: "Keep your shoulders stacked over your wrists; slow the pace if your lower back begins to sag.",
  },
  reachUps: {
    name: "Reach-ups",
    equipment: "Bodyweight · mat",
    muscles: ["abs"],
    sets: "2–3 sets · 10–15 reps",
    steps: [
      "Lie on your back and lift both legs straight toward the ceiling with a soft bend in the knees if needed.",
      "Extend both arms toward your feet and exhale as you curl your upper back off the mat, reaching toward your toes.",
      "Lower your shoulder blades slowly back to the floor while keeping your legs steady overhead.",
    ],
    tip: "Move straight upward toward your toes rather than swinging your legs back toward your head.",
  },
  plankKneeToElbow: {
    name: "Plank knees to elbow",
    equipment: "Bodyweight · mat",
    muscles: ["obliques", "abs", "shoulders"],
    sets: "2–3 sets · 8–12 reps per side",
    steps: [
      "Set up in a strong forearm or high plank with elbows or wrists stacked beneath your shoulders and core braced.",
      "Swing one knee out to the side and draw it forward toward the outside of your same-side elbow, squeezing your obliques.",
      "Return the foot cleanly to the plank position without sagging your hips, then repeat on the other side.",
    ],
    tip: "Keep your hips low and level throughout; focus on a deliberate side crunch rather than speed.",
  },
  plankInAndOut: {
    name: "Plank in and out",
    equipment: "Bodyweight · mat",
    muscles: ["abs", "obliques", "shoulders"],
    sets: "2–3 sets · 10–15 reps",
    steps: [
      "Begin in a high plank with hands planted directly beneath your shoulders and your core braced tight.",
      "Hop or step both feet forward together so both knees tuck underneath your hips behind your hands.",
      "Jump or step both feet smoothly back into a solid plank without letting your lower back drop.",
    ],
    tip: "Step one foot at a time instead of jumping if you want a lower-impact option with strict hip control.",
  },
  russianTwist: {
    name: "Russian twist",
    equipment: "Bodyweight or dumbbell · mat",
    muscles: ["obliques", "abs"],
    sets: "2–3 sets · 12–20 reps alternating",
    steps: [
      "Sit on the mat with knees bent, lean your torso back slightly with a long spine, and clasp your hands in front of your chest.",
      "Lift your heels slightly off the floor (or keep them grounded for more stability) and rotate your ribcage to one side.",
      "Pass smoothly through center and rotate to the opposite side under control.",
    ],
    tip: "Keep your chest proud rather than rounding your lower back; turn your shoulders instead of just tapping your hands.",
  },
  parallelBarDip: {
    name: "Parallel bar dips",
    equipment: "Bodyweight · parallel bars",
    muscles: ["chest", "triceps", "shoulders"],
    sets: "2–3 sets · 6–12 reps",
    steps: [
      "Grip the parallel bars firmly, press your shoulders down away from your ears, and lift your feet off the floor.",
      "Lean your torso slightly forward and lower yourself under control until your elbows reach roughly 90 degrees.",
      "Press smoothly back up to a strong lockout without shrugging your shoulders.",
    ],
    tip: "Use a resistance band under your knees or an assisted dip machine to build full, comfortable shoulder control.",
  },
  inclineDbFly: {
    name: "Incline dumbbell fly",
    equipment: "Dumbbells · incline bench",
    muscles: ["chest", "shoulders"],
    sets: "2–3 sets · 10–15 reps",
    steps: [
      "Lie back on a 30-degree incline bench with feet flat and hold a pair of dumbbells above your upper chest, palms facing each other.",
      "Keeping a soft, fixed bend in your elbows, open your arms out wide in a controlled arc until you feel a comfortable chest stretch.",
      "Squeeze through your upper chest to bring the dumbbells back together over your shoulders.",
    ],
    tip: "Choose moderate weights so your elbow angle stays constant and your front shoulders stay comfortable at the bottom.",
  },
  bulgarianSplitSquat: {
    name: "Bulgarian split squat",
    equipment: "Bodyweight or dumbbells · sturdy bench",
    muscles: ["quads", "glutes"],
    sets: "2–3 sets · 8–12 reps per side",
    steps: [
      "Stand a stride in front of a bench and rest the laces of your back foot on top while keeping your front foot flat.",
      "Lower your back knee toward the floor with a slight forward torso lean, tracking your front knee over your mid-foot.",
      "Drive evenly through your front foot to stand back up, then finish all reps before switching sides.",
    ],
    tip: "Start with bodyweight to dial in your foot distance before adding dumbbells at your sides.",
  },
  barbellDeadlift: {
    name: "Conventional barbell deadlift",
    equipment: "Barbell · weight plates",
    muscles: ["hamstrings", "glutes", "back"],
    sets: "2–3 sets · 5–8 reps",
    steps: [
      "Stand with feet hip-width apart and the barbell over mid-foot, then hinge at your hips to grip the bar just outside your legs.",
      "Brace your core, lift your chest to flatten your spine, and take the slack out of the bar before pushing the floor away.",
      "Stand tall by driving your hips through to lockout, then hinge back smoothly to return the bar to the floor.",
    ],
    tip: "Keep the bar gliding close to your shins and thighs; stop a set if your lower back starts to round.",
  },
} satisfies Record<string, Omit<Exercise, "id">>;
