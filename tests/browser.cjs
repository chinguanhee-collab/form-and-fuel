const { chromium, expect } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const URL = process.env.FF_TEST_URL || "http://localhost:4185",
  KEY = "form-fuel-mobile-preview-v1";
async function state(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
}
async function waitState(page, predicate) {
  await expect
    .poll(async () => predicate(await state(page)), { timeout: 15000 })
    .toBe(true);
}
async function close(page) {
  await page.getByRole("button", { name: "Close window", exact: true }).click();
}
(async () => {
  const defaultChrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const executablePath =
    process.env.CHROME_PATH ||
    (fs.existsSync(defaultChrome) ? defaultChrome : undefined);
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
  });
  try {
    fs.mkdirSync("test-results", { recursive: true });
    const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        timezoneId: "Asia/Singapore",
      }),
      page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.setDefaultTimeout(15000);
    await page.goto(URL, { waitUntil: "networkidle", timeout: 90000 });
    await page.getByRole("tab", { name: "Today", exact: true }).waitFor();
    console.log("Loaded empty preview");
    await expect(
      page.getByRole("button", { name: "Log a meal", exact: true }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Training", exact: true }).click();
    await page
      .getByRole("button", { name: "Build a routine", exact: true })
      .click();
    await page
      .getByRole("textbox", { name: "Routine name", exact: true })
      .fill("Beta full body");
    await page.getByRole("button", { name: "Mon", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Find an exercise", exact: true })
      .fill("Standing dumbbell curl");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page
      .getByRole("button", { name: "Save routine", exact: true })
      .click();
    await waitState(page, (s) => s.routines.length === 1);
    console.log("Routine saved");
    await page.getByRole("tab", { name: "Training", exact: true }).click();
    await page
      .getByRole("button", { name: "Start workout", exact: true })
      .click();
    await page
      .getByRole("textbox", { name: "Weight (kg)", exact: true })
      .first()
      .fill("15");
    await page
      .getByRole("textbox", { name: "Reps", exact: true })
      .first()
      .fill("10");
    await page
      .getByRole("button", { name: "Complete set", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Workout options", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Save & close", exact: true })
      .click();
    await waitState(
      page,
      (s) =>
        s.sessions[0].sets[0].complete &&
        s.sessions[0].sets[0].weightKg === 15 &&
        s.sessions[0].sets[0].reps === 10,
    );
    console.log("Active session persisted");
    await page.reload({ waitUntil: "networkidle" });
    await page
      .getByRole("button", { name: "Resume workout", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Workout options", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Finish early", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Confirm finish workout", exact: true })
      .click();
    await waitState(page, (s) => !!s.sessions[0].completedAt);
    console.log("Session resumed and finished");
    await page.getByRole("tab", { name: "Today", exact: true }).click();
    await page.getByRole("button", { name: "Log a meal", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Dish name", exact: true })
      .fill("My zhajiang mian");
    for (const [label, v] of [
      ["Calories (kcal)", "700"],
      ["Protein (g)", "30"],
      ["Carbs (g)", "95"],
      ["Fat (g)", "22"],
    ])
      await page.getByRole("textbox", { name: label, exact: true }).fill(v);
    await page
      .getByRole("button", { name: "Also save to my dishes", exact: true })
      .click();
    await page.getByRole("button", { name: "Save meal", exact: true }).click();
    await waitState(page, (s) => s.meals.length === 1 && s.dishes.length === 1);
    await page.reload();
    await waitState(
      page,
      (s) => s.meals.length === 1 && s.meals[0].calories === 700,
    );
    await expect(page.getByText(/700 kcal logged/)).toBeVisible();
    console.log("Meal persisted after reload");
    await page.getByRole("tab", { name: "Nutrition", exact: true }).click();
    await page
      .getByRole("button", { name: "Edit My zhajiang mian", exact: true })
      .click();
    await context.setOffline(true); // Local meal edits must not require a server.
    await page
      .getByRole("textbox", { name: "Calories (kcal)", exact: true })
      .fill("650");
    await page
      .getByRole("button", { name: "Save meal changes", exact: true })
      .click();
    await waitState(
      page,
      (s) => s.meals.length === 1 && s.meals[0].calories === 650,
    );
    await context.setOffline(false);
    await page.getByRole("button", { name: "Targets", exact: true }).click();
    const date = (await state(page)).meals[0].date;
    await expect(
      page.getByRole("textbox", {
        name: "Apply from (YYYY-MM-DD)",
        exact: true,
      }),
    ).toHaveValue(date);
    for (const [label, v] of [
      ["Calories (kcal)", "2700"],
      ["Protein (g)", "120"],
      ["Carbs (g)", "360"],
      ["Fat (g)", "80"],
    ])
      await page.getByRole("textbox", { name: label, exact: true }).fill(v);
    await page
      .getByRole("button", { name: "Save targets", exact: true })
      .click();
    await waitState(page, (s) => s.targets[date]?.calories === 2700);
    console.log("Meal edited and targets saved");
    await expect(
      page
        .getByTestId("scene-scroll-Nutrition")
        .getByText("2,050 kcal", { exact: true }),
    ).toBeVisible();
    const nutrition = page.getByTestId("scene-scroll-Nutrition");
    const mealAction = (name) =>
      nutrition.getByRole("button", { name, exact: true });
    for (const name of ["Protein", "Carbs", "Fat"]) {
      await expect(
        nutrition.getByRole("progressbar", {
          name: new RegExp("^" + name + ":"),
        }),
      ).toBeVisible();
    }
    await mealAction("Next day").click();
    await mealAction("Recent meals").click();
    await mealAction("Portion · 1×").click();
    await mealAction("0.5×").click();
    await mealAction("Add My zhajiang mian").click();
    await waitState(page, (s) =>
      s.meals.some((m) => m.date > date && m.calories === 325),
    );
    await mealAction("Undo added meals").click();
    await waitState(page, (s) => s.meals.length === 1);
    await mealAction("Previous day").click();
    await page.getByRole("tab", { name: "Today", exact: true }).click();
    await page.getByRole("button", { name: "Log sleep", exact: true }).click();
    for (const [label, v] of [
      ["Sleep hours", "7"],
      ["Sleep minutes", "25"],
      ["Workout calories (kcal)", "300"],
      ["Total daily calories burned (kcal)", "3000"],
    ])
      await page.getByRole("textbox", { name: label, exact: true }).fill(v);
    await page
      .getByRole("button", { name: "Save sleep & activity", exact: true })
      .click();
    await waitState(
      page,
      (s) =>
        s.recovery[date]?.sleepMinutes === 445 &&
        s.recovery[date].totalCalories === 3000,
    );
    console.log("Sleep and calories saved");
    await expect(
      page.getByRole("progressbar", { name: /^Sleep: 445 of/ }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Progress", exact: true }).click();
    await expect(page.getByText("3000 kcal", { exact: true })).toBeVisible();
    await page.getByRole("tab", { name: "Muscle", exact: true }).click();
    const neck = page.locator('path[aria-label="Neck"]').first();
    await neck.focus();
    await neck.press("Enter");
    await expect(
      page.getByRole("button", { name: "Deep neck flexors", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("textbox", { name: "Search exercises", exact: true })
      .fill("Standing dumbbell curl");
    await page
      .getByRole("button", {
        name: "Learn Standing dumbbell curl",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", { name: "Save favourite", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Pause", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await close(page);
    await waitState(page, (s) => s.favourites.includes("dbCurl"));
    await page
      .getByRole("textbox", { name: "Search exercises", exact: true })
      .fill("floor press");
    await page
      .getByRole("button", { name: "Learn Dumbbell floor press", exact: true })
      .click();
    const sketch = page.locator(
      'svg[aria-label="Dumbbell floor press anatomical demonstration"]',
    );
    await expect(sketch).toBeVisible();
    const pressArm = sketch.locator(
      'use[data-testid="anatomy-moving-forearm"]',
    );
    const startPose = await pressArm.getAttribute("transform");
    await expect
      .poll(() => pressArm.getAttribute("transform"))
      .not.toBe(startPose);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await page.screenshot({ path: "test-results/390-floor-press-guide.png" });
    await close(page);
    await page
      .getByRole("button", { name: "Open your profile", exact: true })
      .click();
    await page.getByRole("button", { name: /^Personal details/ }).click();
    await page
      .getByRole("textbox", { name: "Name", exact: true })
      .fill("Beta Tester");
    const birthday = page.getByLabel("Date of birth", { exact: true });
    await expect(birthday).toHaveAttribute("type", "date");
    await birthday.fill("2007-11-10");
    await expect(page.getByText(/^Age: \d+$/)).toBeVisible();
    await page
      .getByRole("textbox", { name: "Weight (kg)", exact: true })
      .fill("60");
    await page
      .getByRole("textbox", { name: "Height (cm)", exact: true })
      .fill("179");
    await page
      .getByRole("button", { name: "Save profile", exact: true })
      .click();
    await waitState(
      page,
      (s) =>
        s.profile.name === "Beta Tester" &&
        s.profile.birthDate === "2007-11-10",
    );

    await close(page);
    await page.getByRole("tab", { name: "Nutrition", exact: true }).click();
    await page
      .getByRole("button", { name: "Calculate targets", exact: true })
      .click();
    const field = (name) => page.getByRole("textbox", { name, exact: true });
    await expect(field("Age (years)")).toHaveValue(/^\d+$/);
    await expect(field("Height (cm)")).toHaveValue("179");
    await expect(field("Weight (kg)")).toHaveValue("60");
    await field("Age (years)").fill("19");
    await page.getByRole("button", { name: "Male", exact: true }).click();
    await page
      .getByRole("button", { name: "Moderately active", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Estimate daily targets", exact: true })
      .click();
    await expect(
      page.getByText("Review your estimate", { exact: true }),
    ).toBeVisible();
    for (const [label, value] of [
      ["Calories (kcal)", "2525"],
      ["Protein (g)", "108"],
      ["Carbs (g)", "366"],
      ["Fat (g)", "70"],
    ]) {
      await expect(field(label)).toHaveValue(value);
    }
    assert.equal((await state(page)).targets[date].calories, 2700);
    const targetDate = await field("Apply from (YYYY-MM-DD)").inputValue();
    await page
      .getByRole("button", { name: "Save targets", exact: true })
      .click();
    await waitState(page, (s) => s.targets[targetDate]?.calories === 2525);
    console.log("Profile-based target estimate reviewed and saved");

    await page.getByRole("tab", { name: "Training", exact: true }).click();
    await page
      .getByRole("button", { name: "Suggest a routine", exact: true })
      .click();
    await page.getByRole("button", { name: "Dumbbells", exact: true }).click();
    await page.getByRole("button", { name: "30 min", exact: true }).click();
    await page
      .getByRole("button", { name: "Generate routine", exact: true })
      .click();
    await expect(
      page.getByText("Review your training week", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Bent-over dumbbell row", { exact: true }).first(),
    ).toBeVisible();
    assert.equal((await state(page)).routines.length, 1);
    await page
      .getByRole("button", { name: "Save to My workouts", exact: true })
      .click();
    await waitState(page, (s) => s.routines.length === 3);
    const generated = (await state(page)).routines.slice(1);
    assert.deepEqual(
      generated.map((r) => r.weekdays),
      [[1], [4]],
    );
    assert.ok(generated.every((r) => r.setsPerExercise === 2));
    assert.ok(
      generated.every((r) => r.exerciseIds.includes("dumbbellFloorPress")),
    );
    await page
      .getByRole("button", { name: "Start workout", exact: true })
      .nth(1)
      .click();
    await waitState(page, (s) =>
      s.sessions.some(
        (session) =>
          session.routineId === generated[0].id &&
          session.sets.length === generated[0].exerciseIds.length * 2,
      ),
    );
    await close(page);
    console.log("Suggested routines saved and used to start a workout");
    const saved = await state(page);
    await context.close();
    // Layout and interactions use the explicitly labelled sample workspace.
    for (const width of [360, 390, 768, 1440]) {
      const ctx = await browser.newContext({
          viewport: { width, height: width > 1000 ? 1000 : 844 },
          timezoneId: "Asia/Singapore",
        }),
        p = await ctx.newPage();
      p.setDefaultTimeout(15000);
      await p.addInitScript(
        ({ key, data }) => localStorage.setItem(key, JSON.stringify(data)),
        { key: KEY, data: { ...saved, sample: true } },
      );
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await p.goto(URL, { waitUntil: "networkidle" });
      for (const tab of [
        "Today",
        "Training",
        "Muscle",
        "Nutrition",
        "Progress",
      ]) {
        await p.getByRole("tab", { name: tab, exact: true }).click();
        await p.waitForTimeout(350); // Judge destination layout after the 220ms tab transition.
        const overflow = await p.evaluate(
          () =>
            [...document.querySelectorAll("body *")].filter((el) => {
              const r = el.getBoundingClientRect(),
                s = getComputedStyle(el);
              return r.width > 0 && r.left < -1 && s.position !== "absolute";
            }).length,
        );
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
          `${width}/${tab}: page overflow`,
        );
        await p.screenshot({
          path: `test-results/${width}-${tab.toLowerCase()}.png`,
        });
      }
      await p.getByRole("tab", { name: "Muscle", exact: true }).click();
      await p
        .getByRole("button", { name: "Back", exact: true })
        .first()
        .click();
      await p
        .getByRole("button", { name: "Open your profile", exact: true })
        .click();
      await p.waitForTimeout(350); // Wait for the modal fade before judging its final surface.
      await p.screenshot({ path: `test-results/${width}-profile.png` });
      await close(p);
      for (const [tab, action] of [
        ["Nutrition", "Calculate targets"],
        ["Training", "Suggest a routine"],
      ]) {
        await p.getByRole("tab", { name: tab, exact: true }).click();
        await p.getByRole("button", { name: action, exact: true }).click();
        await p.getByRole("heading", { name: action, exact: true }).waitFor();
        await p.waitForTimeout(350); // The editor uses a native-driven entrance animation.
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
        );
        await p.screenshot({
          path: `test-results/${width}-${tab.toLowerCase()}-editor.png`,
          animations: "disabled",
        });
        await close(p);
      }
      await ctx.close();
    }
    assert.deepEqual(errors, []);
    console.log(
      "Browser flows passed: manual and suggested routines, session logging, meal edits, manual and calculated targets, sleep, calendar, exercise motion, profile, and four responsive widths.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
