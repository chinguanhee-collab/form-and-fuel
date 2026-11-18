// Run against the local QA fixture adapter, never the shared phone preview.
const { chromium, expect } = require("@playwright/test");
const assert = require("node:assert/strict");
const key = "form-fuel-mobile-preview-v1";
const url = process.env.FF_HEALTH_FIXTURE_URL;
if (!url?.startsWith("http://localhost:")) throw Error("Set a local FF_HEALTH_FIXTURE_URL.");
const read = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
const button = (page, name) => page.getByRole("button", { name, exact: true });
(async () => {
  const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Singapore" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url, { waitUntil: "networkidle" });
    await button(page, "Connect your watch").click();
    await button(page, "Connect Health Connect").click();
    await button(page, "Use Google Health").click();
    await expect.poll(async () => (await read(page)).healthConnect?.syncedAt).toBeTruthy();
    const state = await read(page), day = Object.keys(state.healthConnect.days).sort().at(-1);
    assert.equal(state.healthConnect.days[day].sleep.value, 470);
    assert.equal(state.healthConnect.days[day].totalCalories.value, 2775);
    assert.equal(state.healthConnect.days[day].activeCalories.value, 700);
    assert.equal(Object.keys(state.recovery).length, 0);
    await button(page, "Close window").click();
    await expect(page.getByText("7 h 50 m", { exact: true }).filter({ visible: true })).toBeVisible();
    await button(page, "Log").click();
    await page.getByRole("textbox", { name: "Sleep hours", exact: true }).fill("7");
    await page.getByRole("textbox", { name: "Sleep minutes", exact: true }).fill("10");
    await page.getByRole("textbox", { name: "Total daily calories burned (kcal)", exact: true }).fill("3000");
    await button(page, "Save sleep & activity").click();
    await expect(page.getByText("7 h 10 m", { exact: true }).filter({ visible: true })).toBeVisible();
    await button(page, "Connect your watch").click();

    await page.evaluate(() => { window.__healthFixture.granted = []; });
    await button(page, "Sync now").click();
    await expect(page.getByText(/Health Connect access is off/)).toBeVisible();
    assert.equal((await read(page)).healthConnect.days[day].totalCalories.value, 2775);
    await page.evaluate(() => { window.__healthFixture.granted = ["sleep", "totalCalories", "activeCalories"]; });
    await button(page, "Connect Health Connect").click();
    await page.evaluate(() => { window.__healthFixture.empty = true; });
    await button(page, "Use Google Health").click();
    await expect.poll(async () => (await read(page)).healthConnect.days[day].sleep).toBeNull();
    assert.equal((await read(page)).recovery[day].sleepMinutes, 430);
    assert.equal((await read(page)).recovery[day].totalCalories, 3000);

    await page.evaluate(() => { window.__healthFixture.empty = false; window.__healthFixture.delay = 1800; });
    await button(page, "Sync now").click();
    await button(page, "Stop sync").click();
    await page.waitForTimeout(2000);
    assert.equal((await read(page)).healthConnect.days[day].sleep, null);
    assert.equal(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).enabled, `${key}:health-connect`), false);
    await button(page, "Remove imported health records").click();
    await button(page, "Remove imported records").click();
    await expect.poll(async () => (await read(page)).healthConnect).toBeUndefined();
    await button(page, "Close window").click();
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.evaluate(() => window.__healthFixture.reads), 0);
    assert.equal((await read(page)).recovery[day].sleepMinutes, 430);

    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
      await button(page, "Connect your watch").click();
      await page.waitForTimeout(350);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.screenshot({ path: `test-results/${width}-health-connection-fixture.png` });
      await button(page, "Close window").click();
    }
    assert.deepEqual(errors, []);
    console.log("Health UI fixture passed: connect, import, manual priority, permissions, upstream deletions, stop during sync, removal and restart.");
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
