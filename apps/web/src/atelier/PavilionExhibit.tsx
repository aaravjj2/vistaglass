import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { Alert, ArrowUpRight, Box, Film, Maximize2, Minimize2, MoonStar, RotateCcw, Sparkle, Sun, X } from "./icons.js";
import { FAILURE_TEXT, chooseTier, probeWebGL2, tierOverride } from "./webgl.js";
import type { Capability, Failure, FailureCode, QualityTier } from "./webgl.js";
import type { ModelStats } from "./AtelierModel.js";
import "./pavilion.css";

type View = "approach" | "roof" | "nave" | "altar";

const Model = lazy(() => import("./AtelierModel.js"));

const BASE = "/atelier-assets/";

interface Stop {
  id: View;
  name: string;
  title: string;
  label: string;
  note: string;
  live: string;
  plates: { dusk: string; day: string };
}

const STOPS: readonly Stop[] = [
  {
    id: "approach",
    name: "Approach",
    title: "The Glass Pavilion",
    label: "Exterior · Across the water",
    note: "The gable rises above the waterline. Bronze bays lead the eye from the shore to the illuminated entrance.",
    live: "Blue hour on the lake. Lit stone steps rise to the glazed gable, uplights wash the corner piers, and a timber jetty leaves the terrace.",
    plates: { dusk: "09-render-exterior-blue-hour", day: "09-render-exterior-day" },
  },
  {
    id: "roof",
    name: "Roofline",
    title: "Under the glass",
    label: "Detail · The glazed roof",
    note: "Follow the ridge above the nave. Slender framing divides the glass into bays and keeps the ceremony space open to the sky.",
    live: "Follow the ridge above the nave. Slender champagne framing divides the glass into bays, with the plinth, terrace, planting and lake laid out below.",
    plates: { dusk: "09-render-roof-structure", day: "09-render-roof-structure" },
  },
  {
    id: "nave",
    name: "Ceremony aisle",
    title: "The ceremony aisle",
    label: "Interior · Along the nave",
    note: "From the entrance, two banks of seating open onto a single axis. The glazed end wall brings the landscape into the ceremony.",
    live: "Lanterns and white rose posies line a 1.2 m aisle between 140 seats. Three marble steps rise to an oak altar under a rose and ivy arch, with the lake beyond the glazed gable.",
    plates: { dusk: "09-render-interior-ceremony", day: "09-render-interior-ceremony" },
  },
  {
    id: "altar",
    name: "From the altar",
    title: "From the altar",
    label: "Interior · Inspection view",
    note: "Stand at the altar and look back: two banks of seating, the aisle and the timber roof structure overhead.",
    live: "From the dais: 140 cream-upholstered oak seats in two banks, crystal chandeliers, and glulam oak trusses with bronze plates rising to a glazed ridge. Drag to look around.",
    plates: { dusk: "09-render-cutaway", day: "09-render-cutaway" },
  },
] as const;

const LOADING_TIMEOUT_MS = 45_000;

const PLATE_ALT: Record<View, string> = {
  approach: "Blender render of the Round 09 Glass Pavilion from across the lake at blue hour.",
  roof: "Blender render of the Round 09 pavilion roof structure, glulam trusses under the glazed ridge.",
  nave: "Blender render down the Round 09 ceremony aisle between two banks of seating.",
  altar: "Blender cutaway render of the Round 09 pavilion showing both seating banks and the altar.",
};

class Boundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn("[pavilion] stage crashed", error.message, info.componentStack);
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function failureFor(code: FailureCode): Failure {
  return { code };
}

export interface PavilionExhibitProps {
  /** Rendered inside a page that already has its own heading structure. */
  headingLevel?: 2 | 3;
}

/**
 * The Round 09 pavilion: an interactive GLB stage when the GPU allows it, the
 * same four viewpoints as Blender plates when it does not. Both paths are the
 * Round 09 assets; the older estate film and stills are only supporting media.
 */
