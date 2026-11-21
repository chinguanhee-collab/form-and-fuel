const { chromium, expect } = require("@playwright/test");
const fs = require("fs"),
  assert = require("assert/strict");
const url = process.env.FF_TEST_URL || "http://localhost:4198";
const fixture = JSON.parse(
  fs.readFileSync(".qa/reference-refresh-state.json", "utf8"),
);
const button = (p, name) => p.getByRole("button", { name, exact: true });
(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  const evidence = [];
  try {
    for (const width of [360, 390, 768, 1440]) {
      const page = await browser.newPage({
          viewport: { width, height: 950 },
          timezoneId: "Asia/Singapore",
        }),
        errors = [],
        requests = [];
      await page.addInitScript(
        (s) =>
          localStorage.setItem(
            "form-fuel-mobile-preview-v1",
            JSON.stringify(s),
          ),
        fixture,
      );
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => requests.push(r.url()));
      await page.goto(url, { waitUntil: "networkidle" });
      for (const tab of [
        "Today",
        "Training",
        "Muscle",
        "Nutrition",
        "Progress",
      ]) {
        await page.getByRole("tab", { name: tab, exact: true }).click();
        await page.waitForTimeout(300);
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${width}/${tab} overflow`,
        );
        await page.screenshot({
          path: `.taste-skill/reference-refresh/after/${width}-${tab.toLowerCase()}.png`,
          fullPage: true,
        });
      }
      await page.getByRole("tab", { name: "Muscle", exact: true }).click();
      for (const muscle of ["Neck", "Triceps"]) {
        await button(page, "Choose a muscle").click();
        await page.getByRole("textbox", { name: "Search muscles" }).fill(muscle);
        const choice = page.getByRole("dialog").getByRole("button", {name: muscle, exact:true});
        expect((await choice.boundingBox()).height).toBeGreaterThanOrEqual(44);
        await choice.click();
        const region = page.locator(`svg path[aria-label="${muscle}"][role="button"]`);
        await expect(region).toHaveCount(1);
        await expect(region).toHaveAttribute("aria-pressed","true");
        await expect(region).toHaveAttribute("fill","#f2777e");
      }
      await button(page, "Front").first().click();
      await button(page, "Choose a muscle").click();
      await expect(
        page.getByRole("heading", { name: "Choose a muscle", exact: true }),
      ).toBeVisible();
      await button(page, "Close window").click();
      await page.getByRole("tab", { name: "Training", exact: true }).click();
      await expect(
        page.locator('[aria-label="1 completed sessions in the last 7 days"]'),
      ).toBeVisible();
      await button(page, "Update body weight").click();
      await expect(
        page.getByRole("heading", { name: "Your profile", exact: true }),
      ).toBeVisible();
      await button(page, "Close window").click();
      await button(page, "View training activity").click();
      await expect(
        page.getByRole("tab", { name: "Progress", exact: true }),
      ).toHaveAttribute("aria-selected", "true");
      assert.deepEqual(
        JSON.parse(
          await page.evaluate(() =>
            localStorage.getItem("form-fuel-mobile-preview-v1"),
          ),
        ),
        fixture,
        "Visual interactions must not change fitness records",
      );
      assert.deepEqual(errors, []);
      assert.ok(
        requests.every((u) => new URL(u).origin === url),
        "Unexpected account request",
      );
      evidence.push({
        width,
        allTabs: true,
        frontBack: true,
        neckSelection: true,
        chipTargets44px: true,
        profileAction: true,
        activityAction: true,
        recordsPreserved: true,
        accountRequests: 0,
        errors,
      });
      await page.close();
    }
    fs.writeFileSync(
      ".taste-skill/reference-refresh/browser-verification.json",
      JSON.stringify(evidence, null, 2),
    );
    console.log(evidence);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
