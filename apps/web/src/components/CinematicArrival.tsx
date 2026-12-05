import { useEffect, useState, useSyncExternalStore, type SyntheticEvent } from "react";
import { ArrowIcon } from "./Brand.js";

const PREFERS_STILL = "(prefers-reduced-motion: reduce)";
const SEEN_KEY = "vistaglass.through-the-glass.seen";

const views = {
  shore: {
    title: "Lakeside exterior",
    image: "/through-the-glass/shore.webp",
    fallback: "/estate/glass-chapel-evening.webp",
    alt: "The illuminated Glass Pavilion and its reflection in Table Rock Lake at dusk.",
  },
  aisle: {
    title: "Ceremony aisle",
    image: "/through-the-glass/aisle.webp",
    fallback: "/estate/glass-chapel.webp",
    alt: "The ceremony aisle beneath the pavilion’s bronze gable and chandelier, facing the lake.",
  },
} as const;

function watchMotion(change: () => void) {
  const query = window.matchMedia(PREFERS_STILL);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

function reducedMotion() {
  return window.matchMedia(PREFERS_STILL).matches;
}

function startOnArrival() {
  if (reducedMotion() || window.location.hash) return false;
  const params = new URLSearchParams(window.location.search);
  if (params.has("nointro")) return false;
  if (params.has("intro")) return true;
  if (window.matchMedia("(max-width: 600px)").matches || navigator.webdriver) return false;
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === null;
  } catch {
    return false;
  }
}

function recoverStill(event: SyntheticEvent<HTMLImageElement>, fallback: string) {
  const image = event.currentTarget;
  if (image.getAttribute("src") !== fallback) image.src = fallback;
}

export function CinematicArrival() {
  const still = useSyncExternalStore(watchMotion, reducedMotion, () => true);
  const [playing, setPlaying] = useState(startOnArrival);
  const [inside, setInside] = useState(false);
  const featured = inside ? views.aisle : views.shore;

  useEffect(() => {
    if (!playing) return;
    if (still) {
      setPlaying(false);
      return;
    }
    try {
      window.sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // A visitor can still explore with browser storage disabled.
    }

    const reveal = window.setTimeout(() => setInside(true), 1_800);
    const end = window.setTimeout(() => setPlaying(false), 4_900);
    const skip = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPlaying(false);
    };
    window.addEventListener("keydown", skip);
    return () => {
      window.clearTimeout(reveal);
      window.clearTimeout(end);
      window.removeEventListener("keydown", skip);
    };
  }, [playing, still]);

  function crossThreshold() {
    setPlaying(false);
    setInside((current) => !current);
  }

  function replay() {
    if (playing) return;
    setInside(false);
    setPlaying(true);
  }

  return (
    <section className="glass-threshold" id="estate" aria-label="The Glass Pavilion">
      <div className="glass-threshold__stage" data-inside={inside} data-playing={playing}>
        <div className="glass-threshold__aperture">
          {Object.entries(views).map(([key, view]) => (
            <img
              key={key}
              className={`glass-threshold__image glass-threshold__image--${key}`}
              src={view.image}
              alt={view.alt}
              width={1536}
              height={1024}
              aria-hidden={view !== featured}
              fetchPriority={key === "shore" ? "high" : "auto"}
              onError={(event) => recoverStill(event, view.fallback)}
            />
          ))}
          <div className="glass-threshold__jambs" aria-hidden="true"><span /><span /></div>
        </div>
        <div className="glass-threshold__frame" aria-hidden="true">
          <span /><span />
        </div>
        {playing && (
          <div className="glass-threshold__intro" role="region" aria-label="Estate film introduction">
            <button type="button" onClick={() => setPlaying(false)}>Skip introduction</button>
          </div>
        )}
      </div>
      <div className="glass-threshold__caption">
        <p role="status"><strong>{featured.title}</strong><span>The Glass Pavilion</span></p>
        <button type="button" className="glass-threshold__cross" onClick={crossThreshold}>
          {inside ? "Back to the shore" : "Enter the pavilion"}
          <ArrowIcon />
        </button>
        {!still && (
          <button type="button" className="glass-threshold__play" aria-disabled={playing} onClick={replay}>
            <span aria-hidden="true">▷</span> <span className="glass-threshold__play-copy">Play the opening</span>
          </button>
        )}
      </div>
    </section>
  );
}
