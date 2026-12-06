// Procedural lakeside setting around the Blender-authored round 09 pavilion GLB: sky (blue hour or daylight), lake, lawn, trees,
// terrace, lantern walk and festoon lights, from the approved Vistaglass imagery (glass-chapel,
// glass-chapel-evening). The building itself — stone plinth and steps, corner piers, porch, roof,
// ceiling and the whole ceremony interior — is authored in the GLB. Concept staging only — nothing
// here represents a surveyed venue. Scene meters with grade at y = 0 (glass line x ±5.6, z ±9.0,
// nave floor at FLOOR, porch to z −14.05, lake steps to z 10.8).
import * as THREE from "three";
import { Water } from "three/examples/jsm/objects/Water.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface Tracker {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
  /** Emissive GLB materials, so the lighting mood can dim them by day. */
  emitters?: Set<THREE.MeshStandardMaterial>;
}

export interface Site {
  group: THREE.Group;
  /** Sky dome sized for PMREM capture (fits inside the default cube-camera far plane). */
  environmentScene: THREE.Scene;
  sunDirection: THREE.Vector3;
  /** The reflective lake, so other mirror passes can skip re-rendering it. */
  water: THREE.Object3D | null;
  update: (seconds: number, camera: THREE.Camera) => void;
  /** Switch the sky, lake and site lights between the blue-hour wedding and a clear afternoon. */
  setDaylight: (on: boolean) => void;
}

/** Sky palettes for the two lighting moods (the Blender Daylight and Blue-hour wedding setups). */
const SKY_PALETTES = {
  dusk: { zenith: "#0f1734", upper: "#243063", horizonCool: "#4f5683", horizonWarm: "#f29468", glowPink: "#c27891", cloud: "#3c3555", below: "#161925" },
  day: { zenith: "#2f63ad", upper: "#5f8fcf", horizonCool: "#b4c9e2", horizonWarm: "#f4e6cf", glowPink: "#e6d9cf", cloud: "#eef0f2", below: "#2f3a33" },
};
/** Afternoon sun, as in the Blender Daylight setup (from the south-east, about 40° up). */
export const DAY_SUN = new THREE.Vector3(0.56, 0.66, 0.5).normalize();

export const WATER_LEVEL = -0.32;
/** Reference height for placing site lights and labels relative to the pavilion's stone plinth. */
export const PLINTH = 0.42;
/** Finished nave floor: top of the marble floor in the pavilion GLB. */
export const FLOOR = 0.14 + PLINTH;
/** Lakeside edge of the limestone terrace; the water laps it as in the evening reference. */
export const TERRACE_FRONT = 12.6;
/** Shore crossing (lakeField = 0) for a given x. */
export function shoreZ(x: number) {
  return 12 - 0.32 * x + 3 * Math.sin(x * 0.075) + 1.6 * Math.sin(x * 0.19 + 1.3);
}
export const JETTY = { x: 6.5, start: TERRACE_FRONT + 0.15, end: shoreZ(6.5) + 9.5, width: 2.3, deck: 0.08 };
// Blue hour: the sun has just set behind the far ridge, left of the hero (Approach) view, leaving a
// pink-orange band on the horizon and a deep starry sky overhead (glass-chapel-evening reference).
const SUN = new THREE.Vector3(-0.97, -0.03, -0.22).normalize();
/**
 * Specimen trees beside the pavilion, uplit from the ground as in the evening reference: [x, z, scale].
 * Round 09: scaled to roughly 7–8 m so the 8 m pavilion stays the tallest, clearest form on the terrace.
 */
export const UPLIT_TREES: Array<[number, number, number]> = [
  [-11.2, 12.4, 1.0],
  [-16, 7, 1.15],
  [17.5, -3.5, 1.05],
];

