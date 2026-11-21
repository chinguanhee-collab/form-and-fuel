const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs");
const url = process.env.FF_TEST_URL || "http://localhost:4205";
const baseline = process.env.FF_MOTION_BASELINE === "1";
const prefix = baseline ? "baseline" : "after";
async function trace(client, page) {
  await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await client.send("Tracing.start", {
    categories:
      "devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline.frame",
    transferMode: "ReturnAsStream",
  });
  const result = await page.evaluate(async () => {
    const gaps = [];
    let frame,
      running = true,
      last = performance.now();
    function tick(now) {
      gaps.push(now - last);
      last = now;
      if (running) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    const tabs = [...document.querySelectorAll("[role=tab]")];
    performance.mark("rapid-navigation-start");
    for (let i = 0; i < 15; i++) {
      tabs[(i + 1) % tabs.length].click();
      await new Promise((r) => setTimeout(r, 45));
    }
    await new Promise((r) => setTimeout(r, 600));
    performance.mark("rapid-navigation-end");
    running = false;
    cancelAnimationFrame(frame);
    return {
      path: location.pathname,
      selected: [
        ...document.querySelectorAll("[role=tab][aria-selected=true]"),
      ].map((e) => e.getAttribute("aria-label")),
      frames: gaps.length,
      maxFrameGapMs: Math.round(Math.max(...gaps)),
      gapsOver32ms: gaps.filter((x) => x > 32).length,
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  const complete = new Promise((resolve) =>
    client.once("Tracing.tracingComplete", resolve),
  );
  await client.send("Tracing.end");
  const { stream } = await complete;
  let data = "";
  for (;;) {
    const chunk = await client.send("IO.read", { handle: stream });
    data += chunk.data;
    if (chunk.eof) break;
  }
  await client.send("IO.close", { handle: stream });
  fs.mkdirSync(".artifacts", { recursive: true });
  fs.writeFileSync(`.artifacts/navigation-motion-${prefix}-trace.json`, data);
  fs.writeFileSync(
    `.artifacts/navigation-motion-${prefix}.json`,
    JSON.stringify(result, null, 2),
  );
  await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  expect(result.path).toBe("/");
  expect(result.selected).toEqual(["Today"]);
  expect(result.overflow).toBe(false);
  return result;
}
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 1000 },
      reducedMotion: "no-preference",
    });
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url, { waitUntil: "networkidle" });
    const result =
      process.env.FF_MOTION_SKIP_TRACE === "1"
        ? {}
        : await trace(await context.newCDPSession(page), page);
    if (!baseline) {
      const nav = page.getByRole("tab", { name: "Training", exact: true });
      const navContent = nav.locator('[data-nav-content]');
      await nav.hover(); await page.waitForTimeout(180);
      expect(await navContent.evaluate(e => getComputedStyle(e).transform)).toBe('matrix(1.015, 0, 0, 1.015, 0, 0)');
      await page.mouse.down(); await page.waitForTimeout(130);
      expect(await navContent.evaluate(e => getComputedStyle(e).transform)).toBe('matrix(0.97, 0, 0, 0.97, 0, 0)');
      await page.mouse.up(); await page.waitForTimeout(180);
      expect(await navContent.evaluate(e => getComputedStyle(e).transform)).toBe('matrix(1.015, 0, 0, 1.015, 0, 0)');
      await page.mouse.move(0, 0); await page.waitForTimeout(180);
      expect(await navContent.evaluate(e => getComputedStyle(e).transform)).toBe('matrix(1, 0, 0, 1, 0, 0)');
      await page.getByRole("tab", { name: "Muscle", exact: true }).click();
      const scene = page.getByTestId("screen-scene-Muscle");
      await expect(scene).toBeVisible();
      await scene.evaluate((e) => {
        e.dataset.preservationMarker = "kept";
      });
      await page
        .getByRole("button", { name: "Back", exact: true })
        .first()
        .click();
      const scroller = scene.locator('[data-testid="scene-scroll-Muscle"]');
      await scroller.evaluate((e) => {
        e.scrollTop = 150;
      });
      const scroll = await scroller.evaluate((e) => e.scrollTop);
      await page.getByRole("tab", { name: "Progress", exact: true }).click();
      await page.getByRole("tab", { name: "Muscle", exact: true }).click();
      await expect(scene).toHaveAttribute("data-preservation-marker", "kept");
      await expect(
        page.getByRole("button", { name: "Back", exact: true }).first(),
      ).toHaveAttribute("aria-pressed", "true");
      expect(await scroller.evaluate((e) => e.scrollTop)).toBe(scroll);
      await page.waitForTimeout(250);
      expect(
        await scene.evaluate((e) => ({
          opacity: getComputedStyle(e).opacity,
          transform: getComputedStyle(e).transform,
        })),
      ).toEqual({ opacity: "1", transform: "none" });
      for (const width of [390, 1151]) {
        await page.setViewportSize({ width, height: 900 });
        for (const name of ["Nutrition", "Training"]) {
          const tab = page.getByRole("tab", { name, exact: true });
          await tab.click();
          await expect.poll(async () => {
            const item = await tab.boundingBox();
            const marker = await page.locator("[data-nav-highlight]").boundingBox();
            return Math.max(...["x","y","width","height"].map(key => Math.abs(item[key] - marker[key])));
          }).toBeLessThan(2);
        }
      }
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.getByRole("tab", { name: "Today", exact: true }).click();
      expect(
        await page.evaluate(
          () =>
            document.getAnimations().filter((a) => a.playState === "running")
              .length,
        ),
      ).toBe(0);
    }
    expect(errors).toEqual([]);
    await context.close();
    console.log(JSON.stringify({ mode: prefix, ...result }));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
