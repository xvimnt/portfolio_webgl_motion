"use client";

import React from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  Calendar,
  Code2,
  FileText,
  MapPin,
  Sparkles,
  Briefcase,
  Volume2,
  Mic,
  Camera,
} from "lucide-react";
import TalkingAvatar from "./TalkingAvatar";
import ScrollReveal from "./ScrollReveal";
import { useSiteLanguage } from "@/lib/i18n";

export default function PortfolioSections({
  askMeOpen,
  onToggleAskMe,
}: {
  askMeOpen: boolean;
  onToggleAskMe: (open: boolean) => void;
}) {
  const { lang, t } = useSiteLanguage();
  const s = t.sections;

  const calendlyUrl =
    process.env.NEXT_PUBLIC_CALENDLY_URL?.trim() ||
    "https://calendly.com/xvimnt/experiment6";

  const playCaseAudio = (caseId: string) => {
    window.dispatchEvent(
      new CustomEvent("presenter-play", {
        detail: { section: `case-${caseId}`, unmute: true },
      })
    );
  };

  return (
    <div className="relative z-40 w-[92vw] sm:w-[90vw] max-w-7xl mx-auto pb-20 space-y-12 sm:space-y-16">
      {/* Section 1: 3 Featured Case Studies */}
      <section id="projects" className="scroll-mt-24 space-y-6">
        <ScrollReveal>
          <div className="rounded-2xl backdrop-blur-xl bg-white/65 ring-1 ring-black/5 shadow-sm p-6 sm:p-8 flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#336277]">
              {s.caseStudiesEyebrow}
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-black tracking-tight">
              {s.caseStudiesTitle}
            </h2>
            <p className="text-sm sm:text-base text-black/70 max-w-2xl">
              {s.caseStudiesSubtitle}
            </p>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-6">
          {s.cases.map((project, idx) => (
            <ScrollReveal key={project.id} delayMs={idx * 120} className="h-full">
              <article
                id={`case-${project.id}`}
                className="group scroll-mt-24 h-full rounded-2xl backdrop-blur-xl bg-white/70 ring-1 ring-black/5 shadow-sm overflow-hidden flex flex-col"
              >
              <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
                <Image
                  src={project.image}
                  alt={project.title}
                  fill
                  sizes="(max-width: 1024px) 100vw, 33vw"
                  className="object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
                <span className="absolute top-3 left-3 rounded-full bg-black/70 backdrop-blur-md px-2.5 py-1 text-[11px] font-medium text-white ring-1 ring-white/15">
                  {project.badge}
                </span>
                <button
                  type="button"
                  onClick={() => playCaseAudio(project.id)}
                  aria-label={`Listen to ${project.title}`}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/75 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-white ring-1 ring-white/20 hover:bg-black transition cursor-pointer"
                >
                  <Volume2 className="h-3 w-3" />
                  {lang === "fr" ? "Écouter" : lang === "es" ? "Escuchar" : "Listen"}
                </button>
              </div>

              <div className="p-5 sm:p-6 flex flex-col flex-1 gap-4">
                <h3 className="text-lg sm:text-xl font-semibold text-black tracking-tight">
                  {project.title}
                </h3>

                <div className="space-y-2.5 text-xs sm:text-sm text-black/75 leading-relaxed flex-1">
                  <p>
                    <span className="font-semibold text-black">{s.problemLabel}: </span>
                    {project.problem}
                  </p>
                  <p>
                    <span className="font-semibold text-black">{s.solutionLabel}: </span>
                    {project.solution}
                  </p>
                  <p className="rounded-xl bg-emerald-500/10 ring-1 ring-emerald-700/15 px-3 py-2 text-emerald-950">
                    <span className="font-semibold">{s.resultLabel}: </span>
                    {project.result}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {project.stack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-full bg-black/5 px-2.5 py-0.5 text-[11px] font-medium text-black/75"
                    >
                      {tech}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-3 pt-1">
                  {project.liveUrl ? (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-black text-white px-4 py-2 text-xs font-semibold hover:bg-black/85 transition-colors"
                    >
                      {s.viewLive}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                  <a
                    href={project.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-white ring-1 ring-black/15 text-black px-4 py-2 text-xs font-semibold hover:bg-black/5 transition-colors"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    {s.viewRepo}
                  </a>
                </div>
              </div>
              </article>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Section 2: Dual Conversion Funnel (Clients & Recruiters) */}
      <section id="contact" className="scroll-mt-24 space-y-6">
        <ScrollReveal>
          <div className="rounded-2xl backdrop-blur-xl bg-white/65 ring-1 ring-black/5 shadow-sm p-6 sm:p-8 flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#336277]">
              {s.funnelEyebrow}
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-black tracking-tight">
              {s.funnelTitle}
            </h2>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6">
          {/* Clients / Freelance Card */}
          <ScrollReveal delayMs={60} className="h-full">
            <div className="h-full rounded-2xl backdrop-blur-xl bg-white/75 ring-1 ring-black/5 shadow-sm p-6 sm:p-8 flex flex-col gap-5">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black text-white px-3 py-1 text-[11px] font-semibold tracking-wide">
                <Sparkles className="h-3 w-3" />
                {s.clientsBadge}
              </span>
              <h3 className="text-xl sm:text-2xl font-semibold text-black tracking-tight">
                {s.clientsTitle}
              </h3>
            </div>

            <div className="space-y-3 flex-1">
              {s.clientsOffers.map((offer) => (
                <div
                  key={offer.title}
                  className="rounded-xl bg-white/80 ring-1 ring-black/5 p-4"
                >
                  <p className="text-sm font-semibold text-black">{offer.title}</p>
                  <p className="mt-1 text-xs sm:text-sm text-black/70 leading-relaxed">
                    {offer.desc}
                  </p>
                </div>
              ))}
            </div>

            <a
              href={calendlyUrl}
              target={calendlyUrl.startsWith("http") ? "_blank" : undefined}
              rel={calendlyUrl.startsWith("http") ? "noreferrer" : undefined}
              className="inline-flex w-fit items-center gap-2 rounded-full bg-black text-white px-6 py-3 text-sm font-semibold hover:bg-black/85 transition-colors shadow-sm"
            >
              <Calendar className="h-4 w-4" />
              {s.clientsCta}
              <ArrowUpRight className="h-4 w-4" />
            </a>
            </div>
          </ScrollReveal>

          {/* Recruiters Card */}
          <ScrollReveal delayMs={180} className="h-full">
            <div className="h-full rounded-2xl backdrop-blur-xl bg-white/75 ring-1 ring-black/5 shadow-sm p-6 sm:p-8 flex flex-col gap-5">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#336277] text-white px-3 py-1 text-[11px] font-semibold tracking-wide">
                <Briefcase className="h-3 w-3" />
                {s.recruitersBadge}
              </span>
              <h3 className="text-xl sm:text-2xl font-semibold text-black tracking-tight flex items-center gap-2">
                <MapPin className="h-5 w-5 text-[#336277] shrink-0" />
                {s.recruitersTitle}
              </h3>
            </div>

            <p className="text-sm text-black/75 leading-relaxed">
              {s.recruitersAvailability}
            </p>

            <div className="rounded-xl bg-white/80 ring-1 ring-black/5 p-4 space-y-1.5 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-black/55">
                {s.recruitersStackLabel}
              </p>
              <p className="text-xs sm:text-sm text-black/85 leading-relaxed font-medium">
                {s.recruitersStack}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href="/cv/Javier_Monterroso_CV_EN.pdf"
                download="Javier_Monterroso_CV_EN.pdf"
                className="inline-flex items-center gap-2 rounded-full bg-black text-white px-4 py-2.5 text-xs sm:text-sm font-semibold hover:bg-black/85 transition-colors"
              >
                <FileText className="h-4 w-4" />
                {s.cvEnCta}
              </a>
              <a
                href="mailto:jvmonteros98@gmail.com?subject=CV%20Request%20(FR)%20-%20AI%20%26%20Full-Stack"
                className="inline-flex items-center gap-2 rounded-full bg-white ring-1 ring-black/15 text-black px-4 py-2.5 text-xs sm:text-sm font-semibold hover:bg-black/5 transition-colors"
              >
                <FileText className="h-4 w-4" />
                {s.cvFrCta}
              </a>
              <a
                href="https://www.linkedin.com/in/xvimnt/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-white ring-1 ring-black/15 text-black px-4 py-2.5 text-xs sm:text-sm font-semibold hover:bg-black/5 transition-colors"
              >
                {s.linkedinCta}
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Section 3: Extra Questions / Optional Live AI Camera & Voice Interview */}
      <section id="ask-me" className="scroll-mt-24 space-y-6">
        <ScrollReveal>
          <div className="rounded-2xl backdrop-blur-xl bg-white/75 ring-1 ring-black/5 shadow-sm p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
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
              <p className="text-sm text-black/70">
                {lang === "fr"
                  ? "Activez la caméra, le micro ou posez vos questions par écrit — le moteur vocal GPU démarre uniquement ici sur votre demande."
                  : lang === "es"
                  ? "Activa la cámara, el micrófono o escribe tus preguntas — el motor de voz GPU se inicia solo aquí cuando tú decides."
                  : "Optional hands-free mode with camera, mic, or text — the GPU voice engine only wakes up here when you opt in."}
              </p>
            </div>

            {!askMeOpen ? (
              <button
                type="button"
                onClick={() => onToggleAskMe(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-black text-white px-6 py-3 text-sm font-semibold shadow-sm hover:bg-black/85 active:scale-95 transition cursor-pointer"
              >
                <Mic className="h-4 w-4" />
                {lang === "fr"
                  ? "Ouvrir l'entretien IA"
                  : lang === "es"
                  ? "Abrir entrevista IA"
                  : "Open Live AI Interview"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onToggleAskMe(false)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white ring-1 ring-black/15 text-black px-5 py-2.5 text-xs font-semibold hover:bg-black/5 transition cursor-pointer"
              >
                {lang === "fr" ? "Fermer l'entretien" : lang === "es" ? "Cerrar entrevista" : "Close Interview"}
              </button>
            )}
          </div>

          {askMeOpen ? (
            <div className="relative h-[440px] sm:h-[500px] w-full rounded-2xl overflow-hidden bg-white/80 ring-1 ring-black/10">
              <TalkingAvatar />
            </div>
          ) : null}
          </div>
        </ScrollReveal>
      </section>

      <ScrollReveal>
        <footer className="rounded-2xl backdrop-blur-xl bg-white/55 ring-1 ring-black/5 px-6 py-4 text-center text-xs text-black/65">
          {s.footerNote}
        </footer>
      </ScrollReveal>
    </div>
  );
}
