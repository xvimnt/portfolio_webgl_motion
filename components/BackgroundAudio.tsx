"use client";

import { useEffect, useRef, useState } from "react";

export default function BackgroundAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [enabled, setEnabled] = useState<boolean>(false); // start off until interaction
  const [ready, setReady] = useState<boolean>(false);
  const allowAutoStartRef = useRef<boolean>(true);

  // Load persisted preference
  useEffect(() => {
    try {
      const saved = localStorage.getItem("bg-audio-enabled");
      if (saved === "true") {
        setEnabled(false); // will start on interaction
        allowAutoStartRef.current = true;
      } else if (saved === "false") {
        setEnabled(false);
        allowAutoStartRef.current = false; // do not autostart on interaction if user opted out
      }
    } catch {}
  }, []);

  // Initialize audio element once
  useEffect(() => {
    const el = new Audio("/background.mp3");
    el.loop = true;
    el.preload = "auto";
    el.volume = 0.2; // gentle volume
    el.addEventListener("canplay", () => setReady(true), { once: true });
    audioRef.current = el;

    // Start on first user interaction if allowed
    let started = false;
    const startOnInteract = async () => {
      if (started) return;
      if (!allowAutoStartRef.current) return;
      if (!audioRef.current) return;
      try {
        await audioRef.current.play();
        started = true;
        setEnabled(true);
        removeListeners();
      } catch {
        // Still blocked; keep listeners and show Play button
      }
    };

    const removeListeners = () => {
      window.removeEventListener("pointerdown", startOnInteract);
      window.removeEventListener("keydown", startOnInteract);
      window.removeEventListener("touchstart", startOnInteract);
      window.removeEventListener("scroll", startOnInteract, { capture: true } as any);
    };

    window.addEventListener("pointerdown", startOnInteract, { passive: true });
    window.addEventListener("keydown", startOnInteract, { passive: true });
    window.addEventListener("touchstart", startOnInteract, { passive: true });
    // Use capture so it fires even in scrollable containers
    window.addEventListener("scroll", startOnInteract, { capture: true, passive: true });

    return () => {
      el.pause();
      audioRef.current = null;
      removeListeners();
    };
  }, []);

  // Persist preference
  useEffect(() => {
    try {
      localStorage.setItem("bg-audio-enabled", enabled ? "true" : "false");
    } catch {}
  }, [enabled]);

  const toggle = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (enabled) {
      el.pause();
      setEnabled(false);
      return;
    }
    try {
      await el.play();
      setEnabled(true);
    } catch {
      // Some browsers still block until explicit gesture; this handler is a gesture, so retry
      try {
        await el.play();
        setEnabled(true);
      } catch {}
    }
  };

  const increaseVolume = () => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = Math.min(1, el.volume + 0.1);
  };
  const decreaseVolume = () => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = Math.max(0, el.volume - 0.1);
  };

  return (
    <div className="pointer-events-auto fixed bottom-4 right-4 z-[100] flex items-center gap-2 select-none">
      <button
        type="button"
        onClick={toggle}
        className="rounded-full bg-black/70 text-white px-3 py-2 text-sm shadow-md hover:bg-black/80 focus:outline-none focus:ring-2 focus:ring-white/40"
        aria-pressed={enabled}
        aria-label={enabled ? "Mute background music" : "Play background music"}
        title={enabled ? "Mute" : "Play"}
      >
        {enabled ? "🔊 Music" : ready ? "▶️ Music" : "⌛ Loading"}
      </button>
      {enabled && (
        <div className="hidden sm:flex items-center gap-1">
          <button
            type="button"
            onClick={decreaseVolume}
            className="rounded bg-black/60 text-white px-2 py-2 text-xs shadow hover:bg-black/70"
            aria-label="Decrease volume"
            title="Volume -"
          >
            −
          </button>
          <button
            type="button"
            onClick={increaseVolume}
            className="rounded bg-black/60 text-white px-2 py-2 text-xs shadow hover:bg-black/70"
            aria-label="Increase volume"
            title="Volume +"
          >
            +
          </button>
        </div>
      )}
    </div>
  );
}
