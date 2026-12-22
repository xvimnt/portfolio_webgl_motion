"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type UseBackgroundAudio = {
  enabled: boolean;
  ready: boolean;
  toggle: () => void;
  increaseVolume: () => void;
  decreaseVolume: () => void;
};

const NORMAL_BG_VOLUME = 0.11;
const DUCKED_BG_VOLUME = 0.028;

function detectIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function useBackgroundAudio(clickSfx?: () => void): UseBackgroundAudio {
  const [enabled, setEnabled] = useState<boolean>(true);
  const enabledRef = useRef<boolean>(true);
  const hasPlayedWelcomeRef = useRef<boolean>(false);
  const bgAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const mediaSrcRef = useRef<MediaElementAudioSourceNode | null>(null);
  const activeSpeakersRef = useRef<Set<string>>(new Set());
  const isIOSRef = useRef<boolean>(false);

  const getTargetVolume = useCallback(() => {
    return activeSpeakersRef.current.size > 0
      ? DUCKED_BG_VOLUME
      : NORMAL_BG_VOLUME;
  }, []);

  const applyTargetVolume = useCallback(
    (smooth = true) => {
      const target = getTargetVolume();
      const gainNode = gainNodeRef.current;
      const ctx = audioCtxRef.current;
      const bg = bgAudioRef.current;

      if (gainNode && ctx && ctx.state === "running") {
        // When routed through Web Audio GainNode, keep the element at 1.0 so
        // GainNode is the single accurate volume control on iOS & desktop.
        if (bg) bg.volume = 1.0;
        const now = ctx.currentTime;
        gainNode.gain.cancelScheduledValues(now);
        if (smooth) {
          gainNode.gain.setTargetAtTime(target, now, 0.16);
        } else {
          gainNode.gain.setValueAtTime(target, now);
        }
      } else if (bg && !isIOSRef.current) {
        bg.volume = target;
      }
    },
    [getTargetVolume]
  );

  const ensureGainRouting = useCallback(
    (allowCreate: boolean): boolean => {
      if (typeof window === "undefined") return false;
      const bg = bgAudioRef.current;
      if (!bg) return false;

      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        if (!allowCreate) return false;
        const AudioCtx =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return false;
        const ctx = new AudioCtx();
        const gain = ctx.createGain();
        gain.gain.value = getTargetVolume();
        gain.connect(ctx.destination);
        audioCtxRef.current = ctx;
        gainNodeRef.current = gain;
        mediaSrcRef.current = null;
      }

      const ctx = audioCtxRef.current;
      const gain = gainNodeRef.current;
      if (!ctx || !gain) return false;

      if (ctx.state === "suspended") {
        try {
          void ctx.resume();
        } catch {}
      }

      // Only connect createMediaElementSource once the AudioContext is running
      // so a suspended context never silences playback unexpectedly.
      if (!mediaSrcRef.current && ctx.state === "running") {
        try {
          const src = ctx.createMediaElementSource(bg);
          src.connect(gain);
          mediaSrcRef.current = src;
          bg.volume = 1.0;
          gain.gain.setValueAtTime(getTargetVolume(), ctx.currentTime);
        } catch {
          // Already connected
        }
      }

      return Boolean(mediaSrcRef.current) && ctx.state === "running";
    },
    [getTargetVolume]
  );

  // Soft looping ambient background music with GainNode attenuation (fixes iOS Safari
  // where HTMLAudioElement.volume is read-only and always plays at 100%) + voice ducking.
  useEffect(() => {
    if (typeof window === "undefined") return;
    isIOSRef.current = detectIOS();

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
    bg.volume = isIOSRef.current ? 1.0 : NORMAL_BG_VOLUME;
    bgAudioRef.current = bg;

    const markPlaying = () => {
      if (!enabledRef.current || bg.paused || bg.ended) return;
      win.__portfolioSoundPlaying = true;
      window.dispatchEvent(new CustomEvent("portfolio:sound-playing"));
    };

    const markPaused = () => {
      win.__portfolioSoundPlaying = false;
    };

    const tryPlayBg = (fromGesture: boolean) => {
      if (!enabledRef.current) return;

      const routed = ensureGainRouting(fromGesture);

      // CRITICAL for iPhone/iPad: never let un-attenuated HTMLAudioElement blast at 100%.
      // Wait until the Web Audio GainNode is active inside a user gesture.
      if (isIOSRef.current && !routed) {
        if (!fromGesture) return;
        const ctx = audioCtxRef.current;
        if (ctx) {
          ctx
            .resume()
            .then(() => {
              if (!enabledRef.current) return;
              if (ensureGainRouting(false) && bg.paused) {
                applyTargetVolume(false);
                bg.play().then(markPlaying).catch(() => {});
              }
            })
            .catch(() => {});
        }
        return;
      }

      applyTargetVolume(false);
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

    const handleVoiceSpeaking = (event: Event) => {
      const detail = (
        event as CustomEvent<{ active?: boolean; source?: string }>
      ).detail;
      const sourceKey = detail?.source || "default";
      if (detail?.active) {
        activeSpeakersRef.current.add(sourceKey);
      } else {
        activeSpeakersRef.current.delete(sourceKey);
      }
      applyTargetVolume(true);
    };

    bg.addEventListener("playing", markPlaying);
    bg.addEventListener("pause", markPaused);
    window.addEventListener("portfolio:voice-speaking", handleVoiceSpeaking);

    // Desktop browsers can try soft autoplay right away; iOS waits for gesture + GainNode
    if (!isIOSRef.current) {
      tryPlayBg(false);
    }

    const onGesture = () => tryPlayBg(true);
    window.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
    window.addEventListener("keydown", onGesture, { capture: true, passive: true });
    window.addEventListener("touchstart", onGesture, { capture: true, passive: true });
    window.addEventListener("click", onGesture, { capture: true, passive: true });

    const speakers = activeSpeakersRef.current;

    return () => {
      bg.removeEventListener("playing", markPlaying);
      bg.removeEventListener("pause", markPaused);
      window.removeEventListener("portfolio:voice-speaking", handleVoiceSpeaking);
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
      window.removeEventListener("touchstart", onGesture, true);
      window.removeEventListener("click", onGesture, true);
      bg.pause();
      win.__portfolioSoundPlaying = false;
      speakers.clear();
      mediaSrcRef.current?.disconnect();
      mediaSrcRef.current = null;
      gainNodeRef.current?.disconnect();
      gainNodeRef.current = null;
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close().catch(() => {});
      }
      audioCtxRef.current = null;
      bgAudioRef.current = null;
    };
  }, [applyTargetVolume, ensureGainRouting]);

  const notifySoundState = useCallback(
    (isEnabled: boolean, playWelcome: boolean) => {
      if (typeof window === "undefined") return;
      (
        window as Window & { __portfolioSoundEnabled?: boolean }
      ).__portfolioSoundEnabled = isEnabled;
      const bg = bgAudioRef.current;
      if (bg) {
        if (isEnabled) {
          const routed = ensureGainRouting(true);
          if (isIOSRef.current && !routed) {
            const ctx = audioCtxRef.current;
            ctx
              ?.resume()
              .then(() => {
                if (!enabledRef.current) return;
                if (ensureGainRouting(false)) {
                  applyTargetVolume(false);
                  bg.play().catch(() => {});
                }
              })
              .catch(() => {});
          } else {
            applyTargetVolume(false);
            bg.play().catch(() => {});
          }
        } else {
          bg.pause();
        }
      }
      window.dispatchEvent(
        new CustomEvent("portfolio:sound-toggled", {
          detail: { enabled: isEnabled, playWelcome },
        })
      );
    },
    [applyTargetVolume, ensureGainRouting]
  );

  // Allow external flows (like accepting the camera interview modal) to sync sound state cleanly
  useEffect(() => {
    const handleExternalSet = (event: Event) => {
      const detail = (
        event as CustomEvent<{ enabled?: boolean; playWelcome?: boolean }>
      ).detail;
      const next = Boolean(detail?.enabled);
      const shouldPlayWelcome =
        Boolean(detail?.playWelcome) && next && !hasPlayedWelcomeRef.current;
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
