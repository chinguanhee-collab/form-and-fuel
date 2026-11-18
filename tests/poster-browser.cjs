const { chromium, expect } = require("@playwright/test");
const url = process.env.FF_TEST_URL || "http://localhost:4205";
(async () => {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const context = await browser.newContext({
        viewport: { width: 390, height: 900 },
        serviceWorkers: "block",
      }),
      page = await context.newPage();
    await context.route("**/pushup-illustrated.*.mp4", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });
    await page.goto(url);
    await page.getByRole("tab", { name: "Muscle", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Search exercises", exact: true })
      .fill("Push-up");
    await page
      .getByRole("button", { name: "Learn Push-up", exact: true })
      .click();
    const poster = page.getByTestId("pushup-poster");
    await expect(poster).toBeVisible();
    await expect
      .poll(() =>
        poster.evaluate((e) => {
          const image = e.tagName === "IMG" ? e : e.querySelector("img");
          return image?.naturalWidth || 0;
        }),
      )
      .toBeGreaterThan(0);
    const before = await page.locator("video").boundingBox();
    await expect(poster).toHaveCount(0, { timeout: 15000 });
    const after = await page.locator("video").boundingBox();
    expect(after.width).toBe(before.width);
    expect(after.height).toBe(before.height);
    await context.close();
    console.log(
      "Existing-clip poster is visible during delayed video load, clears on first frame, and preserves video geometry.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