export function PavilionExhibit({ headingLevel = 2 }: PavilionExhibitProps) {
  const capability = useMemo<Capability>(() => probeWebGL2(), []);
  const override = useMemo<QualityTier | null>(
    () => (typeof window === "undefined" ? null : tierOverride(window.location.search)),
    [],
  );
  const choice = useMemo(() => chooseTier(capability, override), [capability, override]);

  const [tier, setTier] = useState<QualityTier>(choice.tier);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "plates">(choice.tier === 3 ? "plates" : "loading");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [film, setFilm] = useState(false);
  const [plate, setPlate] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [daylight, setDaylight] = useState(false);
  const [stats, setStats] = useState<ModelStats | null>(null);
  const [notice, setNotice] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);

  const reduced = useRef(
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const stop = STOPS[index] ?? STOPS[0]!;
  const live = status === "ready" && tier !== 3 && !film && !plate;
  const showModel = tier !== 3 && !film && !plate;
  const Heading = headingLevel === 2 ? "h2" : "h3";

  const usePlates = useCallback((code: FailureCode, detail?: string, message?: string) => {
    setTier(3);
    setStatus("plates");
    setFailure({ code, detail });
    setNotice(message ?? FAILURE_TEXT[code].body);
  }, []);

  const onReady = useCallback((next: ModelStats) => {
    setStats(next);
    setStatus("ready");
    setFailure(null);
    setNotice("");
  }, []);

  const onFailure = useCallback(
    (next: Failure) => {
      setFailure(next);
      if (next.code === "context-lost") {
        // Keep the stage mounted: the GPU context can return on its own.
        setNotice(FAILURE_TEXT[next.code].body);
        return;
      }
      setTier(3);
      setStatus("plates");
      setNotice(FAILURE_TEXT[next.code].body);
    },
    [],
  );

  const onRestore = useCallback(() => {
    setFailure(null);
    setNotice("The graphics context returned. The pavilion resumed.");
  }, []);

  // A model that never settles must not hold the page hostage.
  useEffect(() => {
    if (!showModel || status !== "loading") return;
    const id = window.setTimeout(() => {
      console.warn("[pavilion] 3D fallback: still loading after 45 s");
      setTier(3);
      setStatus("plates");
      setFailure(failureFor("timeout"));
      setNotice(FAILURE_TEXT.timeout.body);
    }, LOADING_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [showModel, tier, status]);

  useEffect(() => {
    if (!expanded) return;
    root.current?.scrollIntoView({ block: "start", behavior: reduced.current ? "auto" : "smooth" });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setExpanded(false);
        expandButton.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  const choose = (next: number) => {
    setFilm(false);
    setPlate(false);
    setNotice("");
    setIndex(next);
  };

  const retry = () => {
    if (!capability.webgl2) {
      setNotice("This browser has no WebGL2, so the interactive stage cannot start on this device.");
      return;
    }
    setFailure(null);
    setNotice("");
    setStats(null);
    setTier(override && override !== 3 ? override : choice.tier === 3 ? 1 : choice.tier);
    setStatus("loading");
    setAttempt((value) => value + 1);
  };

  const plateSrc = `${BASE}${stop.plates[daylight ? "day" : "dusk"]}.webp`;
  const isContextLost = failure?.code === "context-lost";
  const failureText = failure ? FAILURE_TEXT[failure.code] : null;
  const statusText = failureText ? notice || failureText.body : "";

  return (
    <div ref={root} className={`pv${expanded ? " pv-expanded" : ""}`} data-stop={stop.id} data-tier={tier} aria-label="Vistaglass pavilion experience">
      <div className="pv-mast">
        <span className="pv-sign">
          Vistaglass<span> / </span>Lakeside Estates
        </span>
        <small>Missouri Ozarks</small>
      </div>

      <div className="pv-frame">
        <div className="pv-photo" aria-hidden={live || showModel} key={plate ? "stay" : stop.id} style={{ opacity: showModel ? 0 : 1 }}>
          <img
            src={plate ? `${BASE}lakeside-bungalow.webp` : plateSrc}
            alt={plate ? "Weekend lodging concept at the estate." : PLATE_ALT[stop.id]}
            width={1600}
            height={1067}
            loading="lazy"
            decoding="async"
          />
        </div>

        {showModel && (
          <div style={{ position: "absolute", inset: 0, opacity: live ? 1 : 0, pointerEvents: live ? "auto" : "none" }}>
            <Boundary
              key={attempt}
              fallback={
                <div className="pv-failure" role="alert">
                  <Alert />
                  <strong>3D is unavailable</strong>
                  <span>{FAILURE_TEXT.unknown.body}</span>
                </div>
              }
            >
              <Suspense
                fallback={
                  <div className="pv-loading" role="status">
                    <img src={`${BASE}09-glb-roundtrip-three-quarter.webp`} alt="" aria-hidden="true" />
                    <span>Opening the Round 09 pavilion…</span>
                  </div>
                }
              >
                <Model
                  view={stop.id}
                  tier={tier === 2 ? 2 : 1}
                  onReady={onReady}
                  onFailure={onFailure}
                  onRestore={onRestore}
                />
              </Suspense>
            </Boundary>
          </div>
        )}

        {film && (
          <video
            className="pv-film"
            controls
            autoPlay={!reduced.current}
            playsInline
            muted
            poster={`${BASE}09-render-exterior-blue-hour.webp`}
            src="/cinema/glass-and-water.mp4"
            onError={() => {
              setFilm(false);
              setNotice("Film unavailable. The architectural plates are still available.");
            }}
          />
        )}

        {!film && (
          <>
            <div className="pv-top">
              <span>
                <i />
                {live
                  ? "Interactive 3D"
                  : tier === 3
                    ? "Architectural plates"
                    : status === "loading" && !plate
                      ? "Opening the model"
                      : plate
                        ? "Estate plate"
                        : "Cinematic edition"}
              </span>
              <button
                type="button"
                ref={expandButton}
                aria-label={expanded ? "Return to planning" : "Expand pavilion"}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? <Minimize2 /> : <Maximize2 />}
              </button>
            </div>
            <div className="pv-title">
              <small>{plate ? "Weekend · The estate" : stop.label}</small>
              <Heading>{plate ? "A place to stay" : stop.title}</Heading>
            </div>
          </>
        )}

        {film && (
          <button className="pv-close" onClick={() => setFilm(false)} aria-label="Close film">
            <X />
          </button>
        )}

        {isContextLost && showModel && (
          <div className="pv-banner" role="alert">
            <Alert />
            <span>The graphics context was lost. Waiting for the GPU to return…</span>
            <button type="button" onClick={retry}>
              Try again
            </button>
          </div>
        )}
      </div>

      <div className="pv-deck">
        <div className="pv-index">
          <small>Guided visit</small>
          <span>
            0{index + 1} <em>/ 04</em>
          </span>
        </div>
        <div className="pv-stops" role="group" aria-label="Pavilion viewpoints">
          {STOPS.map((view, i) => (
            <button
              type="button"
              key={view.id}
              aria-pressed={!plate && !film && index === i}
              onClick={() => choose(i)}
            >
              <small>0{i + 1}</small>
              {view.name}
              <ArrowUpRight />
            </button>
          ))}
        </div>
      </div>

      <div className="pv-notes">
        <p aria-live="polite">
          {film
            ? "Estate film · Arrival past the stone sign to the lakeside reception hall. Seven seconds, no sound. Choose a viewpoint to return to the pavilion."
            : plate
              ? "Fifteen lodging units form the overnight part of the estate concept."
              : live
                ? stop.live
                : stop.note}
        </p>
        <div className="pv-tools">
          {live && <span>Drag to rotate · Pinch or scroll to zoom</span>}
          {tier === 3 && !film && !plate && (
            <button
              type="button"
              aria-pressed={daylight}
              onClick={() => setDaylight((value) => !value)}
            >
              {daylight ? <MoonStar /> : <Sun />}
              {daylight ? "Evening" : "Daylight"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setFilm(!film);
              setPlate(false);
            }}
          >
            <Film />
            {film ? "Close film" : "Estate film"}
          </button>
          {!live && !film && (
            <button type="button" onClick={retry}>
              <RotateCcw />
              Retry 3D
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setFilm(false);
              setPlate(!plate);
            }}
          >
            <Box />
            {plate ? "Pavilion" : "Weekend plate"}
          </button>
        </div>
      </div>

      <div className="pv-credit" role="status">
        {failureText ? (
          <span className="pv-credit__state">
            <Alert />
            <span>
              <strong>{failureText.title}.</strong> {statusText}
            </span>
          </span>
        ) : (
          "Vistaglass architectural concept · Not venue photography"
        )}
      </div>

      <details className="pv-diag">
        <summary>
          Graphics diagnostics
          <span>
            Tier {tier} · {live ? "live" : tier === 3 ? "plates" : status}
          </span>
        </summary>
        <dl>
          <div>
            <dt>Tier</dt>
            <dd>
              {tier} — {choice.reason}
              {override ? ` (forced: ?tier=${override})` : ""}
            </dd>
          </div>
          <div>
            <dt>WebGL2</dt>
            <dd>{capability.webgl2 ? "available" : "unavailable"}</dd>
          </div>
          <div>
            <dt>Renderer</dt>
            <dd>
              {capability.renderer} · {capability.vendor}
            </dd>
          </div>
          <div>
            <dt>Limits</dt>
            <dd>
              max texture {capability.maxTextureSize || "?"} · samples {capability.maxSamples || "?"} · dpr{" "}
              {capability.dpr}
              {capability.deviceMemory ? ` · ${capability.deviceMemory} GB` : ""}
            </dd>
          </div>
          <div>
            <dt>Scene</dt>
            <dd>
              {stats
                ? `${stats.meshes} meshes · ${stats.triangles.toLocaleString()} triangles · ${stats.geometries} geometries · ${stats.textures} textures`
                : tier === 3
                  ? "Blender Round 09 plates, no GPU scene"
                  : "not loaded"}
            </dd>
          </div>
          <div>
            <dt>Last failure</dt>
            <dd>{failure ? `${failure.code}${failure.detail ? ` — ${failure.detail}` : ""}` : "none"}</dd>
          </div>
          <div>
            <dt>Model</dt>
            <dd>
              <Sparkle /> /atelier-assets/vistaglass-pavilion-09.glb · Round 09
            </dd>
          </div>
        </dl>
      </details>
    </div>
  );
}
