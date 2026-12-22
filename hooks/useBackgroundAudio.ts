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
  const [enabled, setEnabled] = useState<boolean>(false);
  const enabledRef = useRef<boolean>(false);
  const hasPlayedWelcomeRef = useRef<boolean>(false);

  // Ensure the global master sound flag is initialized to false (OFF) on mount
  // so the header icon and all audio players stay strictly in sync.
  useEffect(() => {
    if (typeof window !== "undefined" && typeof (window as Window & { __portfolioSoundEnabled?: boolean }).__portfolioSoundEnabled === "undefined") {
      (window as Window & { __portfolioSoundEnabled?: boolean }).__portfolioSoundEnabled = false;
    }
  }, []);

  const notifySoundState = useCallback((isEnabled: boolean, playWelcome: boolean) => {
    if (typeof window === "undefined") return;
    (window as Window & { __portfolioSoundEnabled?: boolean }).__portfolioSoundEnabled = isEnabled;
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
      if (enabledRef.current === next) return;
      enabledRef.current = next;
      setEnabled(next);
      const shouldPlayWelcome = Boolean(detail?.playWelcome) && next && !hasPlayedWelcomeRef.current;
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