function random(seed: number) {
  let value = seed;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smooth(edge0: number, edge1: number, x: number) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Positive over the lake, negative over land. The shore wraps the altar end (+z) and the +x side. */
export function lakeField(x: number, z: number) {
  return z - shoreZ(x);
}

export function groundHeight(x: number, z: number) {
  const q = lakeField(x, z);
  const site = smooth(15, 32, Math.hypot(x * 0.9, (z + 2) * 0.62));
  const roll = (0.38 * Math.sin(x * 0.11 + 0.6) * Math.cos(z * 0.09) + 0.24 * Math.sin(x * 0.031 - z * 0.05)) * site;
  const inland = 1 - smooth(-14, -2, q);
  const ridge = (8.5 * smooth(-40, -120, z) + 5 * smooth(-30, -110, x)) * (0.65 + 0.35 * Math.sin(x * 0.045 + 0.8)) * inland;
  return roll + ridge - 1.6 * smooth(-1.0, 3.5, q);
}

function track<T extends THREE.BufferGeometry>(tracker: Tracker, geometry: T) {
  tracker.geometries.add(geometry);
  return geometry;
}

function trackMaterial<T extends THREE.Material>(tracker: Tracker, material: T) {
  tracker.materials.add(material);
  return material;
}

function skyMaterial(tracker: Tracker) {
  const linear = (hex: string) => new THREE.Color(hex);
  return trackMaterial(
    tracker,
    new THREE.ShaderMaterial({
      name: "dusk-sky",
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        sunDir: { value: SUN.clone() },
        zenith: { value: linear("#0f1734") },
        upper: { value: linear("#243063") },
        horizonCool: { value: linear("#4f5683") },
        horizonWarm: { value: linear("#f29468") },
        glowPink: { value: linear("#c27891") },
        cloud: { value: linear("#3c3555") },
        below: { value: linear("#161925") },
        night: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 sunDir, zenith, upper, horizonCool, horizonWarm, glowPink, cloud, below;
        uniform float night;
        varying vec3 vDir;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec2 flatDir = normalize(d.xz + vec2(1e-5));
          float facing = max(dot(flatDir, normalize(sunDir.xz)), 0.0);
          // Deep blue overhead, lavender mid-sky, and a pink-orange afterglow hugging the horizon on the sunset side.
          vec3 col = mix(horizonCool, upper, smoothstep(0.0, 0.3, h));
          col = mix(col, zenith, smoothstep(0.25, 0.95, h));
          float warmth = pow(facing, 1.7) * (1.0 - smoothstep(0.0, 0.24, h));
          vec3 glow = mix(glowPink, horizonWarm, 1.0 - smoothstep(0.0, 0.08, h));
          col = mix(col, glow, warmth * 0.9);
          col = mix(col, below, smoothstep(0.0, 0.05, -h));
          // Thin cloud streaks low in the sky, lit pink toward the afterglow.
          float az = atan(d.z, d.x);
          float band = smoothstep(0.035, 0.09, h) * (1.0 - smoothstep(0.11, 0.24, h));
          band *= smoothstep(0.4, 0.95, 0.5 + 0.5 * sin(az * 5.0 + h * 52.0) * sin(az * 13.0 - 0.7));
          col = mix(col, mix(cloud, glowPink * 1.15, pow(facing, 2.2)), band * 0.5);
          float s = max(dot(d, sunDir), 0.0);
          col += horizonWarm * pow(s, 10.0) * 0.4 * (1.0 - smoothstep(-0.02, 0.2, h));
          // Stars, fading toward the afterglow and the horizon haze, denser along a faint galactic band.
          vec3 p = d * 330.0;
          vec3 cell = floor(p);
          float n = hash(cell);
          float galaxy = exp(-pow(dot(d, normalize(vec3(0.42, 0.55, 0.72))) / 0.16, 2.0));
          float threshold = 0.9972 - galaxy * 0.006;
          float star = step(threshold, n) * smoothstep(0.34, 0.06, length(fract(p) - 0.5));
          float sky = smoothstep(0.1, 0.45, h) * (1.0 - 0.75 * warmth) * night;
          col += vec3(0.95, 0.97, 1.0) * star * (0.35 + 1.4 * fract(n * 91.7)) * sky;
          col += vec3(0.11, 0.12, 0.2) * galaxy * sky * (0.5 + 0.5 * sin(az * 23.0 + h * 17.0));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
}

function waterNormals(tracker: Tracker) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  tracker.textures.add(texture);
  if (!context) return texture;
  const waves = [
    [3, 1, 0.0, 1.0],
    [1, 4, 1.3, 0.8],
    [5, -2, 2.1, 0.5],
    [-2, 7, 0.4, 0.35],
    [9, 3, 2.8, 0.22],
    [-7, -9, 1.7, 0.16],
  ];
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let dx = 0;
      let dy = 0;
      for (const [kx, ky, phase, amp] of waves as Array<[number, number, number, number]>) {
        const angle = (Math.PI * 2 * (kx * x + ky * y)) / size + phase;
        const c = Math.cos(angle) * amp;
        dx += c * kx;
        dy += c * ky;
      }
      const n = new THREE.Vector3(-dx * 0.08, -dy * 0.08, 1).normalize();
      const i = (y * size + x) * 4;
      image.data[i] = (n.x * 0.5 + 0.5) * 255;
      image.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
      image.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function terrain(tracker: Tracker) {
  const geometry = track(tracker, new THREE.PlaneGeometry(380, 380, 230, 230));
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, -40);
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(position.count * 3);
  const lawn = new THREE.Color("#4c6b3b");
  const meadow = new THREE.Color("#3a5630");
  const forest = new THREE.Color("#22341f");
  const shore = new THREE.Color("#8b7f66");
  const bed = new THREE.Color("#1f3031");
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const h = groundHeight(x, z);
    position.setY(i, h);
    const q = lakeField(x, z);
    const near = 1 - smooth(16, 34, Math.hypot(x * 0.9, (z + 2) * 0.62));
    const noise = 0.5 + 0.5 * Math.sin(x * 0.37 + Math.sin(z * 0.21) * 2.0) * Math.cos(z * 0.29 - x * 0.07);
    color.copy(meadow).lerp(lawn, near * 0.85 + noise * 0.15);
    color.lerp(forest, smooth(0.8, 6, h) * 0.9);
    color.lerp(shore, smooth(-3.2, -0.6, q) * (1 - smooth(0.4, 2.2, q)));
    color.lerp(bed, smooth(0.4, 3.5, q));
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = trackMaterial(
    tracker,
    new THREE.MeshStandardMaterial({ name: "lawn-and-shore", vertexColors: true, roughness: 0.96, metalness: 0, envMapIntensity: 0.32 }),
  );
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "landscape";
  mesh.receiveShadow = true;
  return mesh;
}

function distantHills(tracker: Tracker) {
  const segments = 220;
  const radii = [230, 300, 380];
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const ridge = 16 + 9 * Math.sin(a * 3 + 0.4) + 6 * Math.sin(a * 7.3 + 1.1) + 3 * Math.sin(a * 17 + 2.3);
    const heights = [WATER_LEVEL - 0.4, ridge, ridge * 0.72];
    radii.forEach((r, j) => positions.push(Math.cos(a) * r, heights[j]!, Math.sin(a) * r - 30));
  }
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < radii.length - 1; j += 1) {
      const a = i * radii.length + j;
      const b = (i + 1) * radii.length + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = track(tracker, new THREE.BufferGeometry());
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = trackMaterial(
    tracker,
    new THREE.MeshStandardMaterial({ name: "ozark-ridges", color: "#161e2b", roughness: 1, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.25 }),
  );
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "distant-ridges";
  return mesh;
}

function jitter(geometry: THREE.BufferGeometry, amount: number) {
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const n = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5;
    const k = 1 + (n - Math.floor(n) - 0.5) * amount;
    position.setXYZ(i, x * k, y * k, z * k);
  }
  return geometry;
}

function crownGeometry(tracker: Tracker) {
  const blobs = ([
    [0, 0, 0, 1.9],
    [1.25, -0.35, 0.3, 1.35],
    [-1.15, -0.2, -0.45, 1.45],
    [0.2, 0.95, -0.2, 1.3],
    [-0.35, -0.45, 1.15, 1.2],
  ] as Array<[number, number, number, number]>).map(([x, y, z, r]) => jitter(new THREE.IcosahedronGeometry(r, 2), 0.2).translate(x, y + 4.7, z));
  // Welded, smooth-shaded lobes read as soft foliage masses rather than faceted low-poly blobs.
  const merged = mergeVertices(mergeGeometries(blobs).deleteAttribute("normal").deleteAttribute("uv"));
  blobs.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return track(tracker, merged);
}

function coniferGeometry(tracker: Tracker) {
  const tiers = ([
    [2.0, 3.0, 2.6],
    [1.55, 2.7, 4.2],
    [1.05, 2.4, 5.7],
  ] as Array<[number, number, number]>).map(([r, h, y]) => jitter(new THREE.ConeGeometry(r, h, 12, 2), 0.12).translate(0, y, 0));
  const merged = mergeGeometries(tiers);
  tiers.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return track(tracker, merged);
}

function trees(tracker: Tracker) {
  const group = new THREE.Group();
  group.name = "trees";
  const next = random(20260806);
  const spots: Array<{ x: number; z: number; s: number; kind: 0 | 1 }> = [
    ...UPLIT_TREES.map(([x, z, s]) => ({ x, z, s, kind: 0 as const })),
    { x: -19, z: -12, s: 1.15, kind: 0 },
    { x: 15.5, z: -27, s: 1.1, kind: 0 },
    { x: -13, z: -31, s: 1.0, kind: 1 },
    { x: 12, z: -40, s: 1.1, kind: 0 },
  ];
  for (let attempt = 0; attempt < 2600 && spots.length < 190; attempt += 1) {
    const x = (next() - 0.5) * 250;
    const z = -150 + next() * 205;
    if (lakeField(x, z) > -3.5) continue;
    if (Math.hypot(x * 0.9, (z + 2) * 0.62) < 21) continue;
    if (Math.abs(x) < 10 && z < -12 && z > -62) continue;
    const back = smooth(-20, -90, z) + smooth(-20, -90, x);
    if (next() > 0.35 + back * 0.6) continue;
    spots.push({ x, z, s: 0.85 + next() * 0.75, kind: next() < 0.32 ? 1 : 0 });
  }

  const trunkGeometry = track(tracker, new THREE.CylinderGeometry(0.17, 0.28, 3.6, 6).translate(0, 1.8, 0));
  const trunkMaterial = trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "bark", color: "#3a2d23", roughness: 0.95, envMapIntensity: 0.3 }));
  const leafMaterial = trackMaterial(
    tracker,
    new THREE.MeshStandardMaterial({ name: "foliage", color: "#ffffff", roughness: 0.88, metalness: 0, envMapIntensity: 0.38 }),
  );
  const crowns = [crownGeometry(tracker), coniferGeometry(tracker)];
  const palettes = [
    ["#34502c", "#3f5c31", "#2c4527", "#4b6234", "#5a5d2f"],
    ["#203a2a", "#26432f", "#1d3326"],
  ].map((list) => list.map((hex) => new THREE.Color(hex)));
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, spots.length);
  const leaves = crowns.map((geometry, kind) => new THREE.InstancedMesh(geometry, leafMaterial, spots.filter((s) => s.kind === kind).length));
  const counts = [0, 0];
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  spots.forEach((spot, i) => {
    quaternion.setFromAxisAngle(up, next() * Math.PI * 2);
    const scale = new THREE.Vector3(spot.s * (0.9 + next() * 0.2), spot.s, spot.s * (0.9 + next() * 0.2));
    matrix.compose(new THREE.Vector3(spot.x, groundHeight(spot.x, spot.z) - 0.12, spot.z), quaternion, scale);
    trunks.setMatrixAt(i, matrix);
    const mesh = leaves[spot.kind]!;
    const index = counts[spot.kind] ?? 0;
    counts[spot.kind] = index + 1;
    mesh.setMatrixAt(index, matrix);
    const palette = palettes[spot.kind]!;
    mesh.setColorAt(index, palette[Math.floor(next() * palette.length)]!);
  });
  for (const mesh of [trunks, ...leaves]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}

