import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import * as THREE from "three";
import { Focus, MapPin, MoonStar, Pause, Play, RotateCcw, RotateCw, Sun } from "./icons.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { buildSite, DAIS_TOP, DAY_SUN, FLOOR, JETTY, PLINTH, type Tracker } from "./atelier-site.js";
import type { Failure, QualityTier } from "./webgl.js";

type View = "approach" | "roof" | "nave" | "altar";
/** Views whose camera stands inside the hall: the ceremony aisle and the altar inspection view. */
const isInside = (view: View) => view === "nave" || view === "altar";

export interface ModelStats {
  meshes: number;
  triangles: number;
  geometries: number;
  textures: number;
}

interface AtelierModelProps {
  view: View;
  tier: Exclude<QualityTier, 3>;
  integrated?: boolean;
  onReady: (stats: ModelStats) => void;
  onFailure: (failure: Failure) => void;
  onRestore: () => void;
  onDaylightChange?: (daylight: boolean) => void;
}

interface StageHandle {
  setView: (view: View, immediate?: boolean) => void;
  rotate: (radians: number, animate: boolean) => void;
  setTurning: (on: boolean) => void;
  setDaylight: (on: boolean) => void;
}

/** Round 09 pavilion, modelled and textured in Blender (see .agentplace/design.md); authored in scene meters, grade at y = 0. */
const GLB_SRC = "/atelier-assets/vistaglass-pavilion-09.glb";
const DRACO_PATH = "/atelier-assets/draco/";
const IDLE_RESUME_MS = 9000;

/**
 * Tier 1 is the authored scene. Tier 2 keeps the same geometry, cameras and
 * interactions but halves the lamp count, drops the marble reflection and
 * bloom, and caps the pixel ratio at 1 — the expensive passes, not the building.
 */
const QUALITY = {
  1: {
    pixelRatio: 1.25,
    shadowSize: 1024,
    mirror: true,
    mirrorWidth: 512,
    mirrorHeight: 340,
    bloom: true,
    lampStride: 1,
    uplightCount: 4,
    antialias: false,
    backgroundCompile: true,
  },
  2: {
    pixelRatio: 1,
    shadowSize: 512,
    mirror: false,
    mirrorWidth: 256,
    mirrorHeight: 192,
    bloom: false,
    lampStride: 2,
    uplightCount: 2,
    antialias: false,
    backgroundCompile: false,
  },
} as const;

