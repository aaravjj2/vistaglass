import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

type Mood = "dusk" | "day";
type Status = "loading" | "ready" | "error";

interface Palette {
  sky: [string, string, string];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  fillColor: string;
  fillIntensity: number;
  fillPosition: [number, number, number];
  fog: string;
  fogNear: number;
  fogFar: number;
  exposure: number;
}

const PALETTES: Record<Mood, Palette> = {
  dusk: {
    sky: ["#454c42", "#c7c7b1", "#ad8462"],
    hemiSky: "#d5dcc8",
    hemiGround: "#524d42",
    hemiIntensity: 1.3,
    sunColor: "#fff0d8",
    sunIntensity: 2.8,
    sunPosition: [-24, 32, 18],
    fillColor: "#cbd8cc",
    fillIntensity: 0.9,
    fillPosition: [-28, 14, -30],
    fog: "#1b2836",
    fogNear: 120,
    fogFar: 320,
    exposure: 1.08,
  },
  day: {
    sky: ["#a8c6e0", "#d8e4ea", "#c9bfa8"],
    hemiSky: "#dceaf6",
    hemiGround: "#4d4838",
    hemiIntensity: 0.8,
    sunColor: "#fff3d8",
    sunIntensity: 2.6,
    sunPosition: [42, 48, 24],
    fillColor: "#b9d2e8",
    fillIntensity: 0.45,
    fillPosition: [-34, 20, -28],
    fog: "#c3d4df",
    fogNear: 170,
    fogFar: 460,
    exposure: 0.95,
  },
};

const VIEWS = {
  approach: {
    label: "Approach",
    detail: "A low terrace leads to the glazed entrance and the first view along the aisle.",
    position: new THREE.Vector3(24, 15, 33),
    target: new THREE.Vector3(0, 2.3, 0),
  },
  roof: {
    label: "Roofline",
    detail: "Bronze ribs carry the glass up to the ridge and keep the nave free of columns.",
    position: new THREE.Vector3(-18, 24, 18),
    target: new THREE.Vector3(0, 4.2, 0),
  },
  nave: {
    label: "Ceremony aisle",
    detail: "Through the entrance, the central aisle leads to the ceremony setting at the far gable.",
    position: new THREE.Vector3(0.45, 3.4, 17),
    target: new THREE.Vector3(0, 3.4, 0),
  },
} as const;
type View = keyof typeof VIEWS;
const VIEW_IDS = ["approach", "roof", "nave"] as const;
const MIN_RADIUS = 11;
const MAX_RADIUS = 135;

function gradientEnvironment(palette: Palette) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const gradient = context.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, palette.sky[0]);
  gradient.addColorStop(0.52, palette.sky[1]);
  gradient.addColorStop(0.62, palette.sky[2]);
  gradient.addColorStop(1, palette.hemiGround);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface StageHandle {
  setSpin: (value: boolean) => void;
  setWire: (value: boolean) => void;
  setMood: (value: Mood) => void;
  setView: (value: View) => void;
}

