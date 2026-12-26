"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import ThreeScene from "@/components/ThreeScene";
import Header from "@/components/Header";
import BentoGrids from "@/components/BentoGrids";
import CaseStudyCarousel3D from "@/components/CaseStudyCarousel3D";
import TalkingAvatar from "@/components/TalkingAvatar";
import { useSiteLanguage } from "@/lib/i18n";
import { startModalKeepAlive } from "@/lib/clientWarmup";

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** Returns 0..1 visibility envelope for a scene over global scroll progress [0..1]. */
function sceneAlpha(
  p: number,
  enterStart: number,
  enterEnd: number,
  exitStart: number,
  exitEnd: number
): number {
  if (p <= enterStart || p >= exitEnd) return 0;
  if (p < enterEnd) return smooth((p - enterStart) / (enterEnd - enterStart));
  if (p > exitStart) return 1 - smooth((p - exitStart) / (exitEnd - exitStart));
  return 1;
}

function layerStyle(alpha: number, shiftPx = 36): React.CSSProperties {
  return {
    opacity: alpha,
    transform: `translate3d(0, ${(1 - alpha) * shiftPx}px, 0) scale(${0.96 + alpha * 0.04})`,
    pointerEvents: alpha > 0.35 ? "auto" : "none",
    visibility: alpha > 0.01 ? "visible" : "hidden",
    willChange: "transform, opacity",
  };
}

const CHAPTERS = [
  { id: "intro", target: 0.0, label: { en: "Intro", fr: "Intro", es: "Inicio" } },
  { id: "projects", target: 0.34, label: { en: "Cases", fr: "Projets", es: "Casos" } },
  { id: "ask", target: 0.96, label: { en: "Live AI", fr: "IA Live", es: "IA Live" } },
] as const;

