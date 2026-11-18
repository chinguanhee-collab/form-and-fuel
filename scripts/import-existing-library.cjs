// Copies only our existing educational text and original vector geometry. No external photos.
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const root = path.resolve(
  __dirname,
  "../../form-and-fuel/dist/capital-dashboard",
);
const ctx = vm.createContext({});
vm.runInContext(
  fs.readFileSync(path.join(root, "exercise-data.js"), "utf8") +
    ";this.library={exercises:EXERCISES,muscles:MUSCLES}",
  ctx,
);
vm.runInContext(
  fs.readFileSync(path.join(root, "anatomy-line-map.js"), "utf8") +
    ";this.map=AnatomyMap",
  ctx,
);
const anatomy = {};
for (const side of ["front", "back"]) {
  const html = ctx.map.create("", side);
  const regions = [
    ...html.matchAll(
      /<g class="muscle-shape[^>]*?data-muscle="([^"]+)"[^>]*>[\s\S]*?<path class="region-fill" d="([^"]+)"/g,
    ),
  ].map((m) => ({
    muscle: m[1],
    d: m[2],
    mirror: m[0].includes("translate(340"),
  }));
  const base = html.match(/<g class="anatomy-base"><path d="([^"]+)"/)[1];
  const head = html.match(/<g class="anatomy-head"><path d="([^"]+)"/)[1];
  const detail = html.match(
    /<g class="anatomy-detail"[^>]*><path d="([^"]+)"/,
  )[1];
  anatomy[side] = { base, head, detail, regions };
}
fs.mkdirSync(path.resolve(__dirname, "../src/data"), { recursive: true });
fs.writeFileSync(
  path.resolve(__dirname, "../src/data/existing-library.json"),
  JSON.stringify({ ...ctx.library, anatomy }, null, 2) + "\n",
);
console.log(
  "Imported original text and geometry:",
  Object.keys(ctx.library.exercises).length,
  "exercises;",
  Object.keys(ctx.library.muscles).length,
  "muscle groups.",
);
