const { chromium, expect } = require("@playwright/test");
const assert = require("node:assert/strict");
const url = process.env.FF_MOTION_TEST_URL || "http://localhost:4204";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const guides = [
  "Standing dumbbell curl",
  "Bodyweight squat",
  "Push-up",
  "Floor glute bridge",
  "Dumbbell floor press",
  "Seated shoulder press",
];

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        reducedMotion,
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(url, { waitUntil: "networkidle" });
      await page.getByRole("tab", { name: "Muscle", exact: true }).click();
      for (const name of guides) {
        await page
          .getByRole("textbox", { name: "Search exercises", exact: true })
          .fill(name);
        await button(page, `Learn ${name}`).click();
        if (name === "Push-up") await button(page, "Muscle view").click();
        const sketch = page.locator(
          `svg[aria-label="${name} anatomical demonstration"]`,
        );
        const limb =
          name === "Standing dumbbell curl" ||
          name === "Dumbbell floor press" ||
          name === "Seated shoulder press"
            ? sketch.locator('use[data-testid="anatomy-moving-forearm"]')
            : sketch.locator('use[data-testid="anatomy-moving-torso"]');
        if (reducedMotion === "reduce") {
          await expect(button(page, "Play")).toBeVisible();
          const still = await limb.getAttribute("transform");
          await page.waitForTimeout(160);
          assert.equal(await limb.getAttribute("transform"), still);
          await button(page, "Play").click();
        }
        await expect(button(page, "Pause")).toBeVisible();
        await expect(button(page, "Next position")).toHaveCount(0);
        const start = await limb.getAttribute("transform");
        await expect.poll(() => limb.getAttribute("transform")).not.toBe(start);
        assert.ok(
          (await sketch.locator('defs path[fill$="-target)"]').count()) > 0,
          "Anatomical target regions must be highlighted",
        );
        if (name === guides[0]) {
          const positions = await limb.evaluate(
            (element) =>
              new Promise((resolve) => {
                const values = [];
                const began = performance.now();
                function sample() {
                  const matrix = element
                    .getAttribute("transform")
                    .slice(7, -1)
                    .split(" ")
                    .map(Number);
                  values.push(matrix[3] / Math.hypot(matrix[2], matrix[3]));
                  if (performance.now() - began >= 8300) resolve(values);
                  else setTimeout(sample, 40);
                }
                sample();
              }),
          );
          assert.ok(
            new Set(positions.map((value) => Math.round(value * 100))).size >
              40,
            "The movement needs intermediate positions.",
          );
          const passes = (predicate) =>
            positions.reduce(
              (count, value, index) =>
                count +
                (predicate(value) &&
                (index === 0 || !predicate(positions[index - 1]))
                  ? 1
                  : 0),
              0,
            );
          assert.ok(
            passes((value) => value < -0.7) >= 2,
            "The curl must return to the top on a second repetition.",
          );
          assert.ok(
            passes((value) => value > 0.85) >= 2,
            "The curl must return to the bottom on a second repetition.",
          );
        }
        await button(page, "Pause").click();
        await page.waitForTimeout(100);
        const paused = await limb.getAttribute("transform");
        await page.waitForTimeout(220);
        assert.equal(await limb.getAttribute("transform"), paused);
        await button(page, "Play").click();
        await expect
          .poll(() => limb.getAttribute("transform"))
          .not.toBe(paused);
        await button(page, "Pause").click();
        if (reducedMotion === "no-preference") {
          await page.screenshot({
            path: `test-results/motion-${name.toLowerCase().replaceAll(" ", "-")}.png`,
          });
        }
        await button(page, "Close window").click();
      }
      assert.deepEqual(errors, []);
      console.log(
        `${reducedMotion}: all six demonstrations repeat, pause and resume. Two full repetitions verified.`,
      );
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