export function ModelStage({ src = "/models/vistaglass-pavilion.glb" }: { src?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<StageHandle | null>(null);
  // the scene loads asynchronously; these mirror the latest UI state so a toggle
  // pressed before the GLB arrives is applied to the model, not lost
  const spinRef = useRef(true);
  const wireRef = useRef(false);
  const moodRef = useRef<Mood>("dusk");
  const viewRef = useRef<View>("approach");
  const [status, setStatus] = useState<Status>("loading");
  const [progress, setProgress] = useState(0);
  const [spin, setSpin] = useState(true);
  const [wire, setWire] = useState(false);
  const [mood, setMood] = useState<Mood>("dusk");
  const [view, setView] = useState<View>("approach");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSpin(false);
    }
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setStatus("error");
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(host.clientWidth || 960, host.clientHeight || 600, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = PALETTES.dusk.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = "model-stage__canvas";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.4, 900);
    camera.position.copy(VIEWS[viewRef.current].position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(VIEWS[viewRef.current].target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = MIN_RADIUS;
    controls.maxDistance = MAX_RADIUS;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI / 2 - 0.01;
    controls.autoRotateSpeed = 0.55;
    // a rebuilt scene starts from the current state, not the default: after a
    // retry the pressed Auto-rotate chip must still turn the model
    controls.autoRotate = spinRef.current;
    controls.update();

    const pmrem = new THREE.PMREMGenerator(renderer);
    let environmentTexture: THREE.Texture | null = null;
    let environmentTarget: THREE.Texture | null = null;

    const hemi = new THREE.HemisphereLight(PALETTES.dusk.hemiSky, PALETTES.dusk.hemiGround, PALETTES.dusk.hemiIntensity);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(PALETTES.dusk.sunColor, PALETTES.dusk.sunIntensity);
    sun.position.set(...PALETTES.dusk.sunPosition);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 46;
    sun.shadow.camera.bottom = -46;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 220;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(PALETTES.dusk.fillColor, PALETTES.dusk.fillIntensity);
    fill.position.set(...PALETTES.dusk.fillPosition);
    scene.add(fill);

    scene.fog = new THREE.Fog(PALETTES.dusk.fog, PALETTES.dusk.fogNear, PALETTES.dusk.fogFar);

    const meshes: THREE.Mesh[] = [];
    const materials = new Set<THREE.Material>();
    const limestone = new THREE.MeshStandardMaterial({ color: "#a8a190", roughness: 0.85 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(25.5, 1.25, 24.5), limestone);
    plinth.position.set(0, -0.64, 0);
    plinth.receiveShadow = true;
    scene.add(plinth);
    meshes.push(plinth);
    materials.add(limestone);

    const applyWire = (value: boolean) => {
      for (const material of materials) {
        if ("wireframe" in material) {
          (material as THREE.MeshStandardMaterial).wireframe = value;
        }
      }
    };

    let builtMood: Mood | null = null;
    const applyMood = (next: Mood) => {
      const palette = PALETTES[next];
      hemi.color.set(palette.hemiSky);
      hemi.groundColor.set(palette.hemiGround);
      hemi.intensity = palette.hemiIntensity;
      sun.color.set(palette.sunColor);
      sun.intensity = palette.sunIntensity;
      sun.position.set(...palette.sunPosition);
      renderer.shadowMap.needsUpdate = true;
      fill.color.set(palette.fillColor);
      fill.intensity = palette.fillIntensity;
      fill.position.set(...palette.fillPosition);
      (scene.fog as THREE.Fog).color.set(palette.fog);
      (scene.fog as THREE.Fog).near = palette.fogNear;
      (scene.fog as THREE.Fog).far = palette.fogFar;
      renderer.toneMappingExposure = palette.exposure;
      for (const material of materials) {
        if (material instanceof THREE.MeshStandardMaterial) {
          material.envMapIntensity = next === "day" ? 0.9 : 0.6;
        }
      }

      if (next === builtMood) return;
      builtMood = next;
      const gradient = gradientEnvironment(palette);
      if (gradient) {
        environmentTexture?.dispose();
        environmentTarget?.dispose();
        environmentTarget = pmrem.fromEquirectangular(gradient).texture;
        scene.environment = environmentTarget;
        environmentTexture = gradient;
      }
    };
    applyMood(moodRef.current);

    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath("/draco/");
    loader.setDRACOLoader(draco);

    let disposed = false;
    loader.load(
      src,
      (gltf) => {
        if (disposed) return;
        gltf.scene.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          meshes.push(node);
          // Exhibit the building on a stone base. The site film carries the wider landscape.
          node.visible = /^(Pavilion|Furnishing|AltarFlorals)/.test(node.name);
          node.receiveShadow = true;
          const list = Array.isArray(node.material) ? node.material : [node.material];
          node.castShadow = node.visible && !list.some((material) => material.transparent);
          for (const material of list) {
            materials.add(material);
            if (material instanceof THREE.MeshStandardMaterial && material.name.startsWith("GLB.Glass")) {
              material.opacity = material.name.endsWith("Roof") ? 0.3 : 0.22;
            }
          }
        });
        scene.add(gltf.scene);
        renderer.shadowMap.needsUpdate = true;
        setStatus("ready");
        // the toggles may already be set by the time the model lands
        applyWire(wireRef.current);
        applyMood(moodRef.current);
      },
      (event) => {
        if (!disposed && event.total > 0) setProgress(Math.min(1, event.loaded / event.total));
      },
      () => {
        if (!disposed) setStatus("error");
      },
    );

    let destination: View | null = null;
    const orbitOffset = new THREE.Vector3();
    const orbit = new THREE.Spherical();
    const guideOrbit = new THREE.Spherical();
    const onStart = () => {
      destination = null;
      setSpin(false);
    };
    controls.addEventListener("start", onStart);

    const onKey = (event: KeyboardEvent) => {
      const offset = camera.position.clone().sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      let handled = true;
      switch (event.key) {
        case "ArrowLeft":
          spherical.theta -= 0.12;
          break;
        case "ArrowRight":
          spherical.theta += 0.12;
          break;
        case "ArrowUp":
          spherical.phi = Math.max(controls.minPolarAngle, spherical.phi - 0.08);
          break;
        case "ArrowDown":
          spherical.phi = Math.min(controls.maxPolarAngle, spherical.phi + 0.08);
          break;
        case "+":
        case "=":
          spherical.radius = Math.max(MIN_RADIUS, spherical.radius * 0.92);
          break;
        case "-":
        case "_":
          spherical.radius = Math.min(MAX_RADIUS, spherical.radius * 1.08);
          break;
        default:
          handled = false;
      }
      if (!handled) return;
      event.preventDefault();
      destination = null;
      setSpin(false);
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
      camera.lookAt(controls.target);
      controls.update();
    };
    host.addEventListener("keydown", onKey);

    // a lost context leaves a black canvas otherwise: surface it instead
    const canvas = renderer.domElement;
    let contextLost = false;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      setStatus("error");
    };
    canvas.addEventListener("webglcontextlost", onContextLost);

    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = camera.aspect < 1.2 ? 48 : 37;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    let visible = true;
    const intersection = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    intersection.observe(host);

    let frame = 0;
    let last = performance.now();
    const render = () => {
      if (contextLost) return;
      frame = requestAnimationFrame(render);
      const now = performance.now();
      const delta = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden) return;
      if (destination) {
        const { position, target } = VIEWS[destination];
        const blend = 1 - Math.exp(-delta * 6);
        orbit.setFromVector3(orbitOffset.copy(camera.position).sub(controls.target));
        guideOrbit.setFromVector3(orbitOffset.copy(position).sub(target));
        const angle = guideOrbit.theta - orbit.theta;
        orbit.theta += Math.atan2(Math.sin(angle), Math.cos(angle)) * blend;
        orbit.phi = THREE.MathUtils.lerp(orbit.phi, guideOrbit.phi, blend);
        orbit.radius = THREE.MathUtils.lerp(orbit.radius, guideOrbit.radius, blend);
        controls.target.lerp(target, blend);
        camera.position.copy(controls.target).add(orbitOffset.setFromSpherical(orbit));
        if (camera.position.distanceToSquared(position) < 0.004) {
          camera.position.copy(position);
          controls.target.copy(target);
          destination = null;
        }
      }
      controls.update(delta);
      renderer.render(scene, camera);
    };
    render();

    handleRef.current = {
      setSpin: (value) => {
        if (value) destination = null;
        controls.autoRotate = value;
      },
      setWire: applyWire,
      setMood: applyMood,
      setView: (value) => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          camera.position.copy(VIEWS[value].position);
          controls.target.copy(VIEWS[value].target);
          controls.update();
        } else {
          destination = value;
        }
      },
    };

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      controls.removeEventListener("start", onStart);
      host.removeEventListener("keydown", onKey);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      controls.dispose();
      for (const mesh of meshes) mesh.geometry.dispose();
      for (const material of materials) material.dispose();
      environmentTexture?.dispose();
      environmentTarget?.dispose();
      pmrem.dispose();
      draco.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (canvas.parentElement === host) host.removeChild(canvas);
      handleRef.current = null;
    };
  }, [src, attempt]);

  useEffect(() => {
    wireRef.current = wire;
    handleRef.current?.setWire(wire);
  }, [wire]);

  useEffect(() => {
    moodRef.current = mood;
    handleRef.current?.setMood(mood);
  }, [mood]);

  useEffect(() => {
    spinRef.current = spin;
    handleRef.current?.setSpin(spin);
  }, [spin]);

  const chooseView = useCallback((value: View) => {
    viewRef.current = value;
    setView(value);
    setSpin(false);
    handleRef.current?.setSpin(false);
    handleRef.current?.setView(value);
  }, []);

  const retry = useCallback(() => {
    setStatus("loading");
    setProgress(0);
    setAttempt((value) => value + 1);
  }, []);

  return (
    <div className="model-stage" data-mood={mood}>
      <div className="model-stage__viewport">
        <div
          className="model-stage__host"
          ref={hostRef}
          tabIndex={0}
          role="application"
          aria-roledescription="3D model viewer"
          aria-label="Interactive model of the Glass Pavilion and terrace. Drag to orbit, or use the arrow keys."
        />
        {status === "loading" && (
          <div className="model-stage__loader" role="status" aria-live="polite">
            <span className="model-stage__loader-label">Assembling the model</span>
            <span className="model-stage__bar" aria-hidden="true">
              <span style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
            </span>
            <span className="model-stage__loader-value">{Math.round(progress * 100)}%</span>
          </div>
        )}
        {status === "error" && (
          <div className="model-stage__error" role="alert">
            <img
              className="model-stage__error-image"
              src="/estate/glass-chapel-evening.webp"
              alt="The Glass Pavilion at dusk, lit from within."
              width={1672}
              height={941}
            />
            <div className="model-stage__error-copy">
              <p>The interactive model could not start.</p>
              <p className="model-stage__error-note">
                It may be the connection or this browser&rsquo;s WebGL support. The estate page
                carries the same pavilion in stills.
              </p>
              <button type="button" className="model-chip model-chip--retry" onClick={retry}>
                Try again
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="model-stage__bar-ui">
        <div className="model-stage__viewpoints" role="group" aria-label="Guided viewpoints">
          {VIEW_IDS.map((id) => (
            <button key={id} type="button" aria-pressed={view === id} className="model-view"
              onClick={() => chooseView(id)} disabled={status !== "ready"}>
              {VIEWS[id].label}
            </button>
          ))}
        </div>
        <p className="model-stage__annotation" role="status">{VIEWS[view].detail}</p>
        <details className="model-stage__tools">
          <summary>Orbit and lighting controls</summary>
          <div className="model-stage__controls" role="group" aria-label="Model controls">
          <button
            type="button"
            className="model-chip"
            aria-pressed={spin}
            disabled={status !== "ready"}
            onClick={() => setSpin((v) => !v)}
          >
            Auto-rotate
          </button>
          <button
            type="button"
            className="model-chip"
            aria-pressed={mood === "day"}
            disabled={status !== "ready"}
            onClick={() => setMood(mood === "dusk" ? "day" : "dusk")}
          >
            {mood === "dusk" ? "Daylight" : "Dusk"}
          </button>
          <button
            type="button"
            className="model-chip"
            aria-pressed={wire}
            disabled={status !== "ready"}
            onClick={() => setWire((v) => !v)}
          >
            Wireframe
          </button>
          <button type="button" className="model-chip" disabled={status !== "ready"} onClick={() => chooseView("approach")}>
            Reset view
          </button>
          </div>
          <p className="model-stage__hint">Drag to orbit · pinch to zoom · arrow keys to turn</p>
        </details>
      </div>
    </div>
  );
}
