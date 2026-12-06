import { ARRIVAL_SEEN_KEY, CinematicArrival } from "./CinematicArrival.js";

interface IntroFilmProps {
  onDone: () => void;
}

export function IntroFilm({ onDone }: IntroFilmProps) {
  return <CinematicArrival onDone={onDone} />;
}

/**
 * Whether the film overlay inside the Glasshouse Journal plate should play automatically
 * on page load. By default the homepage leads directly with the live 3D Glass Pavilion;
 * the film still auto-plays when `?intro=1` is passed (unless reduced motion is enabled)
 * or whenever a visitor clicks "Play estate film".
 */
export function shouldPlayIntro(): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.pathname !== "/" || window.location.hash) return false;

  const params = new URLSearchParams(window.location.search);
  if (params.has("nointro")) return false;
  // reduced motion wins over the test override: nobody gets a film they asked not to see
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return params.has("intro");
}

export function motionAllowed(): boolean {
  return typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
