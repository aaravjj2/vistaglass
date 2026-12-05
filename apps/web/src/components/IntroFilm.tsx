import { ARRIVAL_SEEN_KEY, CinematicArrival } from "./CinematicArrival.js";

interface IntroFilmProps {
  onDone: () => void;
}

export function IntroFilm({ onDone }: IntroFilmProps) {
  return <CinematicArrival onDone={onDone} />;
}

/**
 * Whether the film should play on this visit: home page, no deep link, motion
 * allowed, and not already seen in this session. `?intro=1` forces it back on
 * (used by the end-to-end tests, still subject to reduced motion), `?nointro`
 * turns it off.
 */
export function shouldPlayIntro(): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.pathname !== "/" || window.location.hash) return false;

  const params = new URLSearchParams(window.location.search);
  if (params.has("nointro")) return false;
  // reduced motion wins over the test override: nobody gets a film they asked not to see
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (params.has("intro")) return true;
  if (window.matchMedia("(max-width: 600px)").matches) return false;
  if (navigator.webdriver) return false;

  try {
    if (window.sessionStorage.getItem(ARRIVAL_SEEN_KEY)) return false;
  } catch {
    /* private mode: the film simply plays again on a new tab */
  }
  return true;
}

export function motionAllowed(): boolean {
  return typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