/** Large-format honed limestone slabs in a staggered bond, drawn once into a tiling canvas. */
function slabTexture(tracker: Tracker) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  tracker.textures.add(texture);
  if (!context) return texture;
  const next = random(6120);
  // The tile covers 4.8 m × 4.8 m: four 1.2 m slabs across, eight 0.6 m courses deep.
  const cols = 4;
  const rows = 8;
  const w = size / cols;
  const h = size / rows;
  context.fillStyle = "#7d7465";
  context.fillRect(0, 0, size, size);
  for (let r = 0; r < rows; r += 1) {
    const shift = r % 2 ? w / 2 : 0;
    for (let c = -1; c < cols; c += 1) {
      const x = c * w + shift;
      const tone = 214 + Math.round((next() - 0.5) * 22);
      context.fillStyle = `rgb(${tone}, ${tone - 6}, ${tone - 17})`;
      context.fillRect(x + 1.5, r * h + 1.5, w - 3, h - 3);
      for (let k = 0; k < 14; k += 1) {
        context.fillStyle = `rgba(${next() < 0.5 ? "120,110,95" : "250,246,236"}, ${0.05 + next() * 0.06})`;
        context.beginPath();
        context.ellipse(x + next() * w, r * h + next() * h, 4 + next() * 16, 2 + next() * 6, next() * Math.PI, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** A box whose top face tiles the slab texture at true scale (BoxGeometry UVs span 0–1 per face). */
function slabBox(tracker: Tracker, width: number, height: number, depth: number) {
  const geometry = track(tracker, new THREE.BoxGeometry(width, height, depth));
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * width) / 4.8, (uv.getY(i) * depth) / 4.8);
  return geometry;
}

function hardscape(tracker: Tracker, slabs: THREE.Texture) {
  const group = new THREE.Group();
  group.name = "terrace-and-lantern-walk";
  const limestone = trackMaterial(
    tracker,
    new THREE.MeshStandardMaterial({ name: "limestone-terrace", color: "#c9bea9", map: slabs, roughness: 0.72, envMapIntensity: 0.55 }),
  );
  // Deep enough that the lakeside edge reads as a quay wall where the water reaches it.
  const back = -15.52;
  const depth = TERRACE_FRONT - back;
  const terrace = new THREE.Mesh(slabBox(tracker, 15.2, 0.8, depth), limestone);
  terrace.position.set(0, -0.32, (TERRACE_FRONT + back) / 2);
  terrace.receiveShadow = true;
  terrace.castShadow = true;
  group.add(terrace);
  const coping = trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "limestone-coping", color: "#d6cbb5", roughness: 0.6, envMapIntensity: 0.6 }));
  ([
    [15.5, 0.09, 0.32, 0, back],
    [15.5, 0.09, 0.32, 0, TERRACE_FRONT],
    [0.32, 0.09, depth, -7.6, (TERRACE_FRONT + back) / 2],
    [0.32, 0.09, depth, 7.6, (TERRACE_FRONT + back) / 2],
  ] as Array<[number, number, number, number, number]>).forEach(([w, h, d, x, z]) => {
    const edge = new THREE.Mesh(track(tracker, new THREE.BoxGeometry(w, h, d)), coping);
    edge.position.set(x, 0.1, z);
    edge.receiveShadow = true;
    group.add(edge);
  });

  const paverCount = 27;
  const pavers = new THREE.InstancedMesh(
    track(tracker, new THREE.BoxGeometry(2.6, 0.08, 1.08)),
    trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "paver", color: "#ffffff", roughness: 0.86, envMapIntensity: 0.45 })),
    paverCount,
  );
  const matrix = new THREE.Matrix4();
  const shade = new THREE.Color();
  for (let i = 0; i < paverCount; i += 1) {
    const z = -16.2 - i * 1.18;
    matrix.makeTranslation(0, groundHeight(0, z) + 0.02, z);
    pavers.setMatrixAt(i, matrix);
    pavers.setColorAt(i, shade.set("#a89b84").offsetHSL(0, 0, (Math.sin(i * 2.7) * 0.5 + 0.5) * 0.06 - 0.03));
  }
  pavers.receiveShadow = true;
  group.add(pavers);

  const frameParts = [
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => new THREE.BoxGeometry(0.035, 0.42, 0.035).translate(sx * 0.12, 0.25, sz * 0.12))),
    new THREE.BoxGeometry(0.32, 0.045, 0.32).translate(0, 0.48, 0),
    new THREE.ConeGeometry(0.2, 0.12, 4).rotateY(Math.PI / 4).translate(0, 0.56, 0),
    new THREE.BoxGeometry(0.3, 0.05, 0.3).translate(0, 0.03, 0),
  ];
  const frameGeometry = track(tracker, mergeGeometries(frameParts));
  frameParts.forEach((g) => g.dispose());
  const lanternSpots: Array<[number, number, number]> = [];
  for (let z = -17.4; z > -47; z -= 2.45) lanternSpots.push([-1.85, z, groundHeight(-1.85, z)], [1.85, z, groundHeight(1.85, z)]);
  for (const [x, z] of [[-7.25, -15.0], [7.25, -15.0], [-7.25, TERRACE_FRONT - 0.4], [3.6, TERRACE_FRONT - 0.4], [-3.6, TERRACE_FRONT - 0.4], [-7.25, -2.3], [7.25, -2.3], [-3.45, 10.85], [3.45, 10.85]] as Array<[number, number]>) lanternSpots.push([x, z, 0.08]);
  lanternSpots.push([JETTY.x - 0.85, JETTY.end - 0.4, JETTY.deck], [JETTY.x + 0.85, JETTY.end - 0.4, JETTY.deck]);
  const frames = new THREE.InstancedMesh(
    frameGeometry,
    trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "lantern-bronze", color: "#5b4630", metalness: 0.75, roughness: 0.38 })),
    lanternSpots.length,
  );
  const glows = new THREE.InstancedMesh(
    track(tracker, new THREE.CylinderGeometry(0.075, 0.085, 0.26, 10).translate(0, 0.22, 0)),
    trackMaterial(tracker, new THREE.MeshBasicMaterial({ name: "lantern-flame", color: new THREE.Color(5.2, 2.7, 1.05) })),
    lanternSpots.length,
  );
  lanternSpots.forEach(([x, z, y], i) => {
    matrix.makeTranslation(x, y, z);
    frames.setMatrixAt(i, matrix);
    glows.setMatrixAt(i, matrix);
  });
  frames.castShadow = true;
  group.add(frames, glows);
  return group;
}

