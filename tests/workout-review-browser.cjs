const { chromium, expect } = require("@playwright/test");
const url = process.env.FF_TEST_URL || "http://localhost:4205",
  key = "form-fuel-mobile-preview-v1";
const now = new Date("2026-11-16T06:00:00Z").getTime();
const button = (p, name) => p.getByRole("button", { name, exact: true }).last();
const field = (p, name) => p.getByRole("textbox", { name, exact: true });
function seed(single = false) {
  return {
    schema: 1,
    sample: true,
    profile: {
      name: "Sample workout review",
      birthDate: "",
      heightCm: null,
      weightKg: null,
      goal: "Gain strength",
    },
    targets: {},
    meals: [],
    dishes: [],
    routines: [],
    recovery: {},
    favourites: [],
    sessions: [
      {
        id: "s",
        routineId: "r",
        name: "Sample workout review",
        date: "2026-11-16",
        startedAt: now - 60000,
        completedAt: null,
        sets: [
          {
            id: "a1",
            exerciseId: "dbCurl",
            weightKg: 15,
            reps: 10,
            complete: false,
          },
          ...(single
            ? []
            : [
                {
                  id: "a2",
                  exerciseId: "dbCurl",
                  weightKg: 15,
                  reps: 8,
                  complete: false,
                },
              ]),
        ],
      },
    ],
  };
}
async function saved(p) {
  return p.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
}
(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    for (const width of [390, 1440]) {
      const context = await browser.newContext({
          viewport: { width, height: 1000 },
          timezoneId: "Asia/Singapore",
          reducedMotion: "reduce",
        }),
        p = await context.newPage(),
        errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(url);
      await p.clock.install({ time: now });
      await p.evaluate(
        ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
        { key, state: seed() },
      );
      await p.goto(url + "/training");
      await button(p, "Resume workout").click();
      await button(p, "Complete set").click();
      await expect(button(p, "Edit last set")).toBeVisible();
      const deadline = (await saved(p)).sessions[0].restUntil;
      await button(p, "Edit last set").click();
      await field(p, "Last set weight (kg)").fill("22");
      await field(p, "Last set reps").fill("12");
      await button(p, "Save last set changes").click();
      await expect
        .poll(async () => {
          const s = (await saved(p)).sessions[0];
          return (
            s.sets[0].complete &&
            s.sets[0].weightKg === 22 &&
            s.sets[0].reps === 12 &&
            s.restUntil === deadline
          );
        })
        .toBe(true);
      await p.reload();
      await button(p, "Resume workout").click();
      expect((await saved(p)).sessions[0].runner.lastCompletedSetId).toBe("a1");
      await button(p, "Workout options").click();
      await field(p, "Add an exercise").fill("squ");
      await field(p, "Add an exercise").focus();
      await p.clock.fastForward(100000);
      await expect(
        p.getByRole("heading", { name: "Rest complete", exact: true }),
      ).toBeVisible();
      await expect(field(p, "Add an exercise")).toBeFocused();
      await button(p, "Hide workout options").click();
      await button(p, "Undo last set").evaluate((e) => {
        e.click();
        e.click();
      });
      await expect(field(p, "Weight (kg)")).toHaveValue("22");
      await expect(field(p, "Reps")).toHaveValue("12");
      const undone = (await saved(p)).sessions[0];
      expect(undone.sets[0].complete).toBe(false);
      expect(undone.restUntil).toBe(null);
      expect(undone.runner.currentSetId).toBe("a1");
      await button(p, "Complete set").click();
      await button(p, "Edit last set").click();
      await field(p, "Last set reps").fill("");
      await button(p, "Save last set changes").click();
      await expect(
        p.getByText("Repetitions: enter a whole number from 0 to 200.", {
          exact: true,
        }),
      ).toBeVisible();
      await button(p, "Pause workout").click();
      await expect(field(p, "Last set reps")).toBeHidden();
      await button(p, "Resume workout").click();
      await expect(field(p, "Last set reps")).toHaveValue("");
      await button(p, "Skip rest").click();
      await button(p, "Start next").click();
      await expect(field(p, "Last set reps")).toHaveValue("");
      await expect(
        p.getByText("Save or cancel the last-set edit before continuing.", {
          exact: true,
        }),
      ).toBeVisible();
      await button(p, "Cancel last set edit").click();
      await button(p, "Start next").click();
      await expect(field(p, "Reps")).toHaveValue("8");
      await p.evaluate(
        ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
        { key, state: seed(true) },
      );
      await p.reload();
      await button(p, "Resume workout").click();
      await button(p, "Complete set").click();
      await expect(button(p, "Finish workout")).toBeVisible();
      await button(p, "Edit last set").click();
      await field(p, "Last set weight (kg)").fill("25");
      await button(p, "Save last set changes").click();
      await button(p, "Undo last set").click();
      await expect(field(p, "Weight (kg)")).toHaveValue("25");
      await button(p, "Complete set").click();
      await button(p, "Finish workout").click();
      await expect
        .poll(async () => !!(await saved(p)).sessions[0].completedAt)
        .toBe(true);
      expect(errors).toEqual([]);
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await context.close();
    }
    console.log(
      "Rest-expiry input focus, edited values/deadline/reload, idempotent Undo, pause/draft guards and final-summary recovery passed at390/1440px.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
