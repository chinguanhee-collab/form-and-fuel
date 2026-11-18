const { chromium } = require("@playwright/test");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    timezoneId: "Asia/Singapore",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:4185", {
    waitUntil: "networkidle",
    timeout: 120000,
  });
  await page
    .getByRole("tab", { name: "Today", exact: true })
    .waitFor({ timeout: 120000 });
  fs.mkdirSync("test-results", { recursive: true });
  await page.screenshot({
    path: "test-results/phone-initial.png",
    fullPage: true,
  });
  console.log((await page.locator("body").innerText()).slice(0, 5500));
  console.log("PAGE_ERRORS", errors);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
