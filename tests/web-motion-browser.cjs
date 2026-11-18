const { chromium, expect } = require("@playwright/test");
const url = process.env.FF_TEST_URL || "http://localhost:4205";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const scale = (locator) =>
  locator.evaluate((e) => {
    const transform = getComputedStyle(e).transform;
    return transform === "none" ? 1 : new DOMMatrixReadOnly(transform).a;
  });
(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    for (const width of [390, 768, 1440]) {
      const context = await browser.newContext({
          viewport: { width, height: 1000 },
          reducedMotion: "no-preference",
          timezoneId: "Asia/Singapore",
        }),
        p = await context.newPage(),
        errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(url, { waitUntil: "networkidle" });
      await p.evaluate(() => {
        const date = new Date(),
          day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        localStorage.setItem(
          "form-fuel-mobile-preview-v1",
          JSON.stringify({
            schema: 1,
            sample: true,
            profile: {
              name: "Sample motion tester",
              birthDate: "",
              heightCm: null,
              weightKg: null,
              goal: "Gain strength",
            },
            targets: {
              [day]: {
                calories: 2000,
                protein: 100,
                carbs: 250,
                fat: 70,
                sleepMinutes: 480,
              },
            },
            meals: [
              {
                id: "meal",
                date: day,
                name: "Sample bowl",
                calories: 500,
                protein: 25,
                carbs: 50,
                fat: 10,
              },
            ],
            routines: [],
            sessions: [],
            recovery: {},
          dishes: [{ id: "dish", name: "Sample bowl", calories: 500, protein: 25, carbs: 50, fat: 10 }],
            favourites: [],
          }),
        );
      });
      await p.reload();
      await p.getByRole("tab", { name: "Progress", exact: true }).click();
      const week = button(p, "7 days");
      await week.hover();
      await expect.poll(() => scale(week)).toBeCloseTo(1.02, 2);
      await p.mouse.down();
      await expect.poll(() => scale(week)).toBeCloseTo(0.98, 2);
      await p.mouse.up();
      await expect.poll(() => scale(week)).toBeCloseTo(1.02, 2);
      await p.mouse.move(1, 1);
      await expect.poll(() => scale(week)).toBeCloseTo(1, 2);
      for (let i = 0; i < 4; i++) {
        await week.hover();
        await p.mouse.down();
        await p.mouse.up();
        await p.mouse.move(1, 1);
      }
      await expect.poll(() => scale(week)).toBeCloseTo(1, 2);
      await week.hover();
      await p.emulateMedia({ reducedMotion: "reduce" });
      await expect.poll(() => scale(week)).toBe(1);
      await p.emulateMedia({ reducedMotion: "no-preference" });
      await p.mouse.move(1, 1);
      for (const name of ["30 days", "7 days", "30 days", "7 days"])
        await button(p, name).click();
      await p.waitForTimeout(220);
      expect(
        await p
          .locator('[data-testid="screen-scene-Progress"]')
          .evaluate((e) => getComputedStyle(e).opacity),
      ).toBe("1");
      await p.getByRole("tab", { name: "Nutrition", exact: true }).click();
      await button(p, "Detailed targets").click();
      const fill = p.locator("[data-motion-fill]").first();
      await expect(fill).toBeVisible();
      const layout = await fill.evaluate((e) => ({
        width: e.offsetWidth,
        track: e.parentElement.clientWidth,
      }));
      expect(Math.abs(layout.width - layout.track)).toBeLessThanOrEqual(1);
      await expect.poll(() => scale(fill)).toBeCloseTo(0.25, 2);
      await button(p, "Add Sample bowl").click();
      await expect.poll(() => scale(fill)).toBeCloseTo(0.5, 2);
      expect(await fill.evaluate((e) => e.offsetWidth)).toBe(layout.width);
      await p.getByRole("tab", { name: "Today", exact: true }).click();
      await button(p, "Log a meal").click();
      await p
        .getByRole("textbox", { name: "Dish name", exact: true })
        .fill("Unfinished sample");
      await p.waitForTimeout(200);
      await button(p, "Close window").click();
      await expect(p.getByText("Keep editing?", { exact: true })).toBeVisible();
      expect(
        await p
          .getByTestId("app-sheet")
          .evaluate((e) => getComputedStyle(e).opacity),
      ).toBe("1");
      await button(p, "Keep editing").click();
      await expect(
        p.getByRole("textbox", { name: "Dish name", exact: true }),
      ).toHaveValue("Unfinished sample");
      await button(p, "Close window").click();
      await button(p, "Discard changes & leave").click();
      await expect(p.getByRole("dialog")).toHaveCount(0);
      for (let i = 0; i < 3; i++) {
        await button(p, "Log a meal").click();
        await button(p, "Close window").click();
        await expect(p.getByRole("dialog")).toHaveCount(0);
      }
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(errors).toEqual([]);
      await context.close();
    }
    console.log(
      "Hover/press/release, interruption, live reduced motion, stable progress geometry, chart changes and guarded dialog closing passed at 390/768/1440px.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
