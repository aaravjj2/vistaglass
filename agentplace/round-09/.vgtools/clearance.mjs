// Camera-path clearance against the pavilion GLB: samples the guided walk (same curve as the viewer)
// from each exterior view into the nave and back, plus the nave orbit shell, and reports the closest
// approach to any triangle. node .vgtools/clearance.mjs <glb>
import { createRequire } from "node:module";
const require = createRequire("/opt/agentplace/agent/agent-dev-server/node_modules/.vgcache/gt/package.json");
const THREE = await import("/opt/agentplace/agent/agent-dev-client/node_modules/three/build/three.module.js");
const { NodeIO } = require("@gltf-transform/core");
const { ALL_EXTENSIONS } = require("@gltf-transform/extensions");
const draco3d = require("draco3dgltf");

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "draco3d.decoder": await draco3d.createDecoderModule() });
const doc = await io.read(process.argv[2]);
const tris = [];
const names = [];
for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute("POSITION");
    const idx = prim.getIndices();
    const n = idx ? idx.getCount() : pos.getCount();
    const a = [0, 0, 0];
    for (let i = 0; i < n; i += 3) {
      const t = [];
      for (let k = 0; k < 3; k += 1) {
        pos.getElement(idx ? idx.getScalar(i + k) : i + k, a);
        t.push(a[0], a[1], a[2]);
      }
      tris.push(t);
      names.push(mesh.getName());
    }
  }
}
const box = tris.map((t) => [Math.min(t[0], t[3], t[6]), Math.max(t[0], t[3], t[6]), Math.min(t[1], t[4], t[7]), Math.max(t[1], t[4], t[7]), Math.min(t[2], t[5], t[8]), Math.max(t[2], t[5], t[8])]);

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Vector3();
const tri = new THREE.Triangle();
function nearest(p, radius) {
  let best = radius;
  let who = "";
  for (let i = 0; i < tris.length; i += 1) {
    const b = box[i];
    if (p.x < b[0] - best || p.x > b[1] + best || p.y < b[2] - best || p.y > b[3] + best || p.z < b[4] - best || p.z > b[5] + best) continue;
    const t = tris[i];
    tri.set(A.set(t[0], t[1], t[2]), B.set(t[3], t[4], t[5]), C.set(t[6], t[7], t[8]));
    tri.closestPointToPoint(p, Q);
    const d = Q.distanceTo(p);
    if (d < best) {
      best = d;
      who = names[i];
    }
  }
  return [best, who];
}

