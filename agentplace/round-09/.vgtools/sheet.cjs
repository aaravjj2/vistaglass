// Build a labelled 2×2 contact sheet from four renders: node sheet.cjs out.jpg a.png b.png c.png d.png
const sharp = require("../agent-dev-server/node_modules/sharp");
const [out, ...files] = process.argv.slice(2); // 2 columns, any number of rows
const W = 960, H = 540;
(async () => {
  const tiles = await Promise.all(files.map(async (f, i) => {
    const img = await sharp(f).resize(W, H, { fit: "cover" }).toBuffer();
    return { input: img, left: (i % 2) * W, top: Math.floor(i / 2) * H };
  }));
  await sharp({ create: { width: W * 2, height: H * Math.ceil(files.length / 2), channels: 3, background: "#111" } })
    .composite(tiles).jpeg({ quality: 82 }).toFile(out);
  console.log("sheet", out);
})();
