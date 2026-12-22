"use client";

import React from "react";
import Image from "next/image";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Mesh } from "three";
import {
  Activity,
  ArrowDownRight,
  Calendar,
  MapPin,
  Mic,
  Play,
  Send,
  Globe2,
} from "lucide-react";
import { useSiteLanguage } from "@/lib/i18n";

function RotatingShape() {
  const meshRef = React.useRef<Mesh>(null!);
  useFrame((_, delta) => {
    if (meshRef.current) {
      const dt = Math.min(delta, 0.05);
      meshRef.current.rotation.x += dt * 0.5;
      meshRef.current.rotation.y += dt * 0.8;
    }
  });
  return (
    <mesh ref={meshRef} rotation={[0.6, 0.4, 0]}>
      <torusKnotGeometry args={[0.6, 0.22, 72, 16]} />
      <meshStandardMaterial color="#2c2c2c" metalness={0.2} roughness={0.4} />
    </mesh>
  );
}

function RotatingShapeCanvas() {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [inView, setInView] = React.useState(true);
  const [tabVisible, setTabVisible] = React.useState(true);

  React.useEffect(() => {
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);

    let observer: IntersectionObserver | null = null;
    if (hostRef.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]) setInView(entries[0].isIntersecting);
        },
        { threshold: 0.05 }
      );
      observer.observe(hostRef.current);
    }
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className="relative w-24 h-20 sm:w-32 sm:h-24 lg:w-36 lg:h-24 xl:w-32 xl:h-24 shrink-0 overflow-hidden rounded-xl"
    >
      <Canvas
        frameloop={inView && tabVisible ? "always" : "never"}
        dpr={[1, 1.5]}
        camera={{ position: [2.2, 1.8, 2.6], fov: 50 }}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        style={{ background: "transparent" }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[2, 3, 4]} intensity={1} />
        <RotatingShape />
      </Canvas>
    </div>
  );
}

