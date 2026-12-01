"use client";

import { useEffect, useState } from "react";

export function useSpeechVoices(langCode?: string) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const load = () => {
      const all = window.speechSynthesis.getVoices();
      if (!langCode) {
        setVoices(all);
        return;
      }
      const prefix = langCode.slice(0, 2).toLowerCase();
      const matching = all.filter((v) => v.lang.toLowerCase().startsWith(prefix));
      setVoices(matching.length > 0 ? matching : all);
    };

    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
    };
  }, [langCode]);

  return voices;
}