export default function StorytellingExperience() {
  const { lang, t } = useSiteLanguage();
  const s = t.sections;
  const [p, setP] = useState(0);
  const [bentoOverflow, setBentoOverflow] = useState(0);
  const bentoViewportRef = useRef<HTMLDivElement | null>(null);
  const bentoContentRef = useRef<HTMLDivElement | null>(null);
  const [tourState, setTourState] = useState<"idle" | "revealing" | "done">("idle");
  const [rippleOrigin, setRippleOrigin] = useState<{ x: string; y: string }>({
    x: "50%",
    y: "50%",
  });

  const handleStartTour = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (tourState !== "idle") return;
    setRippleOrigin({
      x: `${e.clientX}px`,
      y: `${e.clientY}px`,
    });
    setTourState("revealing");
    window.dispatchEvent(
      new CustomEvent("portfolio:set-sound", {
        detail: { enabled: true, playWelcome: true },
      })
    );
    window.setTimeout(() => {
      setTourState("done");
    }, 950);
  };

  // Auto-dismiss overlay quietly if user scrolls away from intro without clicking
  useEffect(() => {
    if (p > 0.14 && tourState === "idle") {
      setTourState("done");
    }
  }, [p, tourState]);

  // Hide the "Click here" overlay automatically if sound is already playing on entry
  useEffect(() => {
    if (tourState !== "idle") return;
    const win = window as Window & { __portfolioSoundPlaying?: boolean };
    if (win.__portfolioSoundPlaying) {
      setTourState("done");
      return;
    }

    const onSoundPlaying = () => {
      setTourState((prev) => (prev === "idle" ? "done" : prev));
    };

    window.addEventListener("portfolio:sound-playing", onSoundPlaying);
    return () => {
      window.removeEventListener("portfolio:sound-playing", onSoundPlaying);
    };
  }, [tourState]);

  // Warm up Modal on page load and keep the pod hot with periodic pings while on the page
  useEffect(() => {
    return startModalKeepAlive();
  }, []);

  useEffect(() => {
    let rafId: number | null = null;

    const update = () => {
      rafId = null;
      const scrollable = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      const next = clamp01(window.scrollY / scrollable);
      setP((prev) => (Math.abs(next - prev) < 0.0005 ? prev : next));
    };

    const onScroll = () => {
      if (rafId === null) rafId = requestAnimationFrame(update);
    };

    const onJump = (e: Event) => {
      const target = (e as CustomEvent<{ progress?: number }>).detail?.progress;
      if (typeof target !== "number") return;
      const scrollable = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      window.scrollTo({ top: target * scrollable, behavior: "smooth" });
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    window.addEventListener("story-jump", onJump);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("story-jump", onJump);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const jumpTo = useCallback((target: number) => {
    const scrollable = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1
    );
    window.scrollTo({ top: target * scrollable, behavior: "smooth" });
  }, []);

  const handleJumpToIndex = useCallback(
    (idx: number) => {
      const target = 0.29 + (idx / Math.max(1, s.cases.length - 1)) * 0.48;
      jumpTo(target);
    },
    [jumpTo, s.cases.length]
  );

  // Measure if BentoGrids is taller than the viewport (e.g. stacked cards on iPhone)
  // so the single main storytelling scrollbar pans through them instead of showing a 2nd scrollbar
  useEffect(() => {
    const viewport = bentoViewportRef.current;
    const content = bentoContentRef.current;
    if (!viewport || !content) return;

    const measure = () => {
      const style = window.getComputedStyle(viewport);
      const padY =
        (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
      const availableH = Math.max(0, viewport.clientHeight - padY);
      const contentH = content.scrollHeight;
      const nextOverflow = Math.max(0, contentH - availableH);
      setBentoOverflow((prev) => (Math.abs(nextOverflow - prev) < 2 ? prev : nextOverflow));
    };

    measure();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(viewport);
      ro.observe(content);
    }
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [lang]);

  // Remap global progress into Bento's card-by-card exit range (and mobile vertical pan)
  const hasBentoOverflow = bentoOverflow > 20;
  const bentoPanY = hasBentoOverflow ? clamp01(p / 0.18) * bentoOverflow : 0;
  const bentoProgress = hasBentoOverflow
    ? clamp01((p - 0.14) / 0.14) * 0.62
    : clamp01(p / 0.28) * 0.62;
  const bentoAlpha = 1 - smooth((p - 0.22) / 0.06);

  // Scene 2: 3D Case Study Carousel rotating continuously with scroll (0.24 -> 0.84)
  const carouselAlpha = sceneAlpha(p, 0.24, 0.31, 0.77, 0.84);
  const carouselProgress = clamp01((p - 0.29) / 0.48);

  // Scene 3: Final Live AI Interview (#ask-me) stays pinned at the end of scroll
  const askAlpha = p <= 0.81 ? 0 : smooth((p - 0.81) / 0.07);

  const activeChapter =
    p < 0.24 ? 0 : p < 0.81 ? 1 : 2;

  return (
    <div className="relative w-full">
      {/* Invisible vertical scroll track driving all pinned scenes */}
      <div className="h-[560vh] w-full pointer-events-none" aria-hidden="true" />

      {/* Single fixed viewport — page elements transform in place without scrolling away */}
      <div className="fixed inset-0 h-[100dvh] w-full overflow-hidden flex flex-col">
        {/* Background WebGL gradient */}
        <div className="absolute inset-0 pointer-events-none z-0">
          <ThreeScene />
        </div>

        {/* Always-accessible Header */}
        <div className="relative z-50 w-full shrink-0 pt-2 sm:pt-4">
          <Header />
        </div>

        {/* Right-side minimalist chapter progress indicator */}
        <nav
          aria-label="Story progress"
          className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-50 flex flex-col items-end gap-2.5"
        >
          {CHAPTERS.map((ch, idx) => {
            const active = activeChapter === idx;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => jumpTo(ch.target)}
                aria-label={ch.label[lang]}
                className="group flex items-center gap-2 cursor-pointer"
              >
                <span
                  className={`hidden sm:inline text-[10px] font-semibold tracking-wide transition-opacity ${
                    active ? "opacity-100 text-[#9ab0d4]" : "opacity-0 group-hover:opacity-85 text-[#f2f0ec]"
                  }`}
                >
                  {ch.label[lang]}
                </span>
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    active
                      ? "h-6 w-2 bg-[#9ab0d4] shadow-[0_0_12px_rgba(154,176,212,0.55)]"
                      : "size-2 bg-[#94a3c2]/35 group-hover:bg-[#c5d4ed]"
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Full-screen translucent smoked-glass entry overlay with cinematic shockwave reveal */}
        {tourState !== "done" ? (
          <button
            type="button"
            onClick={handleStartTour}
            aria-label={
              lang === "fr"
                ? "Cliquez ici pour activer le son"
                : lang === "es"
                ? "Haz clic aquí para activar el sonido"
                : "Click here to enable sound"
            }
            style={{
              opacity: tourState === "revealing" ? 0 : 1,
              backdropFilter: tourState === "revealing" ? "blur(0px)" : "blur(2.5px)",
              WebkitBackdropFilter: tourState === "revealing" ? "blur(0px)" : "blur(2.5px)",
              transition:
                "opacity 850ms cubic-bezier(0.22, 1, 0.36, 1), backdrop-filter 850ms cubic-bezier(0.22, 1, 0.36, 1), -webkit-backdrop-filter 850ms cubic-bezier(0.22, 1, 0.36, 1)",
              pointerEvents: tourState === "revealing" ? "none" : "auto",
            }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#060911]/58 cursor-pointer overflow-hidden border-0 outline-none select-none"
          >
            {/* Expanding luminous shockwave ring radiating from exact click point */}
            <span
              aria-hidden="true"
              style={{
                left: rippleOrigin.x,
                top: rippleOrigin.y,
                transform:
                  tourState === "revealing"
                    ? "translate(-50%, -50%) scale(22)"
                    : "translate(-50%, -50%) scale(0)",
                opacity: tourState === "revealing" ? 0 : 0.75,
                transition:
                  "transform 900ms cubic-bezier(0.16, 1, 0.3, 1), opacity 850ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none fixed size-24 rounded-full border-2 border-[#9ab0d4]/80 shadow-[0_0_60px_rgba(154,176,212,0.55)]"
            />

            {/* Second soft radial flash wave */}
            <span
              aria-hidden="true"
              style={{
                left: rippleOrigin.x,
                top: rippleOrigin.y,
                transform:
                  tourState === "revealing"
                    ? "translate(-50%, -50%) scale(16)"
                    : "translate(-50%, -50%) scale(0)",
                opacity: tourState === "revealing" ? 0 : 0.35,
                transition:
                  "transform 750ms cubic-bezier(0.22, 1, 0.36, 1), opacity 650ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none fixed size-24 rounded-full bg-[#9ab0d4]/35 blur-md"
            />

            {/* Minimal centered "Click here" prompt that lifts and expands away on click */}
            <div
              style={{
                opacity: tourState === "revealing" ? 0 : 1,
                transform:
                  tourState === "revealing"
                    ? "scale(1.32) translate3d(0, -14px, 0)"
                    : "scale(1) translate3d(0, 0, 0)",
                filter: tourState === "revealing" ? "blur(8px)" : "blur(0px)",
                transition:
                  "transform 700ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms cubic-bezier(0.22, 1, 0.36, 1), filter 600ms ease-out",
              }}
              className="flex flex-col items-center gap-4"
            >
              <span className="relative flex size-16 sm:size-20 items-center justify-center rounded-full bg-[#0d1320]/78 backdrop-blur-md ring-1 ring-[#9ab0d4]/55 shadow-[0_0_40px_rgba(154,176,212,0.24)]">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#c5d4ed]/25" />
                <Volume2 className="relative h-6 w-6 sm:h-7 sm:w-7 text-[#9ab0d4] drop-shadow-sm" />
              </span>
              <span className="text-xs sm:text-sm font-semibold uppercase tracking-[0.3em] text-[#f2f0ec] drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)]">
                {lang === "fr"
                  ? "Cliquez ici"
                  : lang === "es"
                  ? "Haz clic aquí"
                  : "Click here"}
              </span>
            </div>
          </button>
        ) : null}

        {/* Bottom thin scroll progress bar (GPU scaleX avoids layout reflow on scroll) */}
        <div className="fixed bottom-0 inset-x-0 h-[3px] bg-[#94a3c2]/10 z-50 pointer-events-none">
          <div
            className="h-full w-full origin-left bg-gradient-to-r from-[#687fa6] to-[#c5d4ed]"
            style={{
              transform: `scaleX(${p.toFixed(4)})`,
              willChange: "transform",
            }}
          />
        </div>

        {/* Shared stage below Header so Scene 1 (Bento) and Scene 3 (Live AI) match Header width & spacing exactly */}
        <div className="relative z-20 flex-1 min-h-0 w-full">
          {/* Scene 1: Bento Grid (single storytelling scroll pans tall mobile stacks & exits cards) */}
          <div
            ref={bentoViewportRef}
            className="absolute inset-0 flex items-start xl:items-center justify-center pt-4 lg:pt-5 2xl:pt-6 pb-4 overflow-hidden"
            style={{
              opacity: bentoAlpha,
              pointerEvents: bentoAlpha > 0.2 ? "auto" : "none",
              visibility: bentoAlpha > 0.01 ? "visible" : "hidden",
            }}
          >
            <div
              ref={bentoContentRef}
              className="w-full"
              style={
                bentoPanY > 0
                  ? {
                      transform: `translate3d(0, -${bentoPanY.toFixed(1)}px, 0)`,
                      willChange: "transform",
                    }
                  : undefined
              }
            >
              <BentoGrids scrollProgress={bentoAlpha <= 0.01 ? 0.62 : bentoProgress} />
            </div>
          </div>

          {/* Scene 3: Live AI Interview — single clean Bento-matched card with stylish floating headline */}
          <div
            className="absolute inset-0 z-30 flex items-stretch justify-center pt-4 lg:pt-5 2xl:pt-6 pb-4 lg:pb-5 2xl:pb-6"
            style={layerStyle(askAlpha, 28)}
          >
            <div className="w-[92vw] sm:w-[90vw] max-w-7xl mx-auto h-full flex flex-col gap-3">
              <div className="relative flex-1 min-h-[320px] w-full rounded-2xl overflow-hidden bg-[#0c1220]/86 backdrop-blur-md ring-1 ring-[#94a3c2]/18 shadow-[0_24px_64px_rgba(0,0,0,0.52)]">
                {/* Stylish floating title overlay inside the avatar card */}
                <div className="pointer-events-none absolute top-5 left-5 sm:top-7 sm:left-8 z-20 flex flex-col items-start gap-2.5 max-w-[60%]">
                  <span className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8a9bb8]">
                    {lang === "fr"
                      ? "Pose-moi une question"
                      : lang === "es"
                      ? "Pregúntame algo"
                      : "Ask me something"}
                  </span>
                  <h2 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal tracking-[-0.02em] leading-[0.98] bg-gradient-to-b from-[#f2f0ec] via-[#d5deed] to-[#8a9bb8] bg-clip-text text-transparent select-none">
                    {lang === "fr" ? (
                      <>
                        Parle
                        <br />
                        avec moi.
                      </>
                    ) : lang === "es" ? (
                      <>
                        Habla
                        <br />
                        conmigo.
                      </>
                    ) : (
                      <>
                        Talk
                        <br />
                        with me.
                      </>
                    )}
                  </h2>
                  <p className="hidden sm:block text-xs sm:text-sm font-normal text-[#8a9bb8] tracking-tight">
                    {lang === "fr"
                      ? "Voix, caméra ou texte · en direct"
                      : lang === "es"
                      ? "Voz, cámara o texto · en vivo"
                      : "Voice, camera, or text · live"}
                  </p>
                </div>

                {askAlpha > 0.05 ? (
                  <TalkingAvatar promptCameraOnActive={askAlpha > 0.35} />
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Scene 2: 3D Perspective Case Study Carousel + Presenter Avatar */}
        <div
          className="absolute inset-0 z-30 flex items-center justify-center"
          style={layerStyle(carouselAlpha, 24)}
        >
          <CaseStudyCarousel3D
            progress={carouselAlpha <= 0.01 ? (p < 0.24 ? 0 : 1) : carouselProgress}
            active={carouselAlpha > 0.35}
            warmMount={p > 0.12 && p < 0.88}
            onJumpToIndex={handleJumpToIndex}
          />
        </div>
      </div>
    </div>
  );
}
