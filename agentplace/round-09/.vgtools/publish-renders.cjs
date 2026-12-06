// Copy the round 09 Cycles renders to static + build atelier-assets as JPEG deliverables.
const sharp = require("../agent-dev-server/node_modules/sharp");
const fs = require("fs");
const R = "agent-dev-server/node_modules/.vgcache/r09";
const pairs = [
  [`${R}/ext-day.png`, "09-render-exterior-day.jpg"],
  [`${R}/ext-dusk.png`, "09-render-exterior-blue-hour.jpg"],
  [`${R}/int-ceremony.png`, "09-render-interior-ceremony.jpg"],
  [`${R}/int-roof.png`, "09-render-roof-structure.jpg"],
  [`${R}/cutaway.png`, "09-render-cutaway.jpg"],
  [`${R}/glb-rt.png`, "09-glb-roundtrip-three-quarter.jpg"],
];
(async () => {
  for (const [src, name] of pairs) {
    if (!fs.existsSync(src)) { console.log("missing", src); continue; }
    for (const dir of ["agent-dev-client/static/atelier-assets", "agent-dev-client/build/atelier-assets"]) {
      await sharp(src).jpeg({ quality: 86, mozjpeg: true }).toFile(`${dir}/${name}`);
    }
    console.log(name, fs.statSync(`agent-dev-client/static/atelier-assets/${name}`).size);
  }
})();
