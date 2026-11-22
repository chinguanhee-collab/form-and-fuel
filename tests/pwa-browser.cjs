const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs");
const url = process.env.FF_TEST_URL || "http://localhost:4203";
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
    for (const width of [390, 768, 1440]) {
      const context = await browser.newContext({
        viewport: { width, height: 1000 },
        timezoneId: "Asia/Singapore",
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(url, { waitUntil: "networkidle" });
      await expect(
        page.getByRole("tab", { name: "Today", exact: true }),
      ).toBeVisible();
      const manifest = await page.evaluate(async () => {
        const link = document.querySelector('link[rel="manifest"]');
        return (await fetch(link.href)).json();
      });
      expect(manifest.display).toBe("standalone");
      expect(manifest.icons.map((icon) => icon.sizes)).toEqual([
        "192x192",
        "512x512",
      ]);
      await page.evaluate(async () => {
        await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((_, reject) =>
            setTimeout(
              () => reject(Error("Service worker did not activate")),
              15000,
            ),
          ),
        ]);
        if (!navigator.serviceWorker.controller)
          await new Promise((resolve) =>
            navigator.serviceWorker.addEventListener(
              "controllerchange",
              resolve,
              { once: true },
            ),
          );
      });
      await expect
        .poll(() =>
          page.evaluate(async () => {
            const key = (await caches.keys()).find((k) =>
              k.startsWith("form-fuel-shell-"),
            );
            return (await (await caches.open(key)).keys()).length;
          }),
        )
        .toBeGreaterThan(20);
      const poster = await page.evaluate(async () => {
        const key = (await caches.keys()).find((key) =>
          key.startsWith("form-fuel-shell-"),
        );
        const cache = await caches.open(key);
        const request = (await cache.keys()).find(
          (request) =>
            request.url.includes("pushup-poster") && /\.jpg$/.test(request.url),
        );
        return request?.url;
      });
      expect(poster).toBeTruthy();
      await page
        .getByRole("button", { name: "Open your profile", exact: true })
        .click();
      await expect(
        page.getByRole("button", { name: "Connections", exact: true }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Connections", exact: true }).click();
      await expect(
        page.getByText("Install Form & Fuel", { exact: true }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Close window", exact: true })
        .click();
      await context.setOffline(true);
      expect(
        await page.evaluate(
          async (url) => (await (await fetch(url)).arrayBuffer()).byteLength,
          poster,
        ),
      ).toBeGreaterThan(20000);
      for (const route of [
        "/training",
        "/muscle",
        "/nutrition",
        "/progress",
        "/",
      ]) {
        await page.goto(url + route, { waitUntil: "load" });
        await expect(
          page.getByRole("tab", { name: "Today", exact: true }),
        ).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
      await page
        .getByRole("button", { name: "Open your profile", exact: true })
        .click();
      await page.getByRole("button", { name: "Connections", exact: true }).click();
      await expect(page.getByText(/You’re offline/)).toBeVisible();
      fs.mkdirSync(".qa/pwa-review", { recursive: true });
      await page.waitForTimeout(400);
      await page.screenshot({ path: `.qa/pwa-review/${width}.png` });
      expect(errors).toEqual([]);
      await context.close();
    }
    console.log(
      "PWA manifest, app installation panel, cached routes and offline UI passed at 390/768/1440px.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