function describe(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

// Scene meters with grade at y = 0 and the hall on its stone plinth. Entrance porch faces −z; altar and lake face +z.
const EYE = FLOOR + 1.76;
const VIEWS: Record<View, { position: THREE.Vector3; target: THREE.Vector3 }> = {
  approach: { position: new THREE.Vector3(21, 4.2, 27.5), target: new THREE.Vector3(0, 3.3, -1.5) },
  roof: { position: new THREE.Vector3(-18.5, 17.5, -21), target: new THREE.Vector3(0, 3.8, -1) },
  nave: { position: new THREE.Vector3(0.35, EYE, -8.25), target: new THREE.Vector3(0, EYE - 0.18, -1.6) },
  // Interior inspection: standing on the dais beside the altar, looking back over the 140 seats and up into the trusses.
  altar: { position: new THREE.Vector3(0, DAIS_TOP + 1.72, 6.45), target: new THREE.Vector3(0, FLOOR + 2.4, 0.5) },
};
/**
 * Orbit limits: wide outside (never inside the glass), a gentle look-around inside the nave that stays
 * clear of the entrance jambs, pew backs and trusses, and one from the altar that stays below the
 * chandeliers and in front of the gable truss (checked against the round 09 GLB with .vgtools/clearance.mjs:
 * nave ≥ 0.26 m, altar ≥ 0.38 m, every guided walk ≥ 0.70 m).
 */
const LIMITS: Record<"outside" | "inside" | "altar", { min: number; max: number; minPolar: number; maxPolar: number; minAz: number; maxAz: number }> = {
  outside: { min: 14, max: 80, minPolar: 0.12, maxPolar: Math.PI / 2 - 0.02, minAz: -Infinity, maxAz: Infinity },
  inside: { min: 2.2, max: 6.9, minPolar: 1.18, maxPolar: 1.62, minAz: Math.PI - 0.62, maxAz: Math.PI + 0.62 },
  altar: { min: 2.2, max: 6.1, minPolar: 1.42, maxPolar: 1.75, minAz: -0.62, maxAz: 0.62 },
};

/** While walking in (or backing out) the camera keeps the altar in view; leaving the altar it looks toward the doors. */
const WALK_FOCUS = new THREE.Vector3(0, DAIS_TOP + 1.2, 7.4);
const DOOR_FOCUS = new THREE.Vector3(0, 2.6, -12);
/** The guided walk between the grounds and the nave: up the lantern walk, under the porch, inside. */
const ENTRY_WALK = [new THREE.Vector3(0, 2.05, -19.5), new THREE.Vector3(0, 2.2, -15.6), new THREE.Vector3(0, EYE, -11.3)];
/** From the ceremony aisle view up the aisle, between the lanterns, to the dais. */
const AISLE_WALK = [new THREE.Vector3(0, EYE, -2), new THREE.Vector3(0, 2.6, 3.6)];

/** Exterior waypoints that swing wide of the hall and the festoon posts, then join the lantern walk head-on. */
function approachChain(from: THREE.Vector3) {
  const side = from.x < 0 ? -1 : 1;
  if (from.z < -5) return [new THREE.Vector3(side * 9, 6, -31), new THREE.Vector3(0, 2.3, -27)];
  return [new THREE.Vector3(side * 16, 3.6, 2), new THREE.Vector3(side * 12, 3.1, -17), new THREE.Vector3(side * 6.5, 2.6, -26), new THREE.Vector3(side * 0.8, 2.2, -24)];
}

const TAGS: Array<{ text: string; views: View[]; at: [number, number, number] }> = [
  { text: "Glazed gable", views: ["approach", "roof"], at: [0, 6.8 + PLINTH, 9.5] },
  { text: "Lit stone steps", views: ["approach"], at: [0, 0.42, 10.45] },
  { text: "Entrance porch", views: ["approach", "roof"], at: [0, 2.6 + PLINTH, -13.6] },
  { text: "Lantern walk", views: ["roof"], at: [0, 0.7, -30] },
  { text: "Lakeside jetty", views: ["approach", "roof"], at: [JETTY.x, 0.75, JETTY.end - 2.5] },
  { text: "Altar dais", views: ["nave"], at: [0, DAIS_TOP + 0.12, 5.9] },
  { text: "Floral arch", views: ["nave"], at: [1.6, DAIS_TOP + 2.2, 8.5] },
  { text: "Candlelit aisle", views: ["nave"], at: [0, FLOOR + 0.36, -3.2] },
  { text: "Glulam oak trusses", views: ["altar"], at: [2.4, 5.6, -1.5] },
  { text: "140 seats", views: ["altar"], at: [-2.9, FLOOR + 1.1, -2.5] },
  { text: "Entrance portal", views: ["altar"], at: [0, FLOOR + 3.0, -8.9] },
];

const HOST_STYLE: CSSProperties = { position: "absolute", inset: 0, overflow: "hidden", touchAction: "none" };

/**
 * Polished-marble floor reflection, added on top of the floor's own shading: softened with a small
 * blur, strongest at grazing angles (Fresnel), and broken by fine joints between 1.2 m × 0.6 m slabs.
 */
const MARBLE_REFLECTION = {
  name: "MarbleReflection",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    strength: { value: 0.6 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float strength;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec2 uv = vUv.xy / vUv.w;
      vec2 px = vec2(0.003, 0.0045);
      vec3 r = texture2D(tDiffuse, uv).rgb * 0.36;
      r += texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb * 0.16;
      r += texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb * 0.16;
      r += texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb * 0.16;
      r += texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb * 0.16;
      vec3 view = normalize(cameraPosition - vWorld);
      float fresnel = 0.16 + 0.84 * pow(1.0 - clamp(view.y, 0.0, 1.0), 4.0);
      vec2 slab = vec2(1.2, 0.6);
      vec2 g = abs(fract(vWorld.xz / slab + 0.5) - 0.5) * slab;
      float d = min(g.x, g.y);
      float joint = (1.0 - smoothstep(0.0, 0.004 + fwidth(d) * 1.5, d)) * (1.0 - smoothstep(6.0, 16.0, length(cameraPosition - vWorld)));
      gl_FragColor = vec4(r * color * strength * fresnel * (1.0 - joint), joint * 0.3);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

function poseFor(view: View, aspect: number) {
  const base = VIEWS[view];
  const target = base.target.clone();
  const offset = base.position.clone().sub(base.target);
  if (!isInside(view)) {
    if (aspect < 0.82) {
      offset.multiplyScalar(1.5);
      target.y += 0.6;
    } else if (aspect < 1.25) {
      offset.multiplyScalar(1.18);
    } else if (aspect > 2.1) {
      offset.multiplyScalar(0.94);
    }
  }
  return { position: target.clone().add(offset), target };
}

function ease(value: number) {
  const t = THREE.MathUtils.clamp(value, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function smooth(edge0: number, edge1: number, x: number) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function disposeMaterial(material: THREE.Material, textures: Set<THREE.Texture>) {
  for (const value of Object.values(material)) {
    if (value && typeof value === "object" && (value as THREE.Texture).isTexture) textures.add(value as THREE.Texture);
  }
  material.dispose();
}

/** Emissive strength per GLB emitter material (Cycles values are 1.6–14; these suit the real-time bloom). */
const EMISSION: Array<[RegExp, number]> = [
  [/Light\.Flame/, 4.2],
  [/Light\.Lamp/, 2.8],
  [/Light\.LED/, 2.4],
  [/Light\.Halo/, 1.5],
  [/Light\.Candle/, 0.9],
  [/Screen\./, 0.85],
];

function tuneMaterial(material: THREE.Material, tracker: Tracker): THREE.Material {
  tracker.materials.add(material);
  const name = material.name;
  // Architectural glass: physical clearcoat + environment reflection + interior transparency
  // without triggering Three.js's full-scene transmission render pass + mipmap generation every frame.
  if (/Glass/i.test(name)) {
    const isRoof = /Roof/i.test(name);
    const isLantern = /Lantern/i.test(name);
    const glass = new THREE.MeshPhysicalMaterial({
      name: `${name}.clear`,
      color: isRoof ? "#c9dcd8" : "#dbe7e3",
      metalness: 0.08,
      roughness: isRoof ? 0.05 : 0.025,
      transparent: true,
      opacity: isRoof ? 0.28 : isLantern ? 0.2 : 0.22,
      ior: 1.52,
      reflectivity: 0.92,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      specularIntensity: 1,
      specularColor: new THREE.Color("#fff3e2"),
      envMapIntensity: isRoof ? 2.1 : 1.75,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    tracker.materials.add(glass);
    return glass;
  }
  if (/Crystal/i.test(name) && material instanceof THREE.MeshPhysicalMaterial) {
    material.transmission = 0;
    material.transparent = true;
    material.opacity = 0.78;
    material.roughness = 0.04;
    material.clearcoat = 1;
    material.envMapIntensity = 2.4;
    return material;
  }
  if (!(material instanceof THREE.MeshStandardMaterial)) return material;
  if (material instanceof THREE.MeshPhysicalMaterial && material.transmission > 0) {
    material.transmission = 0;
  }
  // Colours, roughness and texture maps come from the Blender materials. Only the image-based reflection
  // strength is set per family, and emitters are brought down from Cycles strengths to values that read as
  // warm lamps under neutral tone mapping without blooming into haze.
  const emission = EMISSION.find(([pattern]) => pattern.test(name));
  if (emission) {
    material.emissiveIntensity = emission[1];
    material.userData.emission = emission[1];
    tracker.emitters?.add(material);
    material.envMapIntensity = 0.3;
  } else if (/Bronze|Brass|Steel|Metal/i.test(name)) {
    material.envMapIntensity = 1.15;
  } else if (/Crystal/i.test(name)) {
    material.envMapIntensity = 1.9;
  } else if (/Marble/i.test(name)) {
    material.envMapIntensity = 0.9;
  } else if (/Fabric|Flora|Bark/i.test(name)) {
    material.envMapIntensity = 0.4;
  } else {
    material.envMapIntensity = 0.6;
  }
  return material;
}

export default function AtelierModel({ view, tier, integrated = false, onReady, onFailure, onRestore, onDaylightChange }: AtelierModelProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const dialRef = useRef<SVGGElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const tagRefs = useRef<Array<HTMLDivElement | null>>([]);
  const handleRef = useRef<StageHandle | null>(null);
  const viewRef = useRef<View>(view);
  const onReadyRef = useRef(onReady);
  const onFailureRef = useRef(onFailure);
  const onRestoreRef = useRef(onRestore);
  const reducedMotion = useRef(typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  /** Turning paused with the Pause button stays paused; a drag only pauses it until the visitor is idle. */
  const userPaused = useRef(false);
  const lastInteraction = useRef(0);
  const resumeArmed = useRef(false);
  const [turning, setTurningState] = useState(!reducedMotion.current && !isInside(view));
  const [daylight, setDaylightState] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const showTagsRef = useRef(false);
  const [ready, setReady] = useState(false);
  const drag = useRef<{ x: number } | null>(null);

  const noteInteraction = () => {
    lastInteraction.current = performance.now();
    resumeArmed.current = !userPaused.current;
  };

  useEffect(() => {
    onReadyRef.current = onReady;
    onFailureRef.current = onFailure;
    onRestoreRef.current = onRestore;
  }, [onReady, onFailure, onRestore]);

  useEffect(() => {
    viewRef.current = view;
    handleRef.current?.setView(view);
    if (isInside(view)) setTurningState(false);
    else resumeArmed.current = !userPaused.current && !reducedMotion.current;
  }, [view]);

  useEffect(() => {
    handleRef.current?.setTurning(turning);
  }, [turning]);

  useEffect(() => {
    handleRef.current?.setDaylight(daylight);
    onDaylightChange?.(daylight);
  }, [daylight, onDaylightChange]);

  useEffect(() => {
    showTagsRef.current = showTags;
    if (!showTags) {
      tagRefs.current.forEach((element) => {
        if (element) element.style.opacity = "0";
      });
    }
  }, [showTags]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const baseQuality = QUALITY[tier === 2 ? 2 : 1];
    const quality = integrated && tier === 1
      ? {
          ...baseQuality,
          pixelRatio: 1,
          bloom: false,
          antialias: true,
        }
      : baseQuality;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, powerPreference: "high-performance" });
      if (!renderer.getContext()) throw new Error("the renderer returned no WebGL context");
    } catch (error) {
      onFailureRef.current({ code: "renderer-unavailable", detail: describe(error) });
      return;
    }

    const mobile = Math.min(window.innerWidth, window.innerHeight) < 700;
    const reduce = reducedMotion.current;
    const tracker: Tracker = { geometries: new Set(), materials: new Set(), textures: new Set(), emitters: new Set() };
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog("#3e4466", 70, 520);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 4200);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    // A driver that rejects a program should surface as a shader failure, not as a blank canvas.
    let shaderFailureReported = false;
    (renderer.debug as unknown as { onShaderError: unknown }).onShaderError = () => {
      if (shaderFailureReported) return;
      shaderFailureReported = true;
      onFailureRef.current({ code: "shader-error", detail: "a WebGL program did not link" });
    };
    const canvas = renderer.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !reduce;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.zoomSpeed = 0.6;
    controls.rotateSpeed = 0.5;
    controls.autoRotateSpeed = 0;
    const applyLimits = (next: View) => {
      const limit = LIMITS[next === "altar" ? "altar" : next === "nave" ? "inside" : "outside"];
      controls.minDistance = limit.min;
      controls.maxDistance = limit.max;
      controls.minPolarAngle = limit.minPolar;
      controls.maxPolarAngle = limit.maxPolar;
      controls.minAzimuthAngle = limit.minAz;
      controls.maxAzimuthAngle = limit.maxAz;
    };
    applyLimits(viewRef.current);
    controls.touches.ONE = THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;

    const site = buildSite(tracker, { mobile, lightweight: tier === 2 });
    scene.add(site.group);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const duskEnv = pmrem.fromScene(site.environmentScene, 0.02);
    let dayEnv: THREE.WebGLRenderTarget | null = null;
    scene.environment = duskEnv.texture;
    scene.environmentIntensity = 0.72;

    // Blue hour: a cool sky fill and a soft rose afterglow from the sunset side; the pavilion's own light does the rest.
    const hemisphere = new THREE.HemisphereLight("#66719f", "#2a2925", 0.62);
    scene.add(hemisphere);
    const sunDirection = new THREE.Vector3(site.sunDirection.x, 0.32, site.sunDirection.z).normalize();
    const sun = new THREE.DirectionalLight("#d8aba3", 0.85);
    sun.target.position.set(0, 0, -8);
    sun.position.copy(sun.target.position).addScaledVector(sunDirection, 90);
    sun.castShadow = true;
    sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 36, bottom: -36, near: 10, far: 200 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 2;
    scene.add(sun, sun.target);

    // Consolidated warm architectural light rig: fewer per-fragment point-light loops while preserving every key pool.
    const lamps: Array<[number, number, number, number, number]> = [
      [0, 4.2, -4.5, 18, 12], [0, 4.2, 0, 18, 12], [0, 4.2, 4.5, 18, 12],
      [-3.1, 3.6, -2.5, 14, 11], [3.1, 3.6, -2.5, 14, 11],
      [0, FLOOR + 0.55, -2.2, 6, 9],
      [0, 2.0 + PLINTH, -11.5, 11, 11],
      [0, 2.4, -27, 11, 16],
      [JETTY.x, 1.2, JETTY.end - 0.6, 5, 9],
    ];
    // Uplights washing the four stone corner piers from the plinth (lake-end pair first).
    const uplights: Array<[number, number, number, number, number]> = [
      [-6.45, PLINTH + 0.35, 10.05, 5, 6.5], [6.45, PLINTH + 0.35, 10.05, 5, 6.5],
      [-6.45, PLINTH + 0.35, -10.05, 5, 6.5], [6.45, PLINTH + 0.35, -10.05, 5, 6.5],
    ];
    const lampLights: THREE.PointLight[] = [];
    const uplightLights: THREE.PointLight[] = [];
    const addLamp = (color: string, list: THREE.PointLight[]) => ([x, y, z, intensity, distance]: [number, number, number, number, number]) => {
      const lamp = new THREE.PointLight(color, intensity, distance, 2);
      lamp.position.set(x, y, z);
      lamp.userData.base = intensity;
      list.push(lamp);
      scene.add(lamp);
    };
    lamps.filter((_, index) => index % quality.lampStride === 0).forEach(addLamp("#ffb46a", lampLights));
    uplights.slice(0, quality.uplightCount).forEach(addLamp("#ffc483", uplightLights));
    // A soft key on the dais so the altar, plinth florals and screen read from the aisle and through the gable.
    const daisKey = new THREE.SpotLight("#ffd6a8", 48, 15, 0.5, 0.9, 2);
    daisKey.position.set(0, 5.8 + PLINTH, 3.4);
    daisKey.target.position.set(0, DAIS_TOP + 1.0, 7.6);
    scene.add(daisKey, daisKey.target);

    // Polished marble: a soft, low-resolution mirror over the nave floor, only while the camera is in the hall.
    const floorMirror = new Reflector(new THREE.PlaneGeometry(11.2, 18.0), {
      textureWidth: quality.mirrorWidth,
      textureHeight: quality.mirrorHeight,
      clipBias: 0.003,
      color: new THREE.Color("#fff1df"),
      shader: MARBLE_REFLECTION,
    });
    const mirrorMaterial = floorMirror.material as THREE.ShaderMaterial;
    Object.assign(mirrorMaterial, {
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    tracker.materials.add(mirrorMaterial);
    tracker.geometries.add(floorMirror.geometry);
    floorMirror.rotation.x = -Math.PI / 2;
    floorMirror.position.set(0, FLOOR + 0.003, 0);
    floorMirror.visible = false;
    floorMirror.renderOrder = 1;

    const mirrorHiddenNames = new Set(["landscape", "trees", "far-treeline", "shoreline", "lakeside-jetty", "festoon-lights", "terrace-planting", "lake"]);
    const mirrorHiddenNodes: THREE.Object3D[] = [];
    site.group.traverse((child) => {
      if (mirrorHiddenNames.has(child.name)) mirrorHiddenNodes.push(child);
    });
    let mirrorDirty = true;
    let mirrorTick = 0;
    const lastMirrorPos = new THREE.Vector3(Infinity, Infinity, Infinity);
    const lastMirrorQuat = new THREE.Quaternion();
    const curMirrorPos = new THREE.Vector3();
    const curMirrorQuat = new THREE.Quaternion();
    const mirrorRender = floorMirror.onBeforeRender;
    floorMirror.onBeforeRender = (r, sc, cam, geometry, material, group) => {
      cam.getWorldPosition(curMirrorPos);
      cam.getWorldQuaternion(curMirrorQuat);
      const moved =
        curMirrorPos.distanceToSquared(lastMirrorPos) > 1e-4 ||
        1 - Math.abs(curMirrorQuat.dot(lastMirrorQuat)) > 1e-5;
      mirrorTick += 1;
      if (!mirrorDirty && (!moved || mirrorTick % 2 !== 0)) return;
      mirrorDirty = false;
      lastMirrorPos.copy(curMirrorPos);
      lastMirrorQuat.copy(curMirrorQuat);

      const prevVis = mirrorHiddenNodes.map((node) => node.visible);
      mirrorHiddenNodes.forEach((node) => {
        node.visible = false;
      });
      mirrorRender.call(floorMirror, r, sc, cam, geometry, material, group);
      mirrorHiddenNodes.forEach((node, idx) => {
        node.visible = prevVis[idx]!;
      });
    };
    scene.add(floorMirror);

    let composer: EffectComposer | null = null;
    let bloom: UnrealBloomPass | null = null;
    if (quality.bloom) {
      try {
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), mobile ? 0.38 : 0.44, 0.55, 0.92);
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
      } catch (error) {
        // Post-processing is optional: if the bloom framebuffer cannot be allocated,
        // render the scene directly rather than failing the whole stage.
        console.info("[pavilion] post-processing unavailable; drawing the scene directly", error);
        composer = null;
        bloom = null;
      }
    }

    let disposed = false;
    let failed = false;
    let loaded = false;
    let compileCeiling: number | null = null;
    // `loaded` is captured by the watchdog and loader callbacks, so it must exist above them.
    let readyNotified = false;
    let currentView: View = viewRef.current;
    const occluders: THREE.Object3D[] = [];
    let meshCount = 0;
    let triangleCount = 0;
    type Transition =
      | { kind: "arc"; from: THREE.Spherical; to: THREE.Spherical; fromTarget: THREE.Vector3; toTarget: THREE.Vector3; start: number; duration: number }
      | { kind: "path"; curve: THREE.CatmullRomCurve3; focus: THREE.Vector3; fromDir: THREE.Vector3; toDir: THREE.Vector3; fromLen: number; toLen: number; start: number; duration: number }
      | { kind: "orbit"; from: number; to: number; start: number; duration: number };
    let transition: Transition | null = null;
    let wantsTurning = !reduce && !isInside(viewRef.current);
    let pointerDown = false;
    let fastUntil = 0;
    let dirtyFrames = 4;
    const boostMotion = (ms = 900) => {
      fastUntil = Math.max(fastUntil, performance.now() + ms);
    };
    const markDirty = (count = 3) => {
      dirtyFrames = Math.max(dirtyFrames, count);
    };

    // Two lighting moods matching the Blender setups: the blue-hour wedding (default) and a clear afternoon,
    // where the sun and sky carry the scene and the lamps, uplights and emitters drop to a faint glow.
    const duskSun = sun.position.clone();
    const setDaylight = (on: boolean) => {
      site.setDaylight(on);
      hemisphere.color.set(on ? "#c9dcf2" : "#66719f");
      hemisphere.groundColor.set(on ? "#6d6550" : "#2a2925");
      hemisphere.intensity = on ? 1.05 : 0.62;
      sun.color.set(on ? "#fff0dc" : "#d8aba3");
      sun.intensity = on ? 2.7 : 0.85;
      if (on) sun.position.copy(sun.target.position).addScaledVector(DAY_SUN, 90);
      else sun.position.copy(duskSun);
      lampLights.forEach((lamp) => (lamp.intensity = lamp.userData.base * (on ? 0.14 : 1)));
      uplightLights.forEach((lamp) => (lamp.intensity = on ? 0 : lamp.userData.base));
      daisKey.intensity = on ? 14 : 48;
      tracker.emitters?.forEach((material) => (material.emissiveIntensity = material.userData.emission * (on ? 0.32 : 1)));
      const fog = scene.fog as THREE.Fog;
      fog.color.set(on ? "#b9c7d6" : "#3e4466");
      fog.near = on ? 120 : 70;
      fog.far = on ? 950 : 520;
      renderer.toneMappingExposure = on ? 1.0 : 1.12;
      scene.environmentIntensity = on ? 0.95 : 0.72;
      if (bloom) {
        bloom.strength = on ? 0.14 : mobile ? 0.38 : 0.44;
        bloom.threshold = on ? 0.98 : 0.92;
      }
      if (on) {
        if (!dayEnv) dayEnv = pmrem.fromScene(site.environmentScene, 0.02);
        scene.environment = dayEnv.texture;
      } else {
        scene.environment = duskEnv.texture;
      }
      mirrorDirty = true;
      renderer.shadowMap.needsUpdate = true;
      markDirty(4);
    };
    let spin = 0;

    const fail = (failure: Failure) => {
      if (disposed || failed) return;
      failed = true;
      console.warn(`[pavilion] 3D fallback: ${failure.code}`, failure.detail ?? "");
      onFailureRef.current(failure);
    };

    const snap = (next: View) => {
      const pose = poseFor(next, camera.aspect || 1.6);
      camera.position.copy(pose.position);
      controls.target.copy(pose.target);
      camera.lookAt(controls.target);
      controls.update();
    };

    const setView = (next: View, immediate = false) => {
      boostMotion(1200);
      const previous = currentView;
      currentView = next;
      applyLimits(next);
      camera.fov = isInside(next) ? (camera.aspect < 0.82 ? 62 : 52) : camera.aspect < 0.82 ? 44 : 36;
      camera.updateProjectionMatrix();
      site.invalidateWater();
      mirrorDirty = true;
      markDirty(4);
      if (immediate || reduce || !loaded) {
        transition = null;
        snap(next);
        return;
      }
      const pose = poseFor(next, camera.aspect || 1.6);
      const start = performance.now();
      const fromTarget = controls.target.clone();
      const entering = isInside(next) && !isInside(previous);
      const leaving = isInside(previous) && !isInside(next);
      const indoors = isInside(previous) && isInside(next) && previous !== next;
      if (entering || leaving || indoors) {
        // Walks follow the lantern walk, the porch and the aisle so the camera never cuts through glass or seating.
        const navePose = poseFor("nave", camera.aspect || 1.6).position;
        let points: THREE.Vector3[];
        if (indoors) {
          points = [camera.position.clone(), ...(next === "altar" ? AISLE_WALK : [...AISLE_WALK].reverse()), pose.position];
        } else {
          const room = entering ? next : previous;
          const exterior = entering ? camera.position.clone() : pose.position;
          const inside = entering ? pose.position : camera.position.clone();
          points = [exterior, ...approachChain(exterior), ...ENTRY_WALK, ...(room === "altar" ? [navePose, ...AISLE_WALK] : []), inside];
          if (leaving) points.reverse();
        }
        const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.5);
        transition = {
          kind: "path",
          curve,
          focus: previous === "altar" ? DOOR_FOCUS : WALK_FOCUS,
          fromDir: fromTarget.clone().sub(camera.position).normalize(),
          toDir: pose.target.clone().sub(pose.position).normalize(),
          fromLen: fromTarget.distanceTo(camera.position),
          toLen: pose.target.distanceTo(pose.position),
          start,
          duration: THREE.MathUtils.clamp(curve.getLength() * 60, indoors ? 2600 : 2800, 5600),
        };
        return;
      }
      const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(fromTarget));
      const to = new THREE.Spherical().setFromVector3(pose.position.clone().sub(pose.target));
      let delta = to.theta - from.theta;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      to.theta = from.theta + delta;
      transition = { kind: "arc", from, to, fromTarget, toTarget: pose.target, start, duration: 1500 + Math.abs(delta) * 260 };
    };

    const spherical = new THREE.Spherical();
    const offset = new THREE.Vector3();
    const orbitTo = (theta: number) => {
      offset.copy(camera.position).sub(controls.target);
      spherical.setFromVector3(offset);
      spherical.theta = theta;
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
      camera.lookAt(controls.target);
    };
    const rotate = (radians: number, animate: boolean) => {
      boostMotion(950);
      offset.copy(camera.position).sub(controls.target);
      const theta = new THREE.Spherical().setFromVector3(offset).theta;
      if (!animate || reduce) {
        transition = null;
        orbitTo(theta + radians);
        controls.update();
        return;
      }
      const base = transition?.kind === "orbit" ? transition.to : theta;
      transition = { kind: "orbit", from: theta, to: base + radians, start: performance.now(), duration: 760 };
    };

    handleRef.current = {
      setView,
      rotate,
      setTurning: (on) => {
        wantsTurning = on;
        if (!on) {
          spin = 0;
          controls.autoRotate = false;
        }
      },
      setDaylight,
    };

    const onStart = () => {
      boostMotion(1200);
      if (transition?.kind !== "path") transition = null;
      // A grab stops the idle turn at once so it never fights the visitor's hand.
      wantsTurning = false;
      spin = 0;
      controls.autoRotate = false;
      setTurningState(false);
      lastInteraction.current = performance.now();
      resumeArmed.current = !userPaused.current && !reduce;
    };
    const onEnd = () => {
      boostMotion(900);
      site.invalidateWater();
      lastInteraction.current = performance.now();
    };
    controls.addEventListener("start", onStart);
    controls.addEventListener("end", onEnd);

    const grab = () => {
      pointerDown = true;
      boostMotion(1200);
      wantsTurning = false;
      spin = 0;
      controls.autoRotate = false;
      setTurningState(false);
      host.classList.add("is-grabbing");
    };
    const release = () => {
      if (pointerDown) {
        pointerDown = false;
        boostMotion(900);
        site.invalidateWater();
      }
      host.classList.remove("is-grabbing");
    };
    const onWheel = () => boostMotion(900);
    canvas.addEventListener("pointerdown", grab);
    canvas.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);

    const onKeyDown = (event: KeyboardEvent) => {
      const steps: Record<string, () => void> = {
        ArrowLeft: () => rotate(-0.2, false),
        ArrowRight: () => rotate(0.2, false),
        "+": () => controls.dollyIn(1.1),
        "=": () => controls.dollyIn(1.1),
        "-": () => controls.dollyOut(1.1),
      };
      const step = steps[event.key];
      if (!step) return;
      event.preventDefault();
      onStart();
      step();
      controls.update();
    };
    host.addEventListener("keydown", onKeyDown);

    // Losing the GPU is not the same as an unsupported browser: the context can come back.
    let contextLost = false;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      onFailureRef.current({ code: "context-lost", detail: "webglcontextlost" });
    };
    const onContextRestored = () => {
      contextLost = false;
      site.invalidateWater();
      mirrorDirty = true;
      markDirty(4);
      renderer.shadowMap.needsUpdate = true;
      onRestoreRef.current();
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    const resize = () => {
      const width = host.clientWidth || 1;
      const height = host.clientHeight || 1;
      renderer.setSize(width, height, false);
      composer?.setPixelRatio(renderer.getPixelRatio());
      composer?.setSize(width, height);
      camera.aspect = width / height;
      if (!transition) setView(viewRef.current, true);
      else camera.updateProjectionMatrix();
      markDirty(3);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    let visible = true;
    const intersection = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) markDirty(2);
    });
    intersection.observe(host);

    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_PATH);
    loader.setDRACOLoader(draco);
    // A decoder worker that never answers must surface as a failure, not as an endless spinner.
    const loadWatchdog = window.setTimeout(() => {
      if (!loaded) fail({ code: "timeout", detail: "the GLB or its Draco decoder did not settle within 24 s" });
    }, 24_000);
    const begin = () =>
      loader.load(
      GLB_SRC,
      (gltf) => {
        window.clearTimeout(loadWatchdog);
        if (disposed || failed) return;
        let meshes = 0;
        gltf.scene.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          meshes += 1;
          meshCount += 1;
          const geometry = node.geometry;
          triangleCount += (geometry.index ? geometry.index.count : geometry.attributes.position?.count ?? 0) / 3;
          tracker.geometries.add(node.geometry);
          // Mesh names are <Group>-<Material>, e.g. "Glazing-Glass.Clear", "Lights-Light.Lamp".
          const glass = /Glass\./.test(node.name);
          const emitter = /Light\.|Crystal\./.test(node.name);
          node.castShadow = !glass && !emitter;
          node.receiveShadow = !emitter;
          node.material = Array.isArray(node.material)
            ? node.material.map((material) => tuneMaterial(material, tracker))
            : tuneMaterial(node.material, tracker);
          if (!glass && !emitter) occluders.push(node);
        });
        if (meshes === 0) {
          fail({ code: "model-load", detail: "the Round 09 GLB contains no meshes" });
          return;
        }
        console.info(`[pavilion] parsed ${meshes} meshes, ${Math.round(triangleCount).toLocaleString()} triangles`);
        // The round 09 GLB is authored in scene coordinates: grade at y = 0, nave floor at FLOOR.
        gltf.scene.position.y = 0;
        gltf.scene.updateMatrixWorld(true);
        // Its many PBR materials under the full lamp rig make large shaders. Compile them in the background
        // (KHR_parallel_shader_compile) while the site keeps rendering, so the first frame does not stall the page.
        // Programs are compiled for an offscreen target, which is how the composer and mirror passes draw them.
        const reveal = () => {
          if (disposed || failed) return;
          scene.add(gltf.scene);
          site.invalidateWater();
          mirrorDirty = true;
          renderer.shadowMap.needsUpdate = true;
          loaded = true;
          setView(viewRef.current, true);
        };
        if (!quality.backgroundCompile) {
          reveal();
          return;
        }
        const previousTarget = renderer.getRenderTarget();
        let compiling: Promise<unknown> = Promise.resolve();
        try {
          if (composer) renderer.setRenderTarget(composer.readBuffer);
          compiling = renderer.compileAsync(gltf.scene, camera, scene);
        } catch (error) {
          console.warn("[pavilion] background shader compile unavailable", error);
        } finally {
          renderer.setRenderTarget(previousTarget);
        }
        // compileAsync waits on KHR_parallel_shader_compile; a driver that never
        // reports completion would otherwise hide a finished model behind a spinner.
        let revealed = false;
        const once = () => {
          if (revealed || disposed || failed) return;
          revealed = true;
          reveal();
        };
        compileCeiling = window.setTimeout(() => {
          console.warn("[pavilion] shader compile did not report completion; drawing the first frame directly");
          once();
        }, 8000);
        compiling.then(
          () => {
            if (compileCeiling) window.clearTimeout(compileCeiling);
            once();
          },
          (error) => {
            if (compileCeiling) window.clearTimeout(compileCeiling);
            console.warn("[pavilion] background shader compile failed; compiling on first frame", error);
            once();
          },
        );
      },
        undefined,
        (error) => {
          window.clearTimeout(loadWatchdog);
          const detail = describe(error);
          fail({ code: /draco|decoder/i.test(detail) ? "decoder-error" : "model-load", detail });
        },
      );
    // Confirm the local decoder files before the GLB, so a blocked or missing
    // decoder is reported as `decoder-error` rather than a generic download error.
    const decoderPreflight = async () => {
      for (const file of ["draco_wasm_wrapper.js", "draco_decoder.wasm"]) {
        const response = await fetch(`${DRACO_PATH}${file}`, { cache: "force-cache" });
        if (!response.ok) throw new Error(`${file} returned HTTP ${response.status}`);
      }
    };
    decoderPreflight().then(begin, (error) => {
      window.clearTimeout(loadWatchdog);
      fail({ code: "decoder-error", detail: describe(error) });
    });

    const projected = new THREE.Vector3();
    const raycaster = new THREE.Raycaster();
    const tagPoints = TAGS.map((tag) => new THREE.Vector3(...tag.at));
    const hidden = TAGS.map(() => false);
    let frameCount = 0;
    const updateTags = () => {
      if (!showTagsRef.current) return;
      const width = host.clientWidth;
      const height = host.clientHeight;
      const checkOcclusion = frameCount % 12 === 0;
      TAGS.forEach((tag, i) => {
        const element = tagRefs.current[i];
        if (!element) return;
        let show = loaded && tag.views.includes(currentView) && !(transition && transition.kind !== "orbit");
        if (show) {
          projected.copy(tagPoints[i]!).project(camera);
          show = projected.z < 1 && Math.abs(projected.x) < 0.86 && projected.y < 0.8 && projected.y > -0.62;
          if (show && checkOcclusion) {
            const distance = camera.position.distanceTo(tagPoints[i]!);
            raycaster.set(camera.position, tagPoints[i]!.clone().sub(camera.position).normalize());
            raycaster.far = Math.max(0, distance - 0.6);
            hidden[i] = raycaster.intersectObjects(occluders, false).length > 0;
          }
          show = show && !hidden[i];
          if (show) element.style.transform = `translate(${((projected.x + 1) / 2) * width}px, ${((1 - projected.y) / 2) * height}px)`;
        }
        element.style.opacity = show ? "1" : "0";
      });
    };

    const updateDial = () => {
      offset.copy(camera.position).sub(controls.target);
      const degrees = THREE.MathUtils.radToDeg(Math.atan2(offset.x, offset.z));
      dialRef.current?.setAttribute("transform", `rotate(${degrees.toFixed(1)})`);
      const heading = Math.round((degrees + 360) % 360);
      const slider = sliderRef.current;
      if (slider && slider.getAttribute("aria-valuenow") !== String(heading)) {
        slider.setAttribute("aria-valuenow", String(heading));
        slider.setAttribute("aria-valuetext", `${heading} degrees`);
      }
    };

    const look = new THREE.Vector3();
    const ahead = new THREE.Vector3();
    const stepTransition = (now: number) => {
      if (!transition) return;
      const amount = ease((now - transition.start) / transition.duration);
      if (transition.kind === "arc") {
        const { from, to } = transition;
        controls.target.lerpVectors(transition.fromTarget, transition.toTarget, amount);
        spherical.set(
          THREE.MathUtils.lerp(from.radius, to.radius, amount) * (1 + 0.12 * Math.sin(Math.PI * amount)),
          THREE.MathUtils.lerp(from.phi, to.phi, amount) - 0.06 * Math.sin(Math.PI * amount),
          THREE.MathUtils.lerp(from.theta, to.theta, amount),
        );
        camera.position.copy(controls.target).add(offset.setFromSpherical(spherical));
      } else if (transition.kind === "path") {
        const { curve } = transition;
        curve.getPointAt(amount, camera.position);
        const focusDir = ahead.copy(transition.focus).sub(camera.position).normalize();
        look.copy(transition.fromDir).lerp(focusDir, smooth(0, 0.25, amount)).lerp(transition.toDir, smooth(0.8, 1, amount));
        if (look.lengthSq() < 1e-6) look.copy(focusDir);
        look.normalize();
        controls.target.copy(camera.position).addScaledVector(look, THREE.MathUtils.lerp(transition.fromLen, transition.toLen, amount));
      } else {
        orbitTo(THREE.MathUtils.lerp(transition.from, transition.to, amount));
      }
      if (amount >= 1) transition = null;
    };

    const timer = new THREE.Timer();
    timer.connect(document);
    let frame = 0;
    let slowWindowSum = 0;
    let slowWindowCount = 0;
    let dprAdjusted = false;
    let lastDrawTime = 0;
    let lastCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
    let lastCamQuat = new THREE.Quaternion();
    controls.addEventListener("change", () => markDirty(4));

    const render = (timestamp?: number) => {
      if (disposed) return;
      frame = requestAnimationFrame(render);
      timer.update(timestamp);
      const delta = Math.min(timer.getDelta(), 0.1);
      if (contextLost) {
        // Some drivers restore the context silently; watch the context itself rather
        // than waiting for a webglcontextrestored event that may never arrive.
        if (!renderer.getContext().isContextLost()) {
          contextLost = false;
          site.invalidateWater();
          mirrorDirty = true;
          renderer.shadowMap.needsUpdate = true;
          markDirty(4);
          onRestoreRef.current();
        }
        return;
      }
      // Allow the initial loaded frame to render & notify ready even while offscreen
      // on the homepage so scrolling down reveals the live 3D pavilion immediately.
      const needsInitialReveal = loaded && !readyNotified;
      if ((!visible || document.hidden) && !needsInitialReveal) return;
      const now = performance.now();

      const inFastMode = Boolean(transition) || pointerDown || now < fastUntil || needsInitialReveal || dirtyFrames > 0;
      if (!inFastMode) {
        // Passive exterior turntable runs smoothly at ~30 fps; completely stationary views pace water ripples at ~12 fps.
        const passiveInterval = wantsTurning && loaded && !isInside(currentView) ? 32 : 84;
        if (lastDrawTime > 0 && now - lastDrawTime < passiveInterval) return;
      }
      const stepDelta = lastDrawTime > 0 ? Math.min(Math.max((now - lastDrawTime) / 1000, delta), 0.1) : delta;

      stepTransition(now);
      if (
        !wantsTurning &&
        resumeArmed.current &&
        !userPaused.current &&
        !reduce &&
        loaded &&
        !transition &&
        !isInside(currentView) &&
        now - lastInteraction.current > IDLE_RESUME_MS
      ) {
        resumeArmed.current = false;
        wantsTurning = true;
        setTurningState(true);
      }
      // The idle turn eases in and out rather than starting or stopping at full speed.
      const spinTarget = wantsTurning && !transition && loaded && !isInside(currentView) ? 1 : 0;
      spin += (spinTarget - spin) * (1 - Math.exp(-stepDelta * 1.4));
      controls.autoRotate = spin > 0.003;
      controls.autoRotateSpeed = -0.7 * spin;
      if (transition) camera.lookAt(controls.target);
      else controls.update(stepDelta);

      const camMoved =
        camera.position.distanceToSquared(lastCamPos) > 1e-6 ||
        1 - Math.abs(camera.quaternion.dot(lastCamQuat)) > 1e-6;
      const isAnimating = Boolean(transition) || controls.autoRotate || camMoved || needsInitialReveal || dirtyFrames > 0;
      if (dirtyFrames > 0) dirtyFrames -= 1;
      lastCamPos.copy(camera.position);
      lastCamQuat.copy(camera.quaternion);
      lastDrawTime = now;
      frameCount += 1;

      // Adaptive DPR: if sustained active frame intervals exceed 22 ms on a high-DPR display, step DPR down to 1.0.
      if (isAnimating && loaded && !dprAdjusted && renderer.getPixelRatio() > 1.05 && delta > 0 && delta < 0.095) {
        slowWindowSum += delta * 1000;
        slowWindowCount += 1;
        if (slowWindowCount >= 24) {
          if (slowWindowSum / slowWindowCount > 22) {
            renderer.setPixelRatio(1);
            const width = host.clientWidth || 1;
            const height = host.clientHeight || 1;
            renderer.setSize(width, height, false);
            composer?.setPixelRatio(1);
            composer?.setSize(width, height);
            dprAdjusted = true;
          }
          slowWindowSum = 0;
          slowWindowCount = 0;
        }
      }

      const eye = camera.position;
      floorMirror.visible = quality.mirror && loaded && Math.abs(eye.x) < 6.2 && eye.z > -14.6 && eye.z < 9.6 && eye.y < 6.5;
      site.update(reduce ? 0 : timer.getElapsed(), camera);

      try {
        if (composer) composer.render(delta);
        else renderer.render(scene, camera);
      } catch (error) {
        fail({ code: "render-error", detail: describe(error) });
        return;
      }
      updateTags();
      updateDial();
      if (loaded && !readyNotified) {
        readyNotified = true;
        lastInteraction.current = now;
        setReady(true);
        onReadyRef.current({
          meshes: meshCount,
          triangles: Math.round(triangleCount),
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
        });
      }
    };
    render();

    return () => {
      disposed = true;
      window.clearTimeout(loadWatchdog);
      if (compileCeiling) window.clearTimeout(compileCeiling);
      cancelAnimationFrame(frame);
      timer.dispose();
      resizeObserver.disconnect();
      intersection.disconnect();
      controls.removeEventListener("start", onStart);
      controls.removeEventListener("end", onEnd);
      canvas.removeEventListener("pointerdown", grab);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      host.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      controls.dispose();
      const textures = new Set(tracker.textures);
      tracker.geometries.forEach((geometry) => geometry.dispose());
      tracker.materials.forEach((material) => disposeMaterial(material, textures));
      textures.forEach((texture) => texture.dispose());
      scene.traverse((node) => {
        if (node instanceof THREE.InstancedMesh) node.dispose();
      });
      duskEnv.dispose();
      dayEnv?.dispose();
      floorMirror.dispose();
      pmrem.dispose();
      draco.dispose();
      composer?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      handleRef.current = null;
    };
  }, []);

  const step = (direction: number) => {
    noteInteraction();
    setTurningState(false);
    handleRef.current?.rotate(direction * (Math.PI / 4), true);
  };
  const reset = () => {
    noteInteraction();
    setTurningState(false);
    handleRef.current?.setView(viewRef.current);
  };
  const toggleTurn = () => {
    userPaused.current = turning;
    resumeArmed.current = false;
    setTurningState(!turning);
  };
  const onDialKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();
    noteInteraction();
    setTurningState(false);
    handleRef.current?.rotate((event.key === "ArrowLeft" ? -1 : 1) * (Math.PI / 12), true);
  };
  const onDialDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX };
    noteInteraction();
    setTurningState(false);
  };
  const onDialMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    handleRef.current?.rotate((event.clientX - drag.current.x) * 0.014, false);
    drag.current.x = event.clientX;
    lastInteraction.current = performance.now();
  };
  const onDialUp = () => {
    drag.current = null;
  };

  return (
    <div className="pv3">
      <div
        ref={hostRef}
        className="pv3-stage"
        role="group"
        tabIndex={0}
        aria-label="Interactive 3D pavilion. Drag to rotate, pinch or scroll to zoom, or use the left and right arrow keys to rotate."
        style={HOST_STYLE}
      />
      <div className="pv3-vignette" aria-hidden="true" />
      <div className="pv3-tags" aria-hidden="true">
        {TAGS.map((tag, i) => (
          <div
            key={tag.text}
            className="pv3-tag"
            ref={(element) => {
              tagRefs.current[i] = element;
            }}
          >
            <i />
            <span>{tag.text}</span>
          </div>
        ))}
      </div>
      <div className={`pv3-dock${ready ? " is-ready" : ""}`} role="group" aria-label="Rotate the pavilion">
        <button type="button" className="pv3-step" aria-label="Rotate left" title="Rotate left" onClick={() => step(-1)}>
          <RotateCcw />
        </button>
        <div
          ref={sliderRef}
          className="pv3-dial"
          role="slider"
          tabIndex={0}
          aria-label="Pavilion heading. Drag sideways or use arrow keys to rotate."
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={0}
          onKeyDown={onDialKey}
          onPointerDown={onDialDown}
          onPointerMove={onDialMove}
          onPointerUp={onDialUp}
          onPointerCancel={onDialUp}
        >
          <svg viewBox="-30 -30 60 60" aria-hidden="true">
            <circle r="27" className="pv3-ring" />
            {Array.from({ length: 24 }, (_, i) => (
              <line key={i} x1="0" y1="-27" x2="0" y2={i % 6 === 0 ? -22.5 : -25} transform={`rotate(${i * 15})`} />
            ))}
            <g ref={dialRef}>
              <rect x="-5.6" y="-9" width="11.2" height="18" className="pv3-hall" />
              <rect x="-3.75" y="-14.05" width="7.5" height="5.05" className="pv3-porch" />
              <line x1="-5.6" y1="9" x2="5.6" y2="9" className="pv3-gable" />
              <line x1="0" y1="-15" x2="0" y2="-24" className="pv3-walk" />
            </g>
            <path d="M0 23.5 L3.4 29 L-3.4 29 Z" className="pv3-eye" />
          </svg>
        </div>
        <button type="button" className="pv3-step" aria-label="Rotate right" title="Rotate right" onClick={() => step(1)}>
          <RotateCw />
        </button>
        <button type="button" aria-label="Reset view" title="Reset view" onClick={reset}>
          <Focus />
        </button>
        <button
          type="button"
          className="pv3-mood"
          aria-pressed={daylight}
          aria-label={daylight ? "Show the blue-hour evening" : "Show the pavilion in daylight"}
          title={daylight ? "Evening" : "Daylight"}
          onClick={() => {
            noteInteraction();
            setDaylightState(!daylight);
          }}
        >
          {daylight ? <MoonStar /> : <Sun />}
        </button>
        <button
          type="button"
          className="pv3-labels"
          aria-pressed={showTags}
          aria-label={showTags ? "Hide architectural labels" : "Show architectural labels"}
          title={showTags ? "Hide labels" : "Architectural labels"}
          onClick={() => setShowTags((v) => !v)}
        >
          <MapPin />
        </button>
        <button
          type="button"
          className="pv3-turn"
          aria-pressed={turning}
          aria-label={turning ? "Pause the slow turn" : "Turn the pavilion slowly"}
          onClick={toggleTurn}
        >
          {turning ? <Pause /> : <Play />}
          <span>{turning ? "Pause" : "Turn"}</span>
        </button>
      </div>
    </div>
  );
}