function catenary(a: THREE.Vector3, b: THREE.Vector3, sag: number, t: number) {
  const p = a.clone().lerp(b, t);
  p.y -= sag * 4 * t * (1 - t);
  return p;
}

function festoons(tracker: Tracker) {
  const group = new THREE.Group();
  group.name = "festoon-lights";
  const postZ = [-21, -29, -37, -45];
  const tops = postZ.flatMap((z) => [-6.3, 6.3].map((x) => new THREE.Vector3(x, groundHeight(x, z) + 3.45, z)));
  const posts = new THREE.InstancedMesh(
    track(tracker, new THREE.CylinderGeometry(0.055, 0.075, 3.55, 8).translate(0, 1.775, 0)),
    trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "festoon-post", color: "#1d1915", roughness: 0.6, metalness: 0.4 })),
    tops.length,
  );
  const matrix = new THREE.Matrix4();
  tops.forEach((top, i) => {
    matrix.makeTranslation(top.x, top.y - 3.45, top.z);
    posts.setMatrixAt(i, matrix);
  });
  posts.castShadow = true;
  group.add(posts);

  const strands: Array<[THREE.Vector3, THREE.Vector3, number]> = [
    // Strands leave from just under the porch beam, beside the two front porch columns.
    [new THREE.Vector3(-3.45, 3.38, -13.75), tops[0]!, 0.5],
    [new THREE.Vector3(3.45, 3.38, -13.75), tops[1]!, 0.5],
  ];
  for (let i = 0; i < postZ.length; i += 1) {
    const left = tops[i * 2]!;
    const right = tops[i * 2 + 1]!;
    strands.push([left, right, 0.85]);
    if (i < postZ.length - 1) {
      strands.push([left, tops[(i + 1) * 2]!, 0.45], [right, tops[(i + 1) * 2 + 1]!, 0.45]);
    }
  }
  const bulbs: THREE.Vector3[] = [];
  const wire: number[] = [];
  for (const [a, b, sag] of strands) {
    const steps = 28;
    for (let s = 0; s < steps; s += 1) {
      const p = catenary(a, b, sag, s / steps);
      const q = catenary(a, b, sag, (s + 1) / steps);
      wire.push(p.x, p.y, p.z, q.x, q.y, q.z);
    }
    const count = Math.max(4, Math.round(a.distanceTo(b) / 0.62));
    for (let k = 1; k < count; k += 1) bulbs.push(catenary(a, b, sag, k / count).add(new THREE.Vector3(0, -0.07, 0)));
  }
  const wireGeometry = track(tracker, new THREE.BufferGeometry());
  wireGeometry.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3));
  group.add(new THREE.LineSegments(wireGeometry, trackMaterial(tracker, new THREE.LineBasicMaterial({ name: "festoon-wire", color: "#15120f" }))));
  const bulbMesh = new THREE.InstancedMesh(
    track(tracker, new THREE.SphereGeometry(0.058, 10, 8)),
    trackMaterial(tracker, new THREE.MeshBasicMaterial({ name: "festoon-bulb", color: new THREE.Color(4.6, 2.75, 1.25) })),
    bulbs.length,
  );
  bulbs.forEach((p, i) => {
    matrix.makeTranslation(p.x, p.y, p.z);
    bulbMesh.setMatrixAt(i, matrix);
  });
  group.add(bulbMesh);
  return group;
}

