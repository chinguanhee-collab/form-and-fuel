const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");
module.exports = defineConfig([
  expo,
  {
    ignores: [
      "dist/**",
      ".artifacts/**",
      ".taste-skill/**",
      "test-results/**",
      "tests/**",
      "scripts/**",
      "preview.cjs",
    ],
  },
]);
