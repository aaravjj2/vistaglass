import { useCallback, useEffect, useRef, useState } from "react";

export const ARRIVAL_SEEN_KEY = "vistaglass.arrival.seen.v1";
const FADE_MS = 700;
const START_GRACE_MS = 4000;
const MAX_DURATION_MS = 16000;

type Phase = "playing" | "closing" | "closed";

const CINEMA_SOURCES = {
  webm: "/cinema/vistaglass-estate-revealed.webm",
  mp4: "/cinema/vistaglass-estate-revealed.mp4",
  poster: "/cinema/vistaglass-estate-revealed-poster.webp",
} as const;

function rememberPlayed() {
  try {
    window.sessionStorage.setItem(ARRIVAL_SEEN_KEY, "1");
  } catch {
    /* private mode: the film simply plays again on a new tab */
  }
}

/**
 * The 12-second estate film that opens the arrival experience.
 *
 * - Never blocks the page: the hero renders underneath and the film is skippable
 *   at any moment, by button, by click-anywhere or with Escape.
 * - Plays once per browser session, so internal navigation never replays it.
 * - `prefers-reduced-motion` falls back to the hero still (see `shouldPlayIntro`).
 * - If the media cannot start, is refused by the autoplay policy, or errors, it
 *   dismisses itself rather than holding the visitor in front of a loading state.
 */
export function CinematicArrival({ onDone }: { onDone?: () => void } = {}) {
  const [phase, setPhase] = useState<Phase>("playing");
  const [started, setStarted] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const barRef = useRef<HTMLSpanElement | null>(null);
  const skipRef = useRef<HTMLButtonElement | null>(null);
  const closeTimer = useRef<number | null>(null);

  const finish = useCallback(() => {
    setPhase((current) => (current === "closing" || current === "closed" ? current : "closing"));
  }, []);

  useEffect(() => {
    if (phase === "closed") return;
    rememberPlayed();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    skipRef.current?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish();
        return;
      }
      if (event.key !== "Enter" && event.key !== " ") return;
      // let the focused skip button handle its own activation
      if (event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      finish();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [phase, finish]);

  useEffect(() => {
    if (phase === "closed") onDone?.();
  }, [phase, onDone]);

  useEffect(() => {
    if (phase !== "closing") return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setPhase("closed"), FADE_MS);
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, [phase]);

  useEffect(() => {
    if (phase === "closed") return;
    const limit = window.setTimeout(finish, MAX_DURATION_MS);
    return () => window.clearTimeout(limit);
  }, [phase, finish]);

  // autoplay can be refused outright; ask explicitly and give up rather than
  // sitting on the poster until the hard ceiling
  useEffect(() => {
    if (phase !== "playing" || started) return;
    const video = videoRef.current;
    if (!video) return;
    const attempt = video.play();
    if (attempt && typeof attempt.catch === "function") {
      attempt.catch(() => finish());
    }
    const grace = window.setTimeout(() => {
      const current = videoRef.current;
      if (!current || current.paused || current.readyState < 2) finish();
    }, START_GRACE_MS);
    return () => window.clearTimeout(grace);
  }, [phase, started, finish]);

  if (phase === "closed") return null;

  return (
    <div
      className={`cinema-intro ${phase === "closing" ? "cinema-intro--closing" : ""}`}
      role="region"
      aria-label="The estate revealed — film introduction"
      onClick={finish}
    >
      <video
        ref={videoRef}
        className="cinema-intro__video"
        poster={CINEMA_SOURCES.poster}
        preload="auto"
        autoPlay
        muted
        playsInline
        disablePictureInPicture
        tabIndex={-1}
        aria-hidden="true"
        onPlaying={() => setStarted(true)}
        onEnded={finish}
        onError={finish}
        onTimeUpdate={(event) => {
          const video = event.currentTarget;
          const bar = barRef.current;
          if (!bar || !Number.isFinite(video.duration) || video.duration === 0) return;
          bar.style.transform = `scaleX(${Math.min(1, video.currentTime / video.duration)})`;
        }}
      >
        <source src={CINEMA_SOURCES.webm} type="video/webm" />
        <source src={CINEMA_SOURCES.mp4} type="video/mp4" />
      </video>
      <div className="cinema-intro__vignette" aria-hidden="true" />
      <div className="cinema-intro__masthead">
        <span className="cinema-intro__wordmark">Vistaglass</span>
        <span className="cinema-intro__place">Lakeside Estates · Table Rock Lake</span>
      </div>
      <p className="cinema-intro__title">
        The estate
        <em>revealed</em>
      </p>
      <div className="cinema-intro__foot">
        <div className="cinema-intro__progress" aria-hidden="true">
          <span ref={barRef} />
        </div>
        <button ref={skipRef} type="button" className="cinema-intro__skip" onClick={finish}>
          Skip introduction
        </button>
      </div>
    </div>
  );
}
