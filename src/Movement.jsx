import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import sources from "./exercise-media.json";

export const exerciseMedia = Object.fromEntries(
  sources.map((source) => [source.kind, source]),
);

export function Movement({
  kind = "march",
  playing = true,
  hero = false,
  compact = false,
}) {
  const [reduced, setReduced] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [manual, setManual] = useState(null);
  const [failed, setFailed] = useState(false);
  const video = useRef(null);
  const active = manual ?? (playing && !reduced);
  const source = exerciseMedia[kind];
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    setManual(null);
  }, [playing, kind]);
  useEffect(() => {
    setFailed(false);
  }, [kind]);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (active && !document.hidden) element.play().catch(() => {});
    else element.pause();
    const visibility = () => {
      if (document.hidden) element.pause();
      else if (active) element.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [active, kind]);
  if (kind === "breathe" || kind === "pelvic")
    return (
      <div
        className={`breath-visual ${active ? "breathing" : ""}`}
        role="img"
        aria-label="Breathing pace indicator. This is a relaxation cue, not an anatomical demonstration."
      >
        <div className="breath-layer" />
        <div className="breath-layer" />
        <div className="breath-core">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path
              d="M6 21h9l4-10 7 20 4-10h5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    );
  if (!source)
    return (
      <div className="movement-unavailable">
        Follow the written form cues for this movement.
      </div>
    );
  if (hero || compact)
    return (
      <img
        className={`movement source-thumbnail ${hero ? "hero-movement" : ""}`}
        src={source.poster}
        alt={hero ? "" : `${source.title} ? source demonstration still`}
        loading="lazy"
      />
    );
  return (
    <figure className="source-demonstration">
      <div className="demonstration-screen">
        {failed ? (
          <a
            className="media-fallback"
            href={source.page}
            target="_blank"
            rel="noreferrer"
          >
            Open the original demonstration <ArrowUpRight size={18} />
          </a>
        ) : (
          <video
            key={kind}
            ref={video}
            className="movement demonstration-video"
            src={source.video}
            poster={source.poster}
            muted
            playsInline
            loop
            preload="auto"
            aria-label={`${source.title}: existing demonstration by ${source.author}`}
            onError={() => setFailed(true)}
            onLoadedData={() => {
              if (active && !document.hidden)
                video.current?.play().catch(() => {});
            }}
          />
        )}
        {!failed && (
          <button
            type="button"
            className="demo-playback"
            onClick={() => setManual(!active)}
            aria-label={active ? "Pause demonstration" : "Play demonstration"}
          >
            {active ? <Pause size={14} /> : <Play size={14} />}
            <span>{active ? "Pause demo" : "Watch demo"}</span>
          </button>
        )}
      </div>
      <figcaption>
        <span>Original demonstration</span>
        <a href={source.page} target="_blank" rel="noreferrer">
          {source.author} <ArrowUpRight size={11} />
        </a>
      </figcaption>
      <p className="demo-guidance">
        Follow the positions at your own pace. Use your prescribed hold time and
        comfortable range.
      </p>
    </figure>
  );
}

export function HeroArt() {
  return (
    <div className="hero-art source-hero-art" aria-hidden="true">
      <div className="orbit orbit-one" />
      <div className="orbit orbit-two" />
      <div className="hero-sun" />
      <div className="hero-photo">
        <Movement kind="march" hero />
      </div>
      <span className="art-caption">
        <span /> REAL MOVEMENT. YOUR OWN PACE.
      </span>
    </div>
  );
}
