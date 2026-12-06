"use client";

import { useState } from "react";

/** Pause / play button for the announcement ticker: sets data-paused on the bar (see globals.css). */
export default function MarqueeToggle({ pauseLabel, playLabel }: { pauseLabel: string; playLabel: string }) {
  const [paused, setPaused] = useState(false);
  return (
    <button
      type="button"
      className="marquee-toggle relative z-10 flex h-9 w-11 shrink-0 items-center justify-center bg-ink text-ivory/80 transition-colors hover:text-ivory"
      aria-label={paused ? playLabel : pauseLabel}
      onClick={(e) => {
        const bar = e.currentTarget.closest("section");
        bar?.toggleAttribute("data-paused", !paused);
        setPaused(!paused);
      }}
    >
      {paused ? (
        <svg viewBox="0 0 12 12" className="h-3 w-3 rtl:-scale-x-100" fill="currentColor" aria-hidden="true">
          <path d="M3 1.5v9l7-4.5z" />
        </svg>
      ) : (
        <svg viewBox="0 0 12 12" className="h-3 w-3" fill="currentColor" aria-hidden="true">
          <path d="M3 1.5h2v9H3zM7 1.5h2v9H7z" />
        </svg>
      )}
    </button>
  );
}