function shoreline(tracker: Tracker) {
  const group = new THREE.Group();
  group.name = "shoreline";
  const next = random(5521);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();

  const rockSpots: Array<{ x: number; z: number; s: number }> = [];
  for (let x = -70; x <= 70; x += 0.9 + next() * 1.4) {
    if (Math.abs(x - JETTY.x) < 2.2) continue;
    const clusters = next() < 0.35 ? 3 : 1;
    for (let c = 0; c < clusters; c += 1) {
      const rx = x + (next() - 0.5) * 1.2;
      let rz = shoreZ(x) + (next() - 0.45) * 1.6;
      if (Math.abs(rx) < 8 && rz < TERRACE_FRONT + 0.45) rz = TERRACE_FRONT + 0.45 + next() * 0.7;
      rockSpots.push({ x: rx, z: rz, s: 0.22 + next() * next() * 0.75 });
    }
  }
  const rocks = new THREE.InstancedMesh(
    track(tracker, jitter(new THREE.IcosahedronGeometry(1, 1), 0.38)),
    trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "shore-limestone", color: "#ffffff", roughness: 0.92, flatShading: true, envMapIntensity: 0.4 })),
    rockSpots.length,
  );
  const stone = new THREE.Color();
  rockSpots.forEach((rock, i) => {
    euler.set(next() * 0.5, next() * Math.PI * 2, next() * 0.5);
    quaternion.setFromEuler(euler);
    matrix.compose(
      new THREE.Vector3(rock.x, Math.max(WATER_LEVEL - 0.05, groundHeight(rock.x, rock.z)) - rock.s * 0.2, rock.z),
      quaternion,
      new THREE.Vector3(rock.s * (1 + next() * 0.6), rock.s * 0.55, rock.s * (1 + next() * 0.4)),
    );
    rocks.setMatrixAt(i, matrix);
    rocks.setColorAt(i, stone.set("#8a8172").offsetHSL(0, 0, (next() - 0.5) * 0.12));
  });
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  group.add(rocks);

  // Reed and ornamental-grass tufts: thin tapered blades grouped along the waterline and lawn edge.
  const blades: THREE.Matrix4[] = [];
  const bladeColors: THREE.Color[] = [];
  const reed = ["#71703f", "#8a7f4c", "#5e6a39", "#9a8a56"].map((hex) => new THREE.Color(hex));
  const addTuft = (x: number, z: number, height: number, count: number) => {
    const y = Math.max(WATER_LEVEL, groundHeight(x, z));
    for (let b = 0; b < count; b += 1) {
      euler.set((next() - 0.5) * 0.5, next() * Math.PI * 2, (next() - 0.5) * 0.5);
      quaternion.setFromEuler(euler);
      const h = height * (0.6 + next() * 0.6);
      blades.push(new THREE.Matrix4().compose(new THREE.Vector3(x + (next() - 0.5) * 0.4, y, z + (next() - 0.5) * 0.4), quaternion, new THREE.Vector3(1, h, 1)));
      bladeColors.push(reed[Math.floor(next() * reed.length)]!);
    }
  };
  for (let x = -46; x <= 46; x += 2.2 + next() * 3.5) {
    if (Math.abs(x - JETTY.x) < 2.6) continue;
    const tz = shoreZ(x) - 0.4 + next() * 0.9;
    if (Math.abs(x) < 8 && tz < TERRACE_FRONT + 0.5) continue;
    addTuft(x, tz, 1.1, 9);
  }
  for (const [x, z] of [[-8.6, 12.1], [9.4, 11.6], [-9.4, -13.6], [9.6, -14.4]] as Array<[number, number]>) addTuft(x, z, 0.75, 14);
  for (const [x, z] of [[-4.25, 10.25], [4.25, 10.25], [-5.4, 10.3], [5.4, 10.3]] as Array<[number, number]>) addTuft(x, z, 0.62, 16);
  const bladeMesh = new THREE.InstancedMesh(
    track(tracker, new THREE.ConeGeometry(0.022, 1, 3, 1).translate(0, 0.5, 0)),
    trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "reeds", color: "#ffffff", roughness: 0.9, envMapIntensity: 0.35 })),
    blades.length,
  );
  blades.forEach((m, i) => {
    bladeMesh.setMatrixAt(i, m);
    bladeMesh.setColorAt(i, bladeColors[i]!);
  });
  group.add(bladeMesh);
  return group;
}

