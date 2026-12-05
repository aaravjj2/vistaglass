import { useEffect, useRef, useState } from "react";

export const ARRIVAL_SEEN_KEY = "vistaglass.arrival.seen.v1";

export function CinematicArrival({ onDone }: { onDone: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDoneRef = useRef(onDone);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(ARRIVAL_SEEN_KEY, "1");
    } catch {
      // Playback remains available with storage disabled.
    }

    const video = videoRef.current;
    const preferences = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => onDoneRef.current();
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    const changeMotion = () => {
      if (preferences.matches) finish();
    };
    window.addEventListener("keydown", escape);
    preferences.addEventListener("change", changeMotion);
    const timer = window.setTimeout(() => {
      if (!video || video.paused || video.readyState < 2) finish();
    }, 3_000);
    const limit = window.setTimeout(finish, 13_000);
    return () => {
      window.removeEventListener("keydown", escape);
      preferences.removeEventListener("change", changeMotion);
      window.clearTimeout(timer);
      window.clearTimeout(limit);
    };
  }, []);

  return (
    <div className="journal-film" role="region" aria-label="Estate film introduction">
      <video
        ref={videoRef}
        className={playing ? "is-playing" : undefined}
        autoPlay
        muted
        playsInline
        disablePictureInPicture
        aria-hidden="true"
        onPlaying={() => setPlaying(true)}
        onError={onDone}
        onEnded={onDone}
        src="/cinema/glass-and-water.mp4"
      />
      <button type="button" onClick={onDone}>Skip introduction</button>
    </div>
  );
}
