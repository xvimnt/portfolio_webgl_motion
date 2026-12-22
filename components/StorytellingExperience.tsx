"use client";

import React, { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import ThreeScene from "@/components/ThreeScene";
import Header from "@/components/Header";
import BentoGrids from "@/components/BentoGrids";
import CaseStudyCarousel3D from "@/components/CaseStudyCarousel3D";
import TalkingAvatar from "@/components/TalkingAvatar";
import { useSiteLanguage } from "@/lib/i18n";
import { requestModalWarmup } from "@/lib/clientWarmup";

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

  // Silent warmup on page load: sends "Hola." to Modal so it cold-starts early and stays hot
  useEffect(() => {
    void requestModalWarmup();
  }, []);

  useEffect(() => {
    let rafId: number | null = null;

    const update = () => {
      rafId = null;
      const scrollable = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      setP(clamp01(window.scrollY / scrollable));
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

  const jumpTo = (target: number) => {
    const scrollable = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1
    );
    window.scrollTo({ top: target * scrollable, behavior: "smooth" });
  };

  // Remap global progress into Bento's card-by-card exit range (0.0 -> 0.28 maps to 0.0 -> 0.62)
  const bentoProgress = clamp01(p / 0.28) * 0.62;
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
                    active ? "opacity-100 text-black" : "opacity-0 group-hover:opacity-75 text-black"
                  }`}
                >
                  {ch.label[lang]}
                </span>
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    active
                      ? "h-6 w-2 bg-black"
                      : "size-2 bg-black/25 group-hover:bg-black/60"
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
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/32 cursor-pointer overflow-hidden border-0 outline-none select-none"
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
              className="pointer-events-none fixed size-24 rounded-full border-2 border-white/80 shadow-[0_0_60px_rgba(255,255,255,0.65)]"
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
              className="pointer-events-none fixed size-24 rounded-full bg-white/40 blur-md"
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
              <span className="relative flex size-16 sm:size-20 items-center justify-center rounded-full bg-white/15 backdrop-blur-md ring-1 ring-white/45 shadow-[0_0_40px_rgba(0,0,0,0.25)]">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white/25" />
                <Volume2 className="relative h-6 w-6 sm:h-7 sm:w-7 text-white drop-shadow-sm" />
              </span>
              <span className="text-xs sm:text-sm font-semibold uppercase tracking-[0.3em] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
                {lang === "fr"
                  ? "Cliquez ici"
                  : lang === "es"
                  ? "Haz clic aquí"
                  : "Click here"}
              </span>
            </div>
          </button>
        ) : null}

        {/* Bottom thin scroll progress bar */}
        <div className="fixed bottom-0 inset-x-0 h-[3px] bg-black/5 z-50 pointer-events-none">
          <div
            className="h-full bg-black/80 transition-[width] duration-75 ease-out"
            style={{ width: `${Math.round(p * 100)}%` }}
          />
        </div>

        {/* Shared stage below Header so Scene 1 (Bento) and Scene 3 (Live AI) match Header width & spacing exactly */}
        <div className="relative z-20 flex-1 min-h-0 w-full">
          {/* Scene 1: Bento Grid (cards disappear one by one from 0.0 -> 0.28) */}
          <div
            className="absolute inset-0 flex items-start xl:items-center justify-center pt-4 lg:pt-5 2xl:pt-6 pb-4 overflow-y-auto xl:overflow-visible"
            style={{
              opacity: bentoAlpha,
              pointerEvents: bentoAlpha > 0.2 ? "auto" : "none",
              visibility: bentoAlpha > 0.01 ? "visible" : "hidden",
            }}
          >
            <BentoGrids scrollProgress={bentoProgress} />
          </div>

          {/* Scene 3: Live AI Interview — single clean Bento-matched card with stylish floating headline */}
          <div
            className="absolute inset-0 z-30 flex items-stretch justify-center pt-4 lg:pt-5 2xl:pt-6 pb-4 lg:pb-5 2xl:pb-6"
            style={layerStyle(askAlpha, 28)}
          >
            <div className="w-[92vw] sm:w-[90vw] max-w-7xl mx-auto h-full flex flex-col gap-3">
              <div className="relative flex-1 min-h-[320px] w-full rounded-2xl overflow-hidden bg-white/85 backdrop-blur-xl ring-1 ring-black/5 shadow-sm">
                {/* Stylish floating title overlay inside the avatar card */}
                <div className="pointer-events-none absolute top-5 left-5 sm:top-7 sm:left-8 z-20 flex flex-col items-start gap-2.5 max-w-[60%]">
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/80 backdrop-blur-md px-3 py-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-[#336277] ring-1 ring-black/10 shadow-sm">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    {lang === "fr"
                      ? "Pose-moi une question"
                      : lang === "es"
                      ? "Pregúntame algo"
                      : "Ask me something"}
                  </span>
                  <h2 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-[-0.04em] leading-[0.95] bg-gradient-to-br from-black via-zinc-800 to-[#336277] bg-clip-text text-transparent select-none">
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
                  <p className="hidden sm:block text-xs sm:text-sm font-medium text-black/50 tracking-tight">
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
            progress={carouselProgress}
            active={carouselAlpha > 0.35}
            onJumpToIndex={(idx) => {
              const target = 0.29 + (idx / Math.max(1, s.cases.length - 1)) * 0.48;
              jumpTo(target);
            }}
          />
        </div>
      </div>
    </div>
  );
}
