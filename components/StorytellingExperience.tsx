"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Briefcase,
  Calendar,
  Camera,
  FileText,
  MapPin,
  Mic,
  Sparkles,
} from "lucide-react";
import ThreeScene from "@/components/ThreeScene";
import Header from "@/components/Header";
import BentoGrids from "@/components/BentoGrids";
import StorytellingReveal from "@/components/StorytellingReveal";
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
  { id: "avatar", target: 0.30, label: { en: "Avatar", fr: "Avatar", es: "Avatar" } },
  { id: "projects", target: 0.45, label: { en: "Cases", fr: "Projets", es: "Casos" } },
  { id: "contact", target: 0.77, label: { en: "Work", fr: "Contact", es: "Contacto" } },
  { id: "ask", target: 0.96, label: { en: "Live AI", fr: "IA Live", es: "IA Live" } },
] as const;

export default function StorytellingExperience() {
  const { lang, t } = useSiteLanguage();
  const s = t.sections;
  const [p, setP] = useState(0);
  const [askMeOpen, setAskMeOpen] = useState(false);

  const calendlyUrl =
    process.env.NEXT_PUBLIC_CALENDLY_URL?.trim() ||
    "https://calendly.com/xvimnt/experiment6";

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

  // Remap global progress into Bento's card-by-card exit range (0.0 -> 0.25 maps to 0.0 -> 0.62)
  const bentoProgress = clamp01(p / 0.24) * 0.62;
  const bentoAlpha = 1 - smooth((p - 0.19) / 0.06);

  // Full-body 3D avatar showcase (0.19 -> 0.41)
  const avatarAlpha = sceneAlpha(p, 0.17, 0.25, 0.34, 0.41);
  const avatarLocalP = clamp01((p - 0.17) / 0.24);

  // Scene 3: 3D Case Study Carousel rotating continuously with scroll (0.38 -> 0.74)
  const carouselAlpha = sceneAlpha(p, 0.37, 0.42, 0.70, 0.75);
  const carouselProgress = clamp01((p - 0.41) / 0.29);

  // Dual Funnel (Clients & Recruiters)
  const funnelAlpha = sceneAlpha(p, 0.72, 0.77, 0.84, 0.89);

  // Final Live AI Interview (#ask-me) stays pinned at the end of scroll
  const askAlpha = p <= 0.86 ? 0 : smooth((p - 0.86) / 0.06);

  const activeChapter =
    p < 0.20 ? 0 : p < 0.37 ? 1 : p < 0.72 ? 2 : p < 0.86 ? 3 : 4;

  return (
    <div className="relative w-full">
      {/* Invisible vertical scroll track driving all pinned scenes */}
      <div className="h-[680vh] w-full pointer-events-none" aria-hidden="true" />

      {/* Single fixed viewport — page elements transform in place without scrolling away */}
      <div className="fixed inset-0 h-[100dvh] w-full overflow-hidden">
        {/* Background WebGL gradient */}
        <div className="absolute inset-0 pointer-events-none z-0">
          <ThreeScene />
        </div>

        {/* Always-accessible Header */}
        <div className="relative z-50 w-full pt-2 sm:pt-4">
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

        {/* Scene 1: Bento Grid (cards disappear one by one from 0.0 -> 0.24) */}
        <div
          className="absolute inset-x-0 top-[76px] sm:top-[104px] md:top-[122px] bottom-4 z-20 flex items-center justify-center"
          style={{
            opacity: bentoAlpha,
            pointerEvents: bentoAlpha > 0.2 ? "auto" : "none",
            visibility: bentoAlpha > 0.01 ? "visible" : "hidden",
          }}
        >
          <BentoGrids scrollProgress={bentoProgress} />
        </div>

        {/* Scene 2: Full-Body 3D Avatar Showcase */}
        <div
          className="absolute inset-0 z-20 flex items-center justify-center pt-16"
          style={{
            opacity: avatarAlpha,
            pointerEvents: avatarAlpha > 0.35 ? "auto" : "none",
            visibility: avatarAlpha > 0.01 ? "visible" : "hidden",
          }}
        >
          {avatarAlpha > 0.02 ? (
            <StorytellingReveal progress={0.45 + avatarLocalP * 0.55} />
          ) : null}
        </div>

        {/* Scene 3: 3D Perspective Case Study Carousel + Presenter Avatar */}
        <div
          className="absolute inset-0 z-30 flex items-center justify-center"
          style={layerStyle(carouselAlpha, 24)}
        >
          <CaseStudyCarousel3D
            progress={carouselProgress}
            active={carouselAlpha > 0.35}
            onJumpToIndex={(idx) => {
              const target = 0.41 + (idx / Math.max(1, s.cases.length - 1)) * 0.29;
              jumpTo(target);
            }}
          />
        </div>

        {/* Scene 4: Dual Conversion Funnel (Clients & Recruiters) */}
        <div
          className="absolute inset-0 z-30 flex items-center justify-center px-4 sm:px-6 pt-20 pb-8"
          style={layerStyle(funnelAlpha, 32)}
        >
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 max-h-[82dvh] overflow-y-auto">
            {/* Clients */}
            <div className="rounded-2xl backdrop-blur-2xl bg-white/82 ring-1 ring-black/10 shadow-xl p-5 sm:p-7 flex flex-col gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black text-white px-3 py-1 text-[10px] font-semibold tracking-wide">
                  <Sparkles className="h-3 w-3" />
                  {s.clientsBadge}
                </span>
                <h2 className="text-lg sm:text-xl font-semibold text-black tracking-tight">
                  {s.clientsTitle}
                </h2>
              </div>
              <div className="space-y-2 flex-1">
                {s.clientsOffers.map((offer) => (
                  <div
                    key={offer.title}
                    className="rounded-xl bg-white/85 ring-1 ring-black/5 p-3"
                  >
                    <p className="text-xs sm:text-sm font-semibold text-black">{offer.title}</p>
                    <p className="mt-0.5 text-[11px] sm:text-xs text-black/70 leading-snug">
                      {offer.desc}
                    </p>
                  </div>
                ))}
              </div>
              <a
                href={calendlyUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-fit items-center gap-2 rounded-full bg-black text-white px-5 py-2.5 text-xs sm:text-sm font-semibold hover:bg-black/85 transition shadow-sm"
              >
                <Calendar className="h-4 w-4" />
                {s.clientsCta}
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>

            {/* Recruiters */}
            <div className="rounded-2xl backdrop-blur-2xl bg-white/82 ring-1 ring-black/10 shadow-xl p-5 sm:p-7 flex flex-col gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#336277] text-white px-3 py-1 text-[10px] font-semibold tracking-wide">
                  <Briefcase className="h-3 w-3" />
                  {s.recruitersBadge}
                </span>
                <h2 className="text-lg sm:text-xl font-semibold text-black tracking-tight flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#336277] shrink-0" />
                  {s.recruitersTitle}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-black/75 leading-relaxed">
                {s.recruitersAvailability}
              </p>
              <div className="rounded-xl bg-white/85 ring-1 ring-black/5 p-3 space-y-1 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-black/55">
                  {s.recruitersStackLabel}
                </p>
                <p className="text-xs text-black/85 leading-relaxed font-medium">
                  {s.recruitersStack}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/cv/Javier_Monterroso_CV_EN.pdf"
                  download="Javier_Monterroso_CV_EN.pdf"
                  className="inline-flex items-center gap-1.5 rounded-full bg-black text-white px-4 py-2 text-xs font-semibold hover:bg-black/85 transition"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {s.cvEnCta}
                </a>
                <a
                  href="mailto:jvmonteros98@gmail.com?subject=CV%20Request%20(FR)%20-%20AI%20%26%20Full-Stack"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white ring-1 ring-black/15 text-black px-4 py-2 text-xs font-semibold hover:bg-black/5 transition"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {s.cvFrCta}
                </a>
                <a
                  href="https://www.linkedin.com/in/xvimnt/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-white ring-1 ring-black/15 text-black px-4 py-2 text-xs font-semibold hover:bg-black/5 transition"
                >
                  {s.linkedinCta}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Scene 5: Extra Questions / Optional Live AI Camera & Voice Interview */}
        <div
          className="absolute inset-0 z-30 flex items-center justify-center px-4 sm:px-6 pt-20 pb-8"
          style={layerStyle(askAlpha, 28)}
        >
          <div className="w-full max-w-4xl rounded-3xl backdrop-blur-2xl bg-white/85 ring-1 ring-black/10 shadow-2xl p-6 sm:p-8 flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1.5 max-w-xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#336277]">
                  <Camera className="h-3.5 w-3.5" />
                  {lang === "fr"
                    ? "QUESTIONS SUPPLÉMENTAIRES"
                    : lang === "es"
                    ? "¿PREGUNTAS EXTRA?"
                    : "EXTRA QUESTIONS?"}
                </span>
                <h2 className="text-2xl sm:text-3xl font-semibold text-black tracking-tight">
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
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-black text-white px-6 py-3 text-sm font-semibold shadow-sm hover:bg-black/85 active:scale-95 transition cursor-pointer"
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

            {askMeOpen ? (
              <div className="relative h-[380px] sm:h-[440px] w-full rounded-2xl overflow-hidden bg-white/80 ring-1 ring-black/10">
                <TalkingAvatar />
              </div>
            ) : null}

            <p className="text-center text-[11px] text-black/55">{s.footerNote}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
