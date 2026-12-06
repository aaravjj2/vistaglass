// node .vgtools/peek.cjs in.png [name] -> agent-dev-client/build/atelier-assets/<name>.jpg (temporary preview)
const sharp = require("../agent-dev-server/node_modules/sharp");
const [src, name = "08e-check"] = process.argv.slice(2);
sharp(src).jpeg({ quality: 84 }).toFile(`agent-dev-client/build/atelier-assets/${name}.jpg`).then(() => console.log("peek", name));
