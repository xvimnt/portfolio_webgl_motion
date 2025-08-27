"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Music as MusicIcon, Minus, Loader2 } from "lucide-react";

type BackgroundAudioProps = {
  clickSfx?: () => void;
};

export default function BackgroundAudio({ clickSfx }: BackgroundAudioProps) {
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
    const el = new Audio("/sounds/background.mp3");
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
    try { clickSfx?.(); } catch {}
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

  // Inline header-styled button variant
    return (
      <>
      <Button
        size="lg"
        onClick={toggle}
        aria-pressed={enabled}
        aria-label={enabled ? "Mute background music" : ready ? "Play background music" : "Loading background music"}
        className="group rounded-full px-6 transition-colors bg-white text-black hover:bg-black"
      >
        <span className="inline-flex overflow-hidden w-0 group-hover:w-5 group-hover:text-white transition-all duration-200 ease-out">
          <MusicIcon className="size-5" />
        </span>
        <span className="ml-0 group-hover:ml-3 group-hover:text-white transition-all duration-200 ease-out inline-flex items-center">
          {!ready ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : enabled ? (
            <span className="inline-flex items-end gap-1 h-5" aria-hidden="true">
              <span className="eq-bar" style={{ animationDelay: "0ms" }} />
              <span className="eq-bar" style={{ animationDelay: "150ms" }} />
              <span className="eq-bar" style={{ animationDelay: "300ms" }} />
              <span className="eq-bar" style={{ animationDelay: "450ms" }} />
            </span>
          ) : (
            <Minus className="size-5" aria-hidden="true" />
          )}
          <span className="sr-only">
            {!ready ? "Loading background music" : enabled ? "Background music is playing" : "Background music is off"}
          </span>
        </span>
      </Button>
      <style jsx>{`
        .eq-bar {
          width: 3px;
          height: 6px;
          background: currentColor;
          border-radius: 2px;
          display: inline-block;
          animation: eq-bounce 1.1s infinite ease-in-out;
        }
        @keyframes eq-bounce {
          0%, 100% { height: 6px; opacity: 0.7; }
          50% { height: 18px; opacity: 1; }
        }
      `}</style>
      </>
    );
}