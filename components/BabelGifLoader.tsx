"use client";

import React, { useEffect, useState } from "react";

interface BabelGifLoaderProps {
  label?: string;
  sublabel?: string;
  fullScreen?: boolean;
  gifSrc?: string;
  minDurationMs?: number;
}

export default function BabelGifLoader({
  label = "Loading Babel...",
  sublabel,
  fullScreen = false,
  gifSrc = "/babel.gif",
  minDurationMs = 4000,
}: BabelGifLoaderProps) {
  const [takingLonger, setTakingLonger] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setTakingLonger(true);
    }, minDurationMs);

    return () => window.clearTimeout(timer);
  }, [minDurationMs]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center px-4 text-center ${
        fullScreen ? "min-h-screen w-full bg-[#F6F6FB]" : "py-10 w-full"
      }`}
    >
      <img
        src={gifSrc}
        alt="Babel loading animation"
        className="w-52 h-52 sm:w-64 sm:h-64 object-contain"
      />

      {label && (
        <p className="mt-3 text-sm sm:text-base font-extrabold tracking-tight text-zinc-900">
          {label}
        </p>
      )}

      {(sublabel || takingLonger) && (
        <p className="mt-1 text-xs sm:text-sm text-zinc-500 max-w-xs leading-relaxed">
          {takingLonger
            ? "Still syncing over a slow connection — looping animation while we finish up."
            : sublabel}
        </p>
      )}
    </div>
  );
}