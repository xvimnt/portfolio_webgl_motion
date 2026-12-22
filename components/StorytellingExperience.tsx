"use client";

import React, { useEffect, useState } from "react";
import {
  Camera,
  Mic,
} from "lucide-react";
import ThreeScene from "@/components/ThreeScene";
import Header from "@/components/Header";
import BentoGrids from "@/components/BentoGrids";
import CaseStudyCarousel3D from "@/components/CaseStudyCarousel3D";
import TalkingAvatar from "@/components/TalkingAvatar";
import { useSiteLanguage } from "@/lib/i18n";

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
  const [askMeOpen, setAskMeOpen] = useState(true);

  // Silent warmup on page load so Modal voice GPU + LLM are already hot when reaching Live AI
  useEffect(() => {
    fetch("/api/tts/warmup", { method: "POST", cache: "no-store" }).catch(() => {});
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

          {/* Scene 3: Live AI Interview — exact same width & spacing as Header + Bento Grid */}
          <div
            className="absolute inset-0 z-30 flex items-stretch justify-center pt-4 lg:pt-5 2xl:pt-6 pb-4 lg:pb-5 2xl:pb-6"
            style={layerStyle(askAlpha, 28)}
          >
            <div className="w-[92vw] sm:w-[90vw] max-w-7xl mx-auto h-full flex flex-col gap-4 lg:gap-5 2xl:gap-6">
              <div className="shrink-0 rounded-2xl backdrop-blur-xl bg-white/75 ring-1 ring-black/5 shadow-sm px-5 sm:px-7 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1 max-w-xl">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#336277]">
                    <Camera className="h-3.5 w-3.5" />
                    {lang === "fr"
                      ? "QUESTIONS SUPPLÉMENTAIRES"
                      : lang === "es"
                      ? "¿PREGUNTAS EXTRA?"
                      : "EXTRA QUESTIONS?"}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-semibold text-black tracking-tight">
                    {lang === "fr"
                      ? "Discutez en direct avec mon avatar IA"
                      : lang === "es"
                      ? "Habla en vivo con mi avatar de IA"
                      : "Interview my 3D AI Avatar live"}
                  </h2>
                  <p className="text-xs sm:text-sm text-black/70">
                    {lang === "fr"
                      ? "Activez la caméra, le micro ou écrivez vos questions en direct."
                      : lang === "es"
                      ? "Activa la cámara, el micrófono o escribe tus preguntas en vivo."
                      : "Optional hands-free mode with camera, mic, or text."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAskMeOpen((prev) => !prev)}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-black text-white px-5 py-2.5 text-sm font-semibold shadow-sm hover:bg-black/85 active:scale-95 transition cursor-pointer"
                >
                  <Mic className="h-4 w-4" />
                  {askMeOpen
                    ? lang === "fr"
                      ? "Fermer l'entretien"
                      : lang === "es"
                      ? "Cerrar entrevista"
                      : "Close Interview"
                    : lang === "fr"
                    ? "Ouvrir l'entretien IA"
                    : lang === "es"
                    ? "Abrir entrevista IA"
                    : "Open Live AI Interview"}
                </button>
              </div>

              {askMeOpen && askAlpha > 0.05 ? (
                <div className="relative flex-1 min-h-[280px] w-full rounded-2xl overflow-hidden bg-white/85 ring-1 ring-black/5 shadow-sm">
                  <TalkingAvatar promptCameraOnActive={askAlpha > 0.35} />
                </div>
              ) : null}

              <p className="shrink-0 text-center text-[11px] text-black/55">{s.footerNote}</p>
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