export default function BentoGrids() {
  const { lang, t } = useSiteLanguage();

  const calendlyUrl =
    process.env.NEXT_PUBLIC_CALENDLY_URL?.trim() ||
    "https://calendly.com/xvimnt/experiment6";

  const companyLogos = [
    "/images/uclah.png",
    "/images/affiliated.png",
    "/images/ufinet.jpg",
    "/images/safedose.png",
  ];

  const socialLinks = [
    {
      href: "https://www.linkedin.com/in/xvimnt/",
      src: "/svgs/linkedin.svg",
      alt: "LinkedIn",
      external: true,
    },
    {
      href: "mailto:jvmonteros98@gmail.com?subject=AI%20%26%20Full-Stack%20Inquiry",
      src: "/svgs/gmail.svg",
      alt: t.bento.email,
      external: false,
    },
    {
      href: "https://github.com/xvimnt",
      src: "/svgs/github.svg",
      alt: "GitHub",
      external: true,
    },
  ];

  return (
    <div className="w-[92vw] sm:w-[90vw] max-w-7xl mx-auto pb-6 xl:pb-0">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 xl:grid-rows-[repeat(4,minmax(150px,1fr))] gap-4 lg:gap-5 2xl:gap-6">
        {/* Card 1: Static Positioning Headline + Paris location */}
        <div className="relative rounded-2xl backdrop-blur-xl bg-white/65 ring-1 ring-black/5 shadow-sm p-5 lg:p-6 overflow-hidden flex flex-col justify-between gap-4 md:order-1 xl:order-none xl:col-start-1 xl:col-span-1 xl:row-start-1 xl:row-span-2 min-w-0">
          <div className="relative z-10 flex flex-col gap-3">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-medium text-black/80">
              <MapPin className="h-3 w-3 shrink-0" />
              {t.bento.location}
            </span>
            <h1 className="text-black text-2xl sm:text-3xl xl:text-2xl 2xl:text-3xl font-semibold leading-tight tracking-tight">
              {t.bento.roleTitle}
            </h1>
            <p className="text-xs sm:text-sm text-black/75 leading-relaxed">
              {t.bento.heroSummary}
            </p>
          </div>
          <a
            href="#projects"
            className="relative z-10 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-black hover:opacity-70 transition-opacity"
          >
            {t.bento.viewProjectsCta}
            <ArrowDownRight className="h-3.5 w-3.5" />
          </a>
          <img
            src="/svgs/waves-abstract.svg"
            alt=""
            aria-hidden
            className="pointer-events-none absolute right-0 -bottom-14 md:-bottom-20 xl:-bottom-44 2xl:-bottom-56 xl:inset-x-0 xl:-left-2 -rotate-15 w-2/3 sm:w-1/2 md:w-3/4 xl:w-full select-none opacity-35 xl:opacity-65 z-0"
          />
        </div>

        {/* Card 2: Direct channels (Calendly / LinkedIn / Email / GitHub — no +502 WhatsApp) */}
        <div className="rounded-2xl backdrop-blur-xl bg-white/65 ring-1 ring-black/5 shadow-sm p-4 sm:p-5 flex flex-col justify-center items-center gap-2.5 overflow-hidden md:order-4 md:col-span-2 xl:order-none xl:col-start-2 xl:col-span-2 xl:row-start-1 xl:row-span-1 min-w-0">
          <h2 className="text-sm sm:text-base text-center font-semibold text-black leading-snug">
            {t.bento.connectTitle}
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 w-full">
            <a
              href={calendlyUrl}
              target={calendlyUrl.startsWith("http") ? "_blank" : undefined}
              rel={calendlyUrl.startsWith("http") ? "noreferrer" : undefined}
              className="inline-flex items-center gap-2 rounded-xl bg-black text-white px-4 h-11 text-xs sm:text-sm font-semibold hover:bg-black/85 transition-colors shadow-sm"
            >
              <Calendar className="h-4 w-4" />
              {t.bento.bookCall}
            </a>
            {socialLinks.map(({ href, src, alt, external }) => (
              <a
                key={href}
                href={href}
                target={external ? "_blank" : undefined}
                rel={external ? "noreferrer" : undefined}
                aria-label={alt}
                title={alt}
                className="shrink-0 rounded-xl backdrop-blur-md bg-white/80 ring-1 ring-black/10 shadow-sm p-2.5 size-11 flex items-center justify-center hover:shadow-md transition-shadow active:scale-95"
              >
                <Image src={src} alt={alt} width={28} height={28} className="opacity-90 size-6" />
              </a>
            ))}
          </div>
        </div>

        {/* Card 3: Production Companies */}
        <div className="rounded-2xl backdrop-blur-xl bg-white/65 ring-1 ring-black/5 shadow-sm p-5 lg:p-6 flex flex-col items-center justify-center gap-3 overflow-hidden md:order-2 xl:order-none xl:col-start-4 xl:col-span-1 xl:row-start-1 xl:row-span-2 min-w-0">
          <h2 className="text-black text-base sm:text-lg text-center font-semibold leading-snug">
            {t.bento.trustedBy}
            <br />
            <span className="text-[#336277]">{t.bento.companiesCount}</span>
          </h2>
          <div className="w-full flex items-center justify-center">
            {companyLogos.map((src, i) => (
              <div
                key={src}
                className={`relative size-10 sm:size-11 rounded-full bg-white ring-2 ring-white shadow-sm overflow-hidden hover:scale-[1.03] transition-transform shrink-0 ${i !== 0 ? "-ml-2.5" : ""}`}
              >
                <Image src={src} alt="Company logo" fill sizes="48px" className="object-contain p-1" />
              </div>
            ))}
          </div>
          <p className="text-xs text-black/70 text-center leading-snug">
            {t.bento.trustedSubtitle}
          </p>
        </div>

        {/* Card 4: Guided Tour Preview (pre-recorded welcome + case studies, zero cold start) */}
        <div className="relative overflow-hidden rounded-2xl ring-1 ring-black/5 shadow-sm bg-white/75 flex items-center justify-center h-[340px] sm:h-[360px] md:h-[380px] lg:h-[400px] xl:h-full w-full order-first md:order-3 md:col-span-2 xl:order-none xl:col-start-2 xl:col-span-2 xl:row-start-2 xl:row-span-2 min-w-0">
          <div className="relative z-10 flex h-full w-full flex-col items-center justify-end p-5 sm:p-6 text-center overflow-hidden">
            <Image
              src="/images/projects/interactive-3d-portfolio.jpg"
              alt={t.bento.tryAssistantTitle}
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 50vw"
              className="object-cover object-center opacity-95"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />
            <div className="relative z-10 flex flex-col items-center gap-2.5 max-w-md">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-white/95 ring-1 ring-white/20">
                <Play className="h-3 w-3 fill-current" />
                {lang === "fr"
                  ? "Visite guidée vocale · 0 s d'attente"
                  : lang === "es"
                  ? "Recorrido guiado por voz · 0 s de espera"
                  : "Guided voice tour · instant playback"}
              </span>
              <h2 className="text-lg sm:text-xl font-semibold text-white tracking-tight">
                {t.bento.tryAssistantTitle}
              </h2>
              <p className="text-xs sm:text-sm text-white/80 leading-snug">
                {lang === "fr"
                  ? "Mon présentateur 3D vous accueille et commente chaque étude de cas au scroll. Questions en direct en bas de page."
                  : lang === "es"
                  ? "Mi presentador 3D te da la bienvenida y narra cada caso de estudio al hacer scroll. Preguntas en vivo abajo."
                  : "My 3D presenter greets you and narrates each case study as you scroll. Live AI Q&A waits at the bottom."}
              </p>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(
                      new CustomEvent("presenter-play", {
                        detail: { section: "welcome", unmute: true },
                      })
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white text-black px-4 py-2 text-xs sm:text-sm font-semibold shadow-lg hover:bg-white/90 active:scale-95 transition cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {lang === "fr"
                    ? "Écouter la bienvenue"
                    : lang === "es"
                    ? "Escuchar bienvenida"
                    : "Play Welcome"}
                </button>
                <a
                  href="#ask-me"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md text-white ring-1 ring-white/25 px-4 py-2 text-xs sm:text-sm font-semibold hover:bg-white/25 transition"
                >
                  <Mic className="h-3.5 w-3.5" />
                  {lang === "fr"
                    ? "Questions en direct"
                    : lang === "es"
                    ? "Preguntas en vivo"
                    : "Live Q&A"}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Card 5: Verifiable Production Metrics (no fake +172 / +110 / +5 numbers) */}
        <div className="relative rounded-2xl backdrop-blur-xl bg-white/65 ring-1 ring-black/5 shadow-sm p-5 flex flex-col justify-center gap-3.5 overflow-hidden md:order-5 md:row-span-2 xl:order-none xl:col-start-1 xl:col-span-1 xl:row-start-3 xl:row-span-2 min-w-0">
          <div className="pointer-events-none absolute top-2 right-2 opacity-60 hidden md:block">
            <Image src="/svgs/abstract-shape.svg" alt="" width={96} height={96} className="w-20 h-auto" />
          </div>
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <Activity className="h-6 w-6 text-black shrink-0" />
            <div className="flex flex-col min-w-0">
              <p className="text-xl 2xl:text-2xl font-semibold text-black leading-tight tabular-nums">19+</p>
              <p className="text-xs text-black/65 leading-snug">{t.bento.monitoredServices}</p>
            </div>
          </div>
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <Send className="h-6 w-6 text-black shrink-0" />
            <div className="flex flex-col min-w-0">
              <p className="text-xl 2xl:text-2xl font-semibold text-black leading-tight tabular-nums">300+</p>
              <p className="text-xs text-black/65 leading-snug">{t.bento.automatedApps}</p>
            </div>
          </div>
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <Globe2 className="h-6 w-6 text-black shrink-0" />
            <div className="flex flex-col min-w-0">
              <p className="text-xl 2xl:text-2xl font-semibold text-black leading-tight tabular-nums">5</p>
              <p className="text-xs text-black/65 leading-snug">{t.bento.countries}</p>
            </div>
          </div>
        </div>

        {/* Card 6: 6+ Years Experience */}
        <div className="rounded-2xl backdrop-blur-xl bg-white/65 ring-1 ring-black/5 shadow-sm p-5 flex flex-col justify-center items-center text-center overflow-hidden md:order-6 xl:order-none xl:col-start-4 xl:col-span-1 xl:row-start-3 xl:row-span-1 min-w-0">
          <p className="text-5xl 2xl:text-6xl font-semibold text-black leading-none tabular-nums">6+</p>
          <p className="mt-1.5 text-xs text-black/65 leading-snug">{t.bento.yearsExperience}</p>
        </div>

        {/* Card 7: Languages */}
        <div className="rounded-2xl backdrop-blur-xl bg-white/65 ring-1 ring-black/5 shadow-sm p-4 flex flex-row gap-1.5 sm:gap-2.5 items-center justify-around overflow-hidden md:order-7 xl:order-none xl:col-start-2 xl:col-span-1 xl:row-start-4 xl:row-span-1 min-w-0">
          <div className="flex flex-col items-center text-center min-w-0">
            <p className="h-8 sm:h-9 flex items-center text-lg sm:text-xl font-semibold text-black leading-tight">
              {t.bento.languages.native}
            </p>
            <p className="text-[11px] sm:text-xs text-black/65">{t.bento.languages.spanish}</p>
          </div>
          <span className="text-black/30 select-none" aria-hidden="true">•</span>
          <div className="flex flex-col items-center text-center min-w-0">
            <p className="h-8 sm:h-9 flex items-center text-2xl font-semibold text-black leading-tight">C1</p>
            <p className="text-[11px] sm:text-xs text-black/65">{t.bento.languages.english}</p>
          </div>
          <span className="text-black/30 select-none" aria-hidden="true">•</span>
          <div className="flex flex-col items-center text-center min-w-0">
            <p className="h-8 sm:h-9 flex items-center text-2xl font-semibold text-black leading-tight">C1</p>
            <p className="text-[11px] sm:text-xs text-black/65">{t.bento.languages.french}</p>
          </div>
        </div>

        {/* Card 8: Concrete AI + Full-Stack value proposition */}
        <div className="rounded-2xl backdrop-blur-xl bg-white/65 ring-1 ring-black/5 shadow-sm p-4 sm:p-5 xl:px-6 flex items-center justify-between gap-3 sm:gap-4 overflow-hidden md:order-8 md:col-span-2 xl:order-none xl:col-start-3 xl:col-span-2 xl:row-start-4 xl:row-span-1 min-w-0">
          <p className="text-sm sm:text-base lg:text-lg font-semibold text-black leading-snug flex-1 min-w-0">
            {t.bento.aiFutureCard}
          </p>
          <RotatingShapeCanvas />
        </div>
      </div>
    </div>
  );
}