function jetty(tracker: Tracker) {
  const group = new THREE.Group();
  group.name = "lakeside-jetty";
  const timber = trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "jetty-oak", color: "#ffffff", roughness: 0.78, envMapIntensity: 0.45 }));
  const length = JETTY.end - JETTY.start;
  const plankCount = Math.round(length / 0.2);
  const planks = new THREE.InstancedMesh(track(tracker, new THREE.BoxGeometry(JETTY.width, 0.06, 0.17)), timber, plankCount);
  const matrix = new THREE.Matrix4();
  const shade = new THREE.Color();
  for (let i = 0; i < plankCount; i += 1) {
    matrix.makeTranslation(JETTY.x, JETTY.deck - 0.03, JETTY.start + 0.1 + i * (length / plankCount));
    planks.setMatrixAt(i, matrix);
    planks.setColorAt(i, shade.set("#8a6a4c").offsetHSL(0, 0, Math.sin(i * 12.9898) * 0.035));
  }
  planks.castShadow = true;
  planks.receiveShadow = true;
  const postSpots: Array<[number, number]> = [];
  for (let z = JETTY.start + 0.3; z <= JETTY.end; z += 2.4) postSpots.push([JETTY.x - JETTY.width / 2 + 0.08, z], [JETTY.x + JETTY.width / 2 - 0.08, z]);
  const posts = new THREE.InstancedMesh(
    track(tracker, new THREE.CylinderGeometry(0.09, 0.1, 1.5, 8).translate(0, -0.7, 0)),
    trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "jetty-post", color: "#4a3b2d", roughness: 0.85 })),
    postSpots.length,
  );
  postSpots.forEach(([x, z], i) => {
    matrix.makeTranslation(x, JETTY.deck, z);
    posts.setMatrixAt(i, matrix);
  });
  const rail = new THREE.Mesh(track(tracker, new THREE.BoxGeometry(JETTY.width + 0.1, 0.12, 0.14)), timber);
  rail.position.set(JETTY.x, JETTY.deck - 0.08, JETTY.end + 0.05);
  group.add(planks, posts, rail);

  return group;
}

