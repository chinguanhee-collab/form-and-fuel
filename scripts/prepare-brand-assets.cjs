const { generateImageAsync, getPngInfo } = require("@expo/image-utils");
const fs = require("node:fs");
const path = require("node:path");

// Standard Expo asset conversion only: keep the supplied artwork and its
// lettering intact, contain it on black and preserve the original JPEG.
(async () => {
  const projectRoot = path.resolve(__dirname, "..");
  const directory = path.join(projectRoot, "assets/branding");
  const { source } = await generateImageAsync(
    { projectRoot, cacheType: "user-brand-logo-v1" },
    {
      src: path.join(directory, "form-fuel-source.jpg"),
      width: 1024,
      height: 1024,
      resizeMode: "contain",
      backgroundColor: "#000000",
      removeTransparency: true,
    },
  );
  const output = path.join(directory, "form-fuel-icon.png");
  fs.writeFileSync(output, source);
  const info = await getPngInfo(output);
  if (info.width !== 1024 || info.height !== 1024)
    throw Error("Icon must be square");
  console.log({ output, width: info.width, height: info.height });
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
