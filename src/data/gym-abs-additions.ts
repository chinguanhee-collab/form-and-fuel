import type { Exercise } from "../model";
export const gymAbsAdditions = {
  lyingLegRaise: {
    name: "Lying leg raise",
    equipment: "Bodyweight · mat",
    muscles: ["abs"],
    sets: "2–3 sets · 6–12 reps",
    steps: [
      "Lie on your back with arms alongside you and legs together.",
      "Raise your legs toward vertical while keeping the movement controlled and knees soft.",
      "Lower only as far as you can keep your pelvis steady and your lower back from arching.",
    ],
    tip: "Bend your knees or shorten the range if straight legs pull your back away from the mat.",
  },
  hangingLegRaise: {
    name: "Hanging leg raise",
    equipment: "Pull-up bar · secure overhead clearance",
    muscles: ["abs", "forearms"],
    sets: "2–3 sets · 5–10 reps",
    steps: [
      "Take a secure grip on a fixed pull-up bar with your feet clear of the floor.",
      "Brace your trunk and raise your legs forward without swinging, gently curling your pelvis toward your ribs.",
      "Lower slowly to a still hang before the next repetition.",
    ],
    tip: "Progress from controlled knee raises and stop before grip or shoulder control fails.",
  },
  hangingKneeRaise: {
    name: "Hanging knee raise",
    equipment: "Pull-up bar",
    muscles: ["abs", "forearms"],
    sets: "2–3 sets · 6–12 reps",
    steps: [
      "Hang from a fixed bar with a secure grip and your body still.",
      "Bend and lift your knees toward your chest, curling the pelvis slightly without kicking.",
      "Lower with control and settle any swing before repeating.",
    ],
    tip: "Use a supported knee-raise station if hanging is uncomfortable or grip is limiting.",
  },
  captainChairKneeRaise: {
    name: "Captain’s chair knee raise",
    equipment: "Vertical knee-raise station",
    muscles: ["abs"],
    sets: "2–3 sets · 8–12 reps",
    steps: [
      "Place your forearms on the pads, hold the handles and keep your upper back supported.",
      "Lift your bent knees toward your chest while gently curling your pelvis upward.",
      "Lower your legs slowly without swinging or dropping your shoulders toward your ears.",
    ],
    tip: "Check the station setup and choose a range that keeps you supported throughout.",
  },
  kneelingCableCrunch: {
    name: "Kneeling cable crunch",
    equipment: "Cable machine · high pulley · rope attachment",
    muscles: ["abs"],
    sets: "2–3 sets · 8–15 reps",
    steps: [
      "Kneel facing a high pulley and hold the rope beside your head with a light, manageable load.",
      "Keep your hips relatively still and curl your ribs toward your pelvis rather than pulling with your arms.",
      "Return slowly through a comfortable range without arching backward or letting the stack drop.",
    ],
    tip: "Keep the rope beside your head without pulling on your neck; avoid turning the crunch into a hip hinge.",
  },
  machineAbCrunch: {
    name: "Machine abdominal crunch",
    equipment: "Abdominal crunch machine",
    muscles: ["abs"],
    sets: "2–3 sets · 8–15 reps",
    steps: [
      "Adjust the seat and pads according to the machine instructions, then select a light starting load.",
      "Bring your ribs toward your pelvis through the machine’s comfortable range without jerking.",
      "Return slowly and maintain contact with the supports.",
    ],
    tip: "The movement should come from controlled trunk flexion rather than forcefully pulling the handles.",
  },
} satisfies Record<string, Omit<Exercise, "id">>;
