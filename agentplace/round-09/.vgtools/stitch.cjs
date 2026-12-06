// node .vgtools/stitch.cjs out.png N — joins out.png.band0..N-1.png top to bottom.
const sharp = require("../agent-dev-server/node_modules/sharp");
const fs = require("fs");
const [out, n] = [process.argv[2], Number(process.argv[3])];
(async () => {
  const bands = [];
  let width = 0;
  let height = 0;
  for (let i = 0; i < n; i += 1) {
    const file = `${out}.band${i}.png`;
    const meta = await sharp(file).metadata();
    bands.push({ file, top: height });
    width = meta.width;
    height += meta.height;
  }
  await sharp({ create: { width, height, channels: 3, background: "#000" } })
    .composite(bands.map((b) => ({ input: b.file, left: 0, top: b.top })))
    .png()
    .toFile(out);
  bands.forEach((b) => fs.unlinkSync(b.file));
  console.log("stitched", out, width, height);
})();
