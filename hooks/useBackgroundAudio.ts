"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type UseBackgroundAudio = {
  enabled: boolean;
  ready: boolean;
  toggle: () => void;
  increaseVolume: () => void;
  decreaseVolume: () => void;
};

export function useBackgroundAudio(clickSfx?: () => void): UseBackgroundAudio {
  const [enabled, setEnabled] = useState<boolean>(true);
  const enabledRef = useRef<boolean>(true);
  const hasPlayedWelcomeRef = useRef<boolean>(false);
  const bgAudioRef = useRef<HTMLAudioElement | null>(null);

  // Soft looping ambient background music (volume 0.14 so voices at 1.0 always stand out clearly)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as Window & {
      __portfolioSoundEnabled?: boolean;
      __portfolioSoundPlaying?: boolean;
    };
    if (typeof win.__portfolioSoundEnabled === "undefined") {
      win.__portfolioSoundEnabled = true;
    }

    const bg = new Audio("/sounds/background.mp3?v=ambient1");
    bg.loop = true;
    bg.preload = "auto";
    bg.volume = 0.14;
    bgAudioRef.current = bg;

    const markPlaying = () => {
      if (!enabledRef.current || bg.paused || bg.ended) return;
      win.__portfolioSoundPlaying = true;
      window.dispatchEvent(new CustomEvent("portfolio:sound-playing"));
    };

    const markPaused = () => {
      win.__portfolioSoundPlaying = false;
    };

    const tryPlayBg = () => {
      if (!enabledRef.current) return;
      if (bg.paused) {
        bg.play()
          .then(markPlaying)
          .catch(() => {
            // Will retry on next user interaction if blocked by browser autoplay policy
          });
      } else {
        markPlaying();
      }
    };

    bg.addEventListener("playing", markPlaying);
    bg.addEventListener("pause", markPaused);

    tryPlayBg();

    const onGesture = () => tryPlayBg();
    window.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
    window.addEventListener("keydown", onGesture, { capture: true, passive: true });
    window.addEventListener("touchstart", onGesture, { capture: true, passive: true });
    window.addEventListener("click", onGesture, { capture: true, passive: true });

    return () => {
      bg.removeEventListener("playing", markPlaying);
      bg.removeEventListener("pause", markPaused);
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
      window.removeEventListener("touchstart", onGesture, true);
      window.removeEventListener("click", onGesture, true);
      bg.pause();
      win.__portfolioSoundPlaying = false;
      bgAudioRef.current = null;
    };
  }, []);

  const notifySoundState = useCallback((isEnabled: boolean, playWelcome: boolean) => {
    if (typeof window === "undefined") return;
    (window as Window & { __portfolioSoundEnabled?: boolean }).__portfolioSoundEnabled = isEnabled;
    const bg = bgAudioRef.current;
    if (bg) {
      if (isEnabled) {
        bg.volume = 0.14;
        bg.play().catch(() => {});
      } else {
        bg.pause();
      }
    }
    window.dispatchEvent(
      new CustomEvent("portfolio:sound-toggled", {
        detail: { enabled: isEnabled, playWelcome },
      })
    );
  }, []);

  // Allow external flows (like accepting the camera interview modal) to sync sound state cleanly
  useEffect(() => {
    const handleExternalSet = (event: Event) => {
      const detail = (
        event as CustomEvent<{ enabled?: boolean; playWelcome?: boolean }>
      ).detail;
      const next = Boolean(detail?.enabled);
      const shouldPlayWelcome = Boolean(detail?.playWelcome) && next && !hasPlayedWelcomeRef.current;
      if (enabledRef.current === next && !shouldPlayWelcome) return;
      enabledRef.current = next;
      setEnabled(next);
      if (shouldPlayWelcome) {
        hasPlayedWelcomeRef.current = true;
      }
      notifySoundState(next, shouldPlayWelcome);
    };

    window.addEventListener("portfolio:set-sound", handleExternalSet);
    return () => {
      window.removeEventListener("portfolio:set-sound", handleExternalSet);
    };
  }, [notifySoundState]);

  const toggle = useCallback(() => {
    try {
      clickSfx?.();
    } catch {}

    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);

    const shouldPlayWelcome = next && !hasPlayedWelcomeRef.current;
    if (shouldPlayWelcome) {
      hasPlayedWelcomeRef.current = true;
    }
    // Dispatch synchronously inside the user click gesture so the welcome voice plays immediately
    notifySoundState(next, shouldPlayWelcome);
  }, [clickSfx, notifySoundState]);

  const increaseVolume = useCallback(() => {}, []);
  const decreaseVolume = useCallback(() => {}, []);

  return { enabled, ready: true, toggle, increaseVolume, decreaseVolume };
}
