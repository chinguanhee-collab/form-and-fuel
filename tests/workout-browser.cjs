const { chromium, expect } = require("@playwright/test");
const url = process.env.FF_TEST_URL || "http://localhost:4205",
  key = "form-fuel-mobile-preview-v1";
const now = new Date("2026-11-16T06:00:00Z").getTime();
function seed() {
  return {
    schema: 1,
    sample: true,
    profile: {
      name: "Sample workout tester",
      birthDate: "",
      heightCm: null,
      weightKg: null,
      goal: "Gain strength",
    },
    targets: {},
    meals: [],
    dishes: [],
    recovery: {},
    favourites: [],
    routines: [
      {
        id: "r",
        name: "Sample full body",
        exerciseIds: ["dbCurl", "frontPlank"],
        weekdays: [],
      },
    ],
    sessions: [
      {
        id: "s",
        routineId: "r",
        name: "Sample full body",
        date: "2026-11-16",
        startedAt: now - 60000,
        completedAt: null,
        sets: [
          {
            id: "a1",
            exerciseId: "dbCurl",
            weightKg: 12.5,
            reps: 8,
            complete: false,
          },
          {
            id: "b1",
            exerciseId: "frontPlank",
            weightKg: 0,
            reps: 0,
            durationSeconds: 20,
            complete: false,
          },
          {
            id: "a2",
            exerciseId: "dbCurl",
            weightKg: 12.5,
            reps: 8,
            complete: false,
          },
        ],
      },
    ],
  };
}
const button = (p, name) => p.getByRole("button", { name, exact: true }).last(),
  field = (p, name) => p.getByRole("textbox", { name, exact: true });
async function saved(p) {
  return p.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
}
async function waitFor(p, fn) {
  await expect.poll(async () => fn(await saved(p))).toBe(true);
}
(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    for (const width of [390, 768, 1440]) {
      const context = await browser.newContext({
          viewport: { width, height: 1000 },
          timezoneId: "Asia/Singapore",
          reducedMotion: width === 390 ? "no-preference" : "reduce",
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
      await expect(field(p, "Reps")).toHaveCount(1);
      await expect(field(p, "Seconds")).toHaveCount(0);
      await expect(
        p.getByRole("dialog").getByText("Front plank", { exact: true }),
      ).toHaveCount(0);
      await field(p, "Reps").fill("");
      await button(p, "Complete set").click();
      await expect(
        p.getByText("Repetitions: enter a whole number from 0 to 200.", {
          exact: true,
        }),
      ).toBeVisible();
      await field(p, "Reps").fill("0");
      await button(p, "Complete set").click();
      await expect(
        p.getByText("Enter at least one repetition.", { exact: true }),
      ).toBeVisible();
      await field(p, "Reps").fill("");
      await button(p, "Pause workout").click();
      await expect(
        p.getByText("Workout paused", { exact: true }),
      ).toBeVisible();
      await button(p, "Resume workout").click();
      await expect(field(p, "Reps")).toHaveValue("");
      await field(p, "Reps").fill("10");
      await button(p, "Increase weight by 0.5 kg").click();
      await expect(field(p, "Weight (kg)")).toHaveValue("13");
      await p.screenshot({
        path: `test-results/workout-exercise-${width}.png`,
        fullPage: true,
      });
      await button(p, "Complete set").evaluate((e) => {
        e.click();
        e.click();
      });
      await waitFor(
        p,
        (s) => s.sessions[0].sets.filter((x) => x.complete).length === 1,
      );
      await expect(field(p, "Reps")).toHaveCount(0);
      await expect(p.getByTestId("workout-countdown")).toHaveText("1:30");
      await expect(button(p, "Start next")).toHaveCount(0);
      await p.clock.fastForward(10000);
      await button(p, "Pause workout").click();
      await waitFor(p, (s) => s.sessions[0].runner.pausedAt !== null);
      const paused = (await saved(p)).sessions[0];
      await p.clock.fastForward(50000);
      await p.reload();
      await button(p, "Resume workout").click();
      await expect(
        p.getByText("Workout paused", { exact: true }),
      ).toBeVisible();
      expect((await saved(p)).sessions[0].runner.remainingRestMs).toBe(
        paused.runner.remainingRestMs,
      );
      await button(p, "Resume workout").click();
      await button(p, "60 seconds").click();
      await expect(p.getByTestId("workout-countdown")).toHaveText("1:00");
      await p.screenshot({
        path: `test-results/workout-rest-${width}.png`,
        fullPage: true,
      });
      await p.clock.fastForward(60000);
      await expect(button(p, "Start next")).toBeVisible();
      await expect(p.getByText("Rest complete", { exact: true })).toBeVisible();
      await expect(field(p, "Reps")).toHaveCount(0);
      // Six half-cycles plus the final red settle, without advancing to another set.
      const colors = [];
      await p.clock.runFor(20);
      for (let step = 1; step <= 14; step++) {
        colors.push(
          await p.getByTestId("workout-rest-overlay").evaluate((e, time) => {
            const animation = e.getAnimations()[0];
            if (animation) {
              animation.pause();
              animation.currentTime = time;
            }
            return Number(getComputedStyle(e).opacity);
          }, step * 400),
        );
      }
      if (width === 390) {
        let peaks = 0,
          rising = false;
        for (let i = 1; i < colors.length; i++) {
          if (colors[i] > colors[i - 1]) rising = true;
          if (colors[i] < colors[i - 1] && rising) {
            if (colors[i - 1] >= 0.9) peaks++;
            rising = false;
          }
        }
        expect(peaks, JSON.stringify(colors)).toBe(3);
      } else expect(new Set(colors).size).toBe(1);
      await expect(button(p, "Start next")).toBeVisible();
      await p.screenshot({
        path: `test-results/workout-ready-${width}.png`,
        fullPage: true,
      });
      await button(p, "Start next").evaluate((e) => {
        e.click();
        e.click();
      });
      await expect(field(p, "Reps")).toHaveValue("8");
      await expect(
        p.getByText("Exercise 1/2 · Set 2/2", { exact: true }),
      ).toBeVisible();
      await button(p, "Complete set").click();
      await expect(p.getByTestId("workout-countdown")).toHaveText("1:00");
      await button(p, "Skip rest").click();
      await expect(button(p, "Start next")).toBeVisible();
      await expect(field(p, "Seconds")).toHaveCount(0);
      await button(p, "Start next").click();
      await expect(field(p, "Seconds")).toHaveValue("20");
      await field(p, "Seconds").fill("35");
      await button(p, "Complete set").click();
      await expect(button(p, "Finish workout")).toBeVisible();
      await expect(p.getByTestId("workout-countdown")).toHaveCount(0);
      await button(p, "Finish workout").click();
      await waitFor(
        p,
        (s) =>
          !!s.sessions[0].completedAt &&
          s.sessions[0].sets.find((x) => x.id === "b1").durationSeconds === 35,
      );
      expect(
        (await saved(p)).sessions[0].runner.pausedMs,
      ).toBeGreaterThanOrEqual(50000);
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(errors).toEqual([]);
      await context.close();
    }
    console.log(
      "Focused workout, invalid draft pause, repeated taps, rest expiry, skip/start gate, reload, duration and finish passed at 390/768/1440px.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
