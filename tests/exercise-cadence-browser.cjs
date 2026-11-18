const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs");
const url = process.env.FF_EXERCISE_TEST_URL || "http://localhost:4205";
const names =
  process.env.FF_EXERCISE_SAMPLE_ALL === "1"
    ? [
        "Standing dumbbell curl",
        "Bodyweight squat",
        "Push-up",
        "Floor glute bridge",
        "Dumbbell floor press",
        "Seated shoulder press",
      ]
    : ["Standing dumbbell curl"];
(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    await page.addInitScript(() => {
      window.__exerciseCommits = 0;
      window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
        supportsFiber: true,
        inject: () => 1,
        onCommitFiberRoot: () => window.__exerciseCommits++,
        onCommitFiberUnmount: () => {},
      };
    });
    await page.goto(url, { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: "Muscle", exact: true }).click();
    const evidence = [];
    for (const name of names) {
      await page
        .getByRole("textbox", { name: "Search exercises", exact: true })
        .fill(name);
      await page
        .getByRole("button", { name: `Learn ${name}`, exact: true })
        .click();
      if (name === "Push-up")
        await page
          .getByRole("button", { name: "Muscle view", exact: true })
          .click();
      const moving = page.locator(
        [
          "Standing dumbbell curl",
          "Dumbbell floor press",
          "Seated shoulder press",
        ].includes(name)
          ? '[data-testid="anatomy-moving-forearm"]'
          : '[data-testid="anatomy-moving-torso"]',
      );
      await moving.waitFor();
      await page.waitForTimeout(200);
      const sample = await moving.evaluate(
        (el) =>
          new Promise((resolve) => {
            const changes = [],
              frames = [];
            let previous = el.getAttribute("transform"),
              start = performance.now(),
              commits = window.__exerciseCommits;
            function tick(time) {
              frames.push(time);
              const current = el.getAttribute("transform");
              if (current !== previous) {
                changes.push(time);
                previous = current;
              }
              if (time - start < 2500) requestAnimationFrame(tick);
              else {
                const gaps = changes
                  .slice(1)
                  .map((time, i) => time - changes[i]);
                resolve({
                  rafCallbacks: frames.length,
                  poseChanges: changes.length,
                  elapsedMs: time - start,
                  poseFps: (changes.length * 1000) / (time - start),
                  meanGapMs: gaps.reduce((a, b) => a + b, 0) / gaps.length,
                  maxGapMs: Math.max(...gaps),
                  reactCommits: window.__exerciseCommits - commits,
                });
              }
            }
            requestAnimationFrame(tick);
          }),
      );
      if (process.env.FF_EXPECT_SMOOTH === "1") {
        expect(sample.poseFps).toBeGreaterThan(45);
        expect(sample.poseFps).toBeLessThanOrEqual(62);
        expect(sample.reactCommits).toBe(0);
      }
      evidence.push({ exercise: name, ...sample });
      await page
        .getByRole("button", { name: "Close window", exact: true })
        .click();
    }
    if (process.env.FF_EXERCISE_CADENCE_ARTIFACT)
      fs.writeFileSync(
        process.env.FF_EXERCISE_CADENCE_ARTIFACT,
        JSON.stringify(evidence, null, 2),
      );
    console.log(JSON.stringify(evidence, null, 2));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
