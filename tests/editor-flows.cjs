const { chromium, expect } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");

const KEY = "form-fuel-mobile-preview-v1";
const root = path.resolve(process.env.FF_EDITOR_DIST || "dist");
const now = Date.now();
const parts = Object.fromEntries(
  new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Singapore",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(now)
    .map((p) => [p.type, p.value]),
);
const day = `${parts.year}-${parts.month}-${parts.day}`;
const seed = {
  schema: 1,
  sample: false,
  profile: {
    name: "Editor QA",
    birthDate: "2007-06-01",
    heightCm: 179,
    weightKg: 60,
    goal: "Gain strength",
  },
  targets: {},
  dishes: [],
  recovery: {},
  favourites: [],
  meals: [
    {
      id: "meal",
      date: day,
      name: "Seed meal",
      calories: 500,
      protein: 25,
      carbs: 50,
      fat: 15,
    },
  ],
  routines: [
    {
      id: "routine",
      name: "QA workout",
      exerciseIds: ["dbCurl", "frontPlank"],
      weekdays: [1],
    },
  ],
  sessions: [
    {
      id: "session",
      routineId: "routine",
      name: "QA workout",
      date: day,
      startedAt: now - 60000,
      completedAt: null,
      sets: [
        {
          id: "curl1",
          exerciseId: "dbCurl",
          reps: 8,
          weightKg: 0,
          complete: false,
        },
        {
          id: "curl2",
          exerciseId: "dbCurl",
          reps: 8,
          weightKg: 0,
          complete: false,
        },
        {
          id: "hold",
          exerciseId: "frontPlank",
          reps: 0,
          weightKg: 0,
          durationSeconds: 20,
          complete: false,
        },
      ],
    },
  ],
};
const server = http.createServer((req, res) => {
  let file = path.resolve(
    root,
    "." + new URL(req.url, "http://localhost").pathname,
  );
  if (!file.startsWith(root + path.sep) && file !== root) {
    res.writeHead(403);
    return res.end();
  }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory())
    file = path.join(file, "index.html");
  if (!fs.existsSync(file) && !path.extname(file))
    file = path.join(root, "index.html");
  if (!fs.existsSync(file)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    {
      ".js": "application/javascript",
      ".html": "text/html",
      ".ttf": "font/ttf",
      ".css": "text/css",
    }[path.extname(file)] || "application/octet-stream",
  );
  fs.createReadStream(file).pipe(res);
});
async function saved(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
}
async function waitFor(page, check) {
  await expect
    .poll(async () => check(await saved(page)), { timeout: 15000 })
    .toBe(true);
}
const button = (p, name) => p.getByRole("button", { name, exact: true });
const field = (p, name) => p.getByRole("textbox", { name, exact: true });
async function choose(p, payload) {
  const file = p.waitForEvent("filechooser");
  await button(p, "Restore from a backup").click();
  await (await file).setFiles(payload);
}