function planting(tracker: Tracker) {
  const group = new THREE.Group();
  group.name = "terrace-planting";
  const next = random(9182);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);

  // Low clipped boxwood framing the terrace's long edges; the lake end stays open to the view.
  const clumps: Array<[number, number, number]> = [];
  for (const side of [-1, 1]) {
    for (let z = -14.6; z <= 9.8; z += 0.62) clumps.push([side * 8.25, z, 1]);
  }
  for (let x = -7.6; x <= -3.2; x += 0.62) clumps.push([x, -15.95, 1], [-x, -15.95, 1]);
  const hedge = new THREE.InstancedMesh(
    track(tracker, jitter(new THREE.IcosahedronGeometry(0.5, 2), 0.12)),
    trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "boxwood", color: "#ffffff", roughness: 0.9, envMapIntensity: 0.35 })),
    clumps.length,
  );
  const leaf = new THREE.Color();
  clumps.forEach(([x, z], i) => {
    quaternion.setFromAxisAngle(up, next() * Math.PI);
    matrix.compose(new THREE.Vector3(x, 0.28, z), quaternion, new THREE.Vector3(0.95 + next() * 0.15, 0.78 + next() * 0.1, 0.95 + next() * 0.15));
    hedge.setMatrixAt(i, matrix);
    hedge.setColorAt(i, leaf.set("#2f4a2a").offsetHSL(0, 0, (next() - 0.5) * 0.05));
  });
  hedge.castShadow = true;
  hedge.receiveShadow = true;
  group.add(hedge);

  // Gravel beds either side of the gable steps for the uplit ornamental grasses.
  const gravel = trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "planting-bed", color: "#2f2b25", roughness: 0.95 }));
  for (const side of [-1, 1]) {
    const bed = new THREE.Mesh(track(tracker, new THREE.BoxGeometry(2.0, 0.05, 0.85)), gravel);
    bed.position.set(side * 4.85, 0.085, 10.3);
    bed.receiveShadow = true;
    group.add(bed);
  }

  // White hydrangea drifts at the four terrace corners and either side of the porch.
  const beds: Array<[number, number]> = [[-8.4, 11.4], [8.7, 9.3], [-8.6, -16.3], [8.6, -16.3], [-4.4, -16.6], [4.4, -16.6]];
  const shrubs: THREE.Matrix4[] = [];
  const blooms: THREE.Matrix4[] = [];
  const bloomColors: THREE.Color[] = [];
  const whites = ["#f5f1e8", "#efe9dc", "#f3e4df", "#e9eee4"].map((hex) => new THREE.Color(hex));
  for (const [bx, bz] of beds) {
    for (let k = 0; k < 6; k += 1) {
      const x = bx + (next() - 0.5) * 1.8;
      const z = bz + (next() - 0.5) * 1.3;
      const s = 0.45 + next() * 0.3;
      const y = groundHeight(x, z) + s * 0.6;
      shrubs.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), quaternion, new THREE.Vector3(s * 1.2, s, s * 1.2)));
      for (let b = 0; b < 5; b += 1) {
        const a = next() * Math.PI * 2;
        const r = s * (0.55 + next() * 0.45);
        const bs = 0.17 + next() * 0.08;
        blooms.push(new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * r, y + s * (0.35 + next() * 0.45), z + Math.sin(a) * r), quaternion, new THREE.Vector3(bs, bs * 0.85, bs)));
        bloomColors.push(whites[Math.floor(next() * whites.length)]!);
      }
    }
  }
  const shrubMesh = new THREE.InstancedMesh(
    track(tracker, jitter(new THREE.IcosahedronGeometry(1, 1), 0.2)),
    trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "hydrangea-leaf", color: "#35502e", roughness: 0.88, flatShading: true, envMapIntensity: 0.35 })),
    shrubs.length,
  );
  shrubs.forEach((m, i) => shrubMesh.setMatrixAt(i, m));
  const bloomMesh = new THREE.InstancedMesh(
    track(tracker, jitter(new THREE.IcosahedronGeometry(1, 1), 0.25)),
    trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "hydrangea-bloom", color: "#ffffff", roughness: 0.75, envMapIntensity: 0.55 })),
    blooms.length,
  );
  blooms.forEach((m, i) => {
    bloomMesh.setMatrixAt(i, m);
    bloomMesh.setColorAt(i, bloomColors[i]!);
  });
  shrubMesh.castShadow = true;
  bloomMesh.castShadow = true;
  group.add(shrubMesh, bloomMesh);
  return group;
}