const FLOOR = 0.56;
const EYE = FLOOR + 1.76;
const DAIS_TOP = 1.01;
const VIEWS = {
  approach: { position: new THREE.Vector3(21, 4.2, 27.5), target: new THREE.Vector3(0, 3.3, -1.5) },
  roof: { position: new THREE.Vector3(-18.5, 17.5, -21), target: new THREE.Vector3(0, 3.8, -1) },
  nave: { position: new THREE.Vector3(0.35, EYE, -8.25), target: new THREE.Vector3(0, EYE - 0.18, -1.6) },
  altar: { position: new THREE.Vector3(0, DAIS_TOP + 1.72, 6.45), target: new THREE.Vector3(0, FLOOR + 2.4, 0.5) },
};
const AISLE_WALK = [new THREE.Vector3(0, EYE, -2), new THREE.Vector3(0, 2.6, 3.6)];
const ENTRY_WALK = [new THREE.Vector3(0, 2.05, -19.5), new THREE.Vector3(0, 2.2, -15.6), new THREE.Vector3(0, EYE, -11.3)];
function approachChain(from) {
  const side = from.x < 0 ? -1 : 1;
  if (from.z < -5) return [new THREE.Vector3(side * 9, 6, -31), new THREE.Vector3(0, 2.3, -27)];
  return [new THREE.Vector3(side * 16, 3.6, 2), new THREE.Vector3(side * 12, 3.1, -17), new THREE.Vector3(side * 6.5, 2.6, -26), new THREE.Vector3(side * 0.8, 2.2, -24)];
}
function pose(view, scale) {
  const base = VIEWS[view];
  const offset = base.position.clone().sub(base.target).multiplyScalar(scale);
  return base.target.clone().add(offset);
}
const results = [];
for (const [label, exterior] of process.env.SKIPWALK ? [] : [["approach", pose("approach", 1)], ["approach-mobile", pose("approach", 1.5)], ["roof", pose("roof", 1)], ["roof-mobile", pose("roof", 1.5)], ["mirrored-approach", new THREE.Vector3(-21, 4.2, 27.5)]]) {
  const points = [exterior, ...approachChain(exterior), ...ENTRY_WALK, VIEWS.nave.position.clone(), ...(process.env.ALTAR ? [...AISLE_WALK, VIEWS.altar.position.clone()] : [])];
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.5);
  let worst = [9, "", null];
  const p = new THREE.Vector3();
  for (let i = 0; i <= 600; i += 1) {
    curve.getPointAt(i / 600, p);
    const [d, who] = nearest(p, worst[0]);
    if (d < worst[0]) worst = [d, who, p.toArray().map((v) => +v.toFixed(2))];
  }
  results.push({ path: label, minClearance: +worst[0].toFixed(3), nearest: worst[1], at: worst[2] });
}
// Nave orbit shell: max/min radius around the nave target across the allowed azimuth and polar range.
{
  const target = VIEWS.nave.target;
  let worst = [9, "", null];
  for (const r of (process.env.RADII || "2.2,4,6.65,7.2").split(",").map(Number)) {
    for (let a = -0.62; a <= 0.62001; a += 0.124) {
      for (let pol = 1.18; pol <= Number(process.env.MAXPOL || 1.78) + 1e-6; pol += 0.04) {
        const p = new THREE.Vector3().setFromSphericalCoords(r, pol, Math.PI + a).add(target);
        const [d, who] = nearest(p, worst[0]);
        if (d < worst[0]) worst = [d, who, p.toArray().map((v) => +v.toFixed(2))];
      }
    }
  }
  results.push({ path: "nave-orbit-shell", minClearance: +worst[0].toFixed(3), nearest: worst[1], at: worst[2] });
}
// Altar inspection orbit shell and the indoor aisle walk between the two interior views.
{
  const target = VIEWS.altar.target;
  let worst = [9, "", null];
  for (const r of (process.env.ARADII || "2.2,4,5.51,6").split(",").map(Number)) {
    for (let a = -0.62; a <= 0.62001; a += 0.062) {
      for (let pol = Number(process.env.APMIN || 1.15); pol <= Number(process.env.APMAX || 1.78) + 1e-6; pol += 0.035) {
        const p = new THREE.Vector3().setFromSphericalCoords(r, pol, a).add(target);
        const [d, who] = nearest(p, worst[0]);
        if (d < worst[0]) worst = [d, who, p.toArray().map((v) => +v.toFixed(2))];
      }
    }
  }
  results.push({ path: "altar-orbit-shell", minClearance: +worst[0].toFixed(3), nearest: worst[1], at: worst[2] });
  const curve = new THREE.CatmullRomCurve3([VIEWS.nave.position.clone(), ...AISLE_WALK, VIEWS.altar.position.clone()], false, "centripetal", 0.5);
  worst = [9, "", null];
  const p = new THREE.Vector3();
  for (let i = 0; i <= 400; i += 1) {
    curve.getPointAt(i / 400, p);
    const [d, who] = nearest(p, worst[0]);
    if (d < worst[0]) worst = [d, who, p.toArray().map((v) => +v.toFixed(2))];
  }
  results.push({ path: "nave-to-altar", minClearance: +worst[0].toFixed(3), nearest: worst[1], at: worst[2] });
}
console.log(JSON.stringify({ triangles: tris.length, results }, null, 1));
