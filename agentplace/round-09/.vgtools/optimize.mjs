// Optimise the Blender GLB for the web and report what it contains.
// node .vgtools/optimize.mjs raw.glb out.glb report.json
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("/opt/agentplace/agent/agent-dev-server/node_modules/.vgcache/gt/package.json");
const { NodeIO } = require("@gltf-transform/core");
const { ALL_EXTENSIONS, KHRDracoMeshCompression } = require("@gltf-transform/extensions");
const { dedup, prune, weld, draco, getBounds } = require("@gltf-transform/functions");
const draco3d = require("draco3dgltf");

const [raw, out, reportPath] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "draco3d.encoder": await draco3d.createEncoderModule(),
  "draco3d.decoder": await draco3d.createDecoderModule(),
});
const doc = await io.read(raw);
await doc.transform(dedup(), weld(), prune());

const root = doc.getRoot();
const report = { meshes: [], totals: { meshes: 0, primitives: 0, triangles: 0, vertices: 0 }, issues: [] };
for (const mesh of root.listMeshes()) {
  let tris = 0;
  let verts = 0;
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute("POSITION");
    const nor = prim.getAttribute("NORMAL");
    const uv = prim.getAttribute("TEXCOORD_0");
    const idx = prim.getIndices();
    verts += pos.getCount();
    tris += (idx ? idx.getCount() : pos.getCount()) / 3;
    if (!nor) report.issues.push(`${mesh.getName()}: no normals`);
    if (!uv) report.issues.push(`${mesh.getName()}: no UVs`);
    if (nor) {
      const v = [0, 0, 0];
      let bad = 0;
      for (let i = 0; i < nor.getCount(); i += 1) {
        nor.getElement(i, v);
        const len = Math.hypot(v[0], v[1], v[2]);
        if (!(len > 0.9 && len < 1.1)) bad += 1;
      }
      if (bad) report.issues.push(`${mesh.getName()}: ${bad} non-unit normals`);
    }
    report.totals.primitives += 1;
  }
  report.totals.meshes += 1;
  report.totals.triangles += tris;
  report.totals.vertices += verts;
  report.meshes.push({ name: mesh.getName(), triangles: tris, material: mesh.listPrimitives()[0].getMaterial()?.getName() });
}
const scene = root.listScenes()[0];
const bounds = getBounds(scene);
report.bounds = { min: bounds.min.map((v) => +v.toFixed(3)), max: bounds.max.map((v) => +v.toFixed(3)) };
report.nodes = root.listNodes().map((n) => ({ name: n.getName(), t: n.getTranslation(), r: n.getRotation(), s: n.getScale() }))
  .filter((n) => n.t.some((v) => v !== 0) || n.s.some((v) => v !== 1) || n.r[3] !== 1);
report.materials = root.listMaterials().map((m) => ({
  name: m.getName(),
  color: m.getBaseColorFactor().map((v) => +v.toFixed(3)),
  metal: m.getMetallicFactor(),
  rough: m.getRoughnessFactor(),
  map: !!m.getBaseColorTexture(),
  normal: !!m.getNormalTexture(),
  emissive: m.getEmissiveFactor().some((v) => v > 0),
  ext: m.listExtensions().map((e) => e.extensionName),
}));
report.textures = root.listTextures().map((t) => ({ name: t.getName(), mime: t.getMimeType(), size: t.getSize(), bytes: t.getImage()?.byteLength }));

await doc.transform(draco({ method: "edgebreaker", quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeColor: 8, quantizeGeneric: 12 }));
await io.write(out, doc);
report.bytes = { raw: fs.statSync(raw).size, out: fs.statSync(out).size };
fs.writeFileSync(reportPath, JSON.stringify(report, null, 1));
console.log(JSON.stringify({ totals: report.totals, bounds: report.bounds, bytes: report.bytes, issues: report.issues.slice(0, 12), nodes: report.nodes.length, materials: report.materials.length, textures: report.textures.length }));
void KHRDracoMeshCompression;