/** Top of the three-step ceremony dais authored in the pavilion GLB (three 0.15 m risers above the nave floor). */
export const DAIS_TOP = FLOOR + 0.15 * 3;

/** A dark treeline on the far shore and ridges so the lake reads as a real basin with depth. */
function farTreeline(tracker: Tracker) {
  const next = random(33017);
  const spots: THREE.Matrix4[] = [];
  const colors: THREE.Color[] = [];
  const palette = ["#17252a", "#1a2a2c", "#142026", "#1d2e2e"].map((hex) => new THREE.Color(hex));
  const q = new THREE.Quaternion();
  for (let i = 0; i < 420; i += 1) {
    const a = next() * Math.PI * 2;
    const r = 231 + next() * 22;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 30;
    if (z < 25) continue;
    const ridge = 16 + 9 * Math.sin(a * 3 + 0.4) + 6 * Math.sin(a * 7.3 + 1.1) + 3 * Math.sin(a * 17 + 2.3);
    const y = THREE.MathUtils.lerp(WATER_LEVEL - 0.4, ridge, (r - 230) / 70) - 0.3;
    const s = 2.3 + next() * 1.6;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), next() * 6.28);
    spots.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * (0.9 + next() * 0.5), s)));
    colors.push(palette[Math.floor(next() * palette.length)]!);
  }
  const mesh = new THREE.InstancedMesh(
    coniferGeometry(tracker),
    trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "far-forest", color: "#ffffff", roughness: 1, flatShading: true, envMapIntensity: 0.25 })),
    spots.length,
  );
  spots.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, colors[i]!);
  });
  mesh.name = "far-treeline";
  return mesh;
}

export function buildSite(tracker: Tracker, options: { mobile: boolean }): Site {
  const group = new THREE.Group();
  group.name = "vistaglass-dusk-site";
  const sky = skyMaterial(tracker);
  const dome = new THREE.Mesh(track(tracker, new THREE.SphereGeometry(1600, 48, 24)), sky);
  dome.name = "sky-dome";
  dome.renderOrder = -1;
  group.add(dome);

  const environmentScene = new THREE.Scene();
  environmentScene.add(new THREE.Mesh(track(tracker, new THREE.SphereGeometry(40, 32, 16)), sky));
  const slabs = slabTexture(tracker);

  group.add(
    terrain(tracker),
    distantHills(tracker),
    farTreeline(tracker),
    trees(tracker),
    shoreline(tracker),
    jetty(tracker),
    hardscape(tracker, slabs),
    planting(tracker),
    festoons(tracker),
  );

  let water: Water | null = null;
  try {
    const normals = waterNormals(tracker);
    const waterGeometry = track(tracker, new THREE.PlaneGeometry(1200, 1200));
    water = new Water(waterGeometry, {
      textureWidth: options.mobile ? 384 : 1024,
      textureHeight: options.mobile ? 384 : 1024,
      waterNormals: normals,
      sunDirection: SUN.clone(),
      sunColor: 0x9c7b74,
      waterColor: 0x0a1926,
      // Calm blue-hour water: long, nearly mirror reflections of the lit pavilion.
      distortionScale: 0.34,
      fog: true,
    });
    water.material.uniforms.size!.value = 3.2;
    tracker.materials.add(water.material);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, WATER_LEVEL, 40);
    water.name = "lake";
    group.add(water);
  } catch {
    const fallback = new THREE.Mesh(
      track(tracker, new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2)),
      trackMaterial(tracker, new THREE.MeshStandardMaterial({ name: "lake-fallback", color: "#16323a", roughness: 0.12, metalness: 0.2 })),
    );
    fallback.position.set(0, WATER_LEVEL, 40);
    group.add(fallback);
  }

  return {
    group,
    environmentScene,
    water,
    sunDirection: SUN.clone(),
    setDaylight(on) {
      const palette = on ? SKY_PALETTES.day : SKY_PALETTES.dusk;
      for (const [key, hex] of Object.entries(palette)) (sky.uniforms[key]!.value as THREE.Color).set(hex);
      (sky.uniforms.sunDir!.value as THREE.Vector3).copy(on ? DAY_SUN : SUN);
      sky.uniforms.night!.value = on ? 0 : 1;
      // Festoon bulbs and walk lanterns stay lit by day, but only as a faint glow.
      group.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshBasicMaterial)) return;
        const material = node.material;
        if (!/festoon-bulb|lantern-flame/.test(material.name)) return;
        material.userData.night ??= material.color.clone();
        material.color.copy(material.userData.night as THREE.Color).multiplyScalar(on ? 0.28 : 1);
      });
      if (!water) return;
      const uniforms = water.material.uniforms;
      (uniforms.sunDirection!.value as THREE.Vector3).copy(on ? DAY_SUN : SUN);
      (uniforms.sunColor!.value as THREE.Color).set(on ? 0xfff1dc : 0x9c7b74);
      (uniforms.waterColor!.value as THREE.Color).set(on ? 0x1f3f4a : 0x0a1926);
    },
    update(seconds, camera) {
      if (!water) return;
      const uniforms = water.material.uniforms;
      uniforms.time!.value = seconds * 0.38;
      (uniforms.eye!.value as THREE.Vector3).setFromMatrixPosition(camera.matrixWorld);
    },
  };
}
