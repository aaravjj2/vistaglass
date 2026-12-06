/**
 * Graphics capability and failure taxonomy for the pavilion.
 *
 * The hosted test browser and locked-down desktops differ widely, so the page
 * needs to know exactly why 3D is unavailable rather than reporting every
 * failure as "WebGL2 unsupported". A probe runs once per page load; the tier is
 * chosen from its result, and `?tier=1|2|3` overrides it for QA.
 */

export type QualityTier = 1 | 2 | 3;

export type FailureCode =
  | "unsupported-webgl2"
  | "renderer-unavailable"
  | "model-load"
  | "decoder-error"
  | "shader-error"
  | "framebuffer-error"
  | "context-lost"
  | "timeout"
  | "render-error"
  | "unknown";

export interface Failure {
  code: FailureCode;
  detail?: string;
}

export interface Capability {
  webgl2: boolean;
  vendor: string;
  renderer: string;
  /** Software rasteriser (SwiftShader, llvmpipe, Basic Render) rather than a GPU. */
  software: boolean;
  maxTextureSize: number;
  maxSamples: number;
  deviceMemory: number | null;
  hardwareConcurrency: number;
  dpr: number;
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|mesa offscreen/i;

/** Probe a throwaway canvas, then release its context so it cannot starve the stage. */
export function probeWebGL2(): Capability {
  const base: Capability = {
    webgl2: false,
    vendor: "unknown",
    renderer: "unavailable",
    software: false,
    maxTextureSize: 0,
    maxSamples: 0,
    deviceMemory: typeof navigator !== "undefined" && "deviceMemory" in navigator ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory) || null : null,
    hardwareConcurrency: typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 0 : 0,
    dpr: typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
  };

  if (typeof document === "undefined") return base;

  let canvas: HTMLCanvasElement | null = null;
  let gl: WebGL2RenderingContext | null = null;
  try {
    canvas = document.createElement("canvas");
    canvas.width = 8;
    canvas.height = 8;
    gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false, powerPreference: "high-performance" });
    if (!gl) return base;

    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) ?? "unknown");
    const vendor = String(gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR) ?? "unknown");
    return {
      ...base,
      webgl2: true,
      renderer,
      vendor,
      software: SOFTWARE.test(`${renderer} ${vendor}`),
      maxTextureSize: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0,
      maxSamples: Number(gl.getParameter(gl.MAX_SAMPLES)) || 0,
    };
  } catch {
    return base;
  } finally {
    try {
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      /* the probe context is disposable */
    }
    canvas?.remove();
  }
}

/** `?tier=3` etc. Only for QA and explicit user choice; invalid values are ignored. */
export function tierOverride(search: string): QualityTier | null {
  try {
    const value = new URLSearchParams(search).get("tier");
    if (value === "1" || value === "2" || value === "3") return Number(value) as QualityTier;
  } catch {
    /* offline or unusual location */
  }
  return null;
}

export interface TierChoice {
  tier: QualityTier;
  reason: string;
}

/**
 * 1: full GPU rendering. 2: lightweight WebGL2. 3: Blender plates, no WebGL.
 * A software rasteriser is WebGL2 but must not be handed the full scene.
 */
export function chooseTier(capability: Capability, override: QualityTier | null): TierChoice {
  if (override) return { tier: override, reason: "quality tier chosen in the address bar" };
  if (!capability.webgl2) return { tier: 3, reason: "WebGL2 is unavailable in this browser" };
  if (capability.software) return { tier: 2, reason: "WebGL2 is running on a software rasteriser" };
  if (capability.deviceMemory !== null && capability.deviceMemory <= 2) {
    return { tier: 2, reason: "the device reports 2 GB of memory or less" };
  }
  if (capability.maxTextureSize > 0 && capability.maxTextureSize < 4096) {
    return { tier: 2, reason: "the GPU reports a small maximum texture size" };
  }
  return { tier: 1, reason: "hardware WebGL2 with a discrete or integrated GPU" };
}

export const FAILURE_TEXT: Record<FailureCode, { title: string; body: string; retryable: boolean }> = {
  "unsupported-webgl2": {
    title: "This browser has no WebGL2",
    body: "The pavilion is shown as Blender architectural plates. The film, viewpoints and every planning tool still work.",
    retryable: false,
  },
  "renderer-unavailable": {
    title: "The 3D renderer could not start",
    body: "WebGL2 exists but the graphics driver refused a rendering context. Another tab or the driver itself may be holding it.",
    retryable: true,
  },
  "model-load": {
    title: "The pavilion model did not arrive",
    body: "The Round 09 GLB could not be downloaded or parsed. Check the connection, then try again.",
    retryable: true,
  },
  "decoder-error": {
    title: "The model decoder failed",
    body: "The Draco decoder could not be fetched or started, so the compressed pavilion geometry could not be read.",
    retryable: true,
  },
  "shader-error": {
    title: "A shader failed to compile",
    body: "The graphics driver rejected one of the pavilion's shaders. The architectural plates are shown instead.",
    retryable: true,
  },
  "framebuffer-error": {
    title: "Post-processing is unavailable",
    body: "The renderer could not allocate its bloom framebuffer, so the scene is drawn without post-processing.",
    retryable: true,
  },
  "context-lost": {
    title: "The graphics context was lost",
    body: "The browser or driver reclaimed the GPU. The pavilion will resume when the context comes back.",
    retryable: true,
  },
  timeout: {
    title: "The pavilion is taking too long",
    body: "The model or its shaders did not finish in time. The architectural plates are available while you retry.",
    retryable: true,
  },
  "render-error": {
    title: "The pavilion stopped drawing",
    body: "A frame failed to render. Try again, or use the architectural plates.",
    retryable: true,
  },
  unknown: {
    title: "3D is unavailable",
    body: "An unexpected error stopped the pavilion. The architectural plates are shown instead.",
    retryable: true,
  },
};