(async () => {
  await new Promise((resolve) => server.listen(4186, "127.0.0.1", resolve));
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      timezoneId: "Asia/Singapore",
    });
    await context.addInitScript(
      ({ key, value }) => {
        if (!localStorage.getItem(key))
          localStorage.setItem(key, JSON.stringify(value));
      },
      { key: KEY, value: seed },
    );
    const p = await context.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(15000);
    await p.goto("http://localhost:4186", {
      waitUntil: "networkidle",
      timeout: 90000,
    });
    await button(p, "Log a meal").click();
    await field(p, "Dish name").fill("Unfinished draft");
    await button(p, "Close window").click();
    await button(p, "Keep editing").click();
    await expect(field(p, "Dish name")).toHaveValue("Unfinished draft");
    await button(p, "Close window").click();
    await button(p, "Discard changes & leave").click();
    assert.equal((await saved(p)).meals.length, 1);
    console.log("Meal close guard preserves and discards the right draft");

    await p.getByRole("tab", { name: "Training", exact: true }).click();
    await button(p, "Edit").click();
    await button(p, "Move Standing dumbbell curl down").click();
    await button(p, "Save routine").click();
    await waitFor(p, (s) => s.routines[0].exerciseIds[0] === "frontPlank");
    console.log("Routine reordering persisted");

    await button(p, "Resume workout").click();
    await field(p, "Weight (kg)").fill("12.5");
    await waitFor(p, (s) => s.sessions[0].sets[0].weightKg === 12.5);
    await field(p, "Reps").first().fill("");
    await button(p, "Complete set").click();
    await expect(
      p.getByText(/Repetitions: enter a whole number/),
    ).toBeVisible();
    await button(p, "Close window").click();
    await button(p, "Keep editing").click();
    await expect(field(p, "Reps").first()).toHaveValue("");
    await field(p, "Reps").first().fill("10");
    await button(p, "Complete set").click();
    await waitFor(
      p,
      (s) => s.sessions[0].sets[0].complete && !!s.sessions[0].restUntil,
    );
    const deadline = (await saved(p)).sessions[0].restUntil;
    assert.equal((await saved(p)).sessions[0].restUntil, deadline);
    await button(p, "Workout options").click();
    await button(p, "Save & close").click();
    await button(p, "Resume workout").click();
    assert.equal((await saved(p)).sessions[0].restUntil, deadline);
    await button(p, "Workout options").click();
    await button(p, "Add set to Standing dumbbell curl").click();
    await waitFor(p, (s) => s.sessions[0].sets.length === 4);
    await button(p, "Remove pending set 2 of Standing dumbbell curl").click();
    await button(p, "Confirm remove set").click();
    await waitFor(p, (s) => s.sessions[0].sets.length === 3);
    await button(p, "Hide workout options").click();
    await button(p, "Skip rest").click();
    await button(p, "Start next").click();
    await field(p, "Weight (kg)").fill("15");
    await button(p, "Complete set").click();
    await button(p, "Skip rest").click();
    await button(p, "Start next").click();
    await field(p, "Seconds").fill("35");
    await button(p, "Complete set").click();
    await waitFor(
      p,
      (s) =>
        s.sessions[0].sets.find((x) => x.id === "hold").durationSeconds === 35,
    );
    await button(p, "Finish workout").click();
    await waitFor(
      p,
      (s) => !!s.sessions[0].completedAt && s.sessions[0].restUntil === null,
    );
    console.log(
      "Focused set inputs, invalid drafts, timer, add/remove and timed holds passed",
    );

    await p
      .getByRole("button")
      .filter({ has: p.getByText("QA workout", { exact: true }) })
      .last()
      .click();
    await button(p, "Correct this workout").click();
    await field(p, "kg").first().fill("22.5");
    await waitFor(p, (s) => s.sessions[0].sets[0].weightKg === 22.5);
    await button(p, "Done editing").click();
    await button(p, "Close workout").click();
    console.log("Completed workout corrections persisted");

    await button(p, "Open your profile").click();
    await button(p, "Backup & data").click();
    await choose(p, {
      name: "invalid.json",
      mimeType: "application/json",
      buffer: Buffer.from("{broken"),
    });
    await expect(p.getByText(/damaged app data/)).toBeVisible();
    assert.equal((await saved(p)).profile.name, "Editor QA");
    const replacement = {
      ...seed,
      profile: { ...seed.profile, name: "Restored profile" },
      meals: [],
      routines: [],
      sessions: [],
    };
    await choose(p, {
      name: "valid.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(replacement)),
    });
    await expect(p.getByText("Review backup", { exact: true })).toBeVisible();
    await expect(
      p.getByText("0 meals · 0 routines · 0 workouts", { exact: true }),
    ).toBeVisible();
    await button(p, "Confirm replace app records").click();
    await waitFor(
      p,
      (s) => s.profile.name === "Restored profile" && s.sessions.length === 0,
    );
    const original = await p.evaluate(
      (key) => JSON.parse(localStorage.getItem(key + ":before-restore")),
      KEY,
    );
    assert.equal(original.sessions[0].sets[0].weightKg, 22.5);
    await button(p, "Open your profile").click();
    await button(p, "Backup & data").click();
    await button(p, "Review previous restore backup").click();
    await button(p, "Confirm replace app records").click();
    await waitFor(
      p,
      (s) => s.profile.name === "Editor QA" && s.sessions.length === 1,
    );
    console.log(
      "Invalid backup refusal, restore review, safety snapshot and undo passed",
    );
    await expect.poll(() => errors).toEqual([]);
    await context.close();
    const broken = await browser.newContext({
      viewport: { width: 390, height: 844 },
      timezoneId: "Asia/Singapore",
    });
    const originalRaw = '{"schema":1,"truncated":';
    await broken.addInitScript(
      ({ key, raw }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
      },
      { key: KEY, raw: originalRaw },
    );
    const damaged = await broken.newPage();
    damaged.on("pageerror", (e) => errors.push(e.message));
    await damaged.goto("http://localhost:4186", { waitUntil: "networkidle" });
    await expect(
      damaged.getByText(
        "Saved data could not be opened. Retry to keep the original copy.",
        { exact: true },
      ),
    ).toBeVisible();
    await button(damaged, "Open your profile").click();
    await button(damaged, "Backup & data").click();
    await choose(damaged, {
      name: "repair.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(replacement)),
    });
    await button(damaged, "Confirm replace app records").click();
    await waitFor(damaged, (s) => s.profile.name === "Restored profile");
    const recoveredRaw = await damaged.evaluate(
      (key) => localStorage.getItem(key + ":before-restore"),
      KEY,
    );
    assert.equal(recoveredRaw, originalRaw);
    await expect(button(damaged, "Log a meal")).toBeVisible();
    await expect.poll(() => errors).toEqual([]);
    console.log(
      "Corrupt-storage recovery preserved original bytes and re-opened the app",
    );
    console.log("Focused editor browser QA passed at390px, no page errors");
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
  server.close();
});
