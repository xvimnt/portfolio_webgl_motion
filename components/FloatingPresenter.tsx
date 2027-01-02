"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { Minimize2, Play, RotateCcw, Volume2, VolumeX, User } from "lucide-react";
import { useSiteLanguage, type LangCode } from "@/lib/i18n";

const MODEL_PATH = "/models/xavi_rigged.glb?v=xvi-face-v7";
const DRACO_PATH = "/draco/";

type SectionId = "welcome" | "case-perfect-swap" | "case-log-anomaly" | "case-job-hunter";

const SECTION_AUDIO: Record<SectionId, (lang: LangCode) => string> = {
  welcome: (lang) => `/sounds/intro_${lang}.wav`,
  "case-perfect-swap": (lang) => `/sounds/case_perfect-swap_${lang}.wav`,
  "case-log-anomaly": (lang) => `/sounds/case_log-anomaly_${lang}.wav`,
  "case-job-hunter": (lang) => `/sounds/case_job-hunter_${lang}.wav`,
};

const SECTION_CAPTIONS: Record<LangCode, Record<SectionId, string>> = {
  en: {
    welcome:
      "Hi! Welcome to my portfolio. Scroll down to hear me walk through my top projects, or ask me anything at the bottom.",
    "case-perfect-swap":
      "Perfect Swap is my AI video SaaS: reference photos and depth maps straight to ComfyUI serverless renders.",
    "case-log-anomaly":
      "Log Anomaly Detector monitors 19+ microservices every 15 minutes with Isolation Forest and Teams alerts.",
    "case-job-hunter":
      "WeLookForYou combines startup outreach and automated job hunting with 370+ tailored applications, 5 assessments, and 3 interviews.",
  },
  fr: {
    welcome:
      "Bonjour ! Bienvenue sur mon portfolio. Faites défiler pour découvrir mes projets, ou posez-moi vos questions en bas de page.",
    "case-perfect-swap":
      "Perfect Swap est mon SaaS vidéo IA : des photos de référence et depth maps jusqu'au rendu ComfyUI serverless.",
    "case-log-anomaly":
      "Log Anomaly Detector surveille 19+ microservices toutes les 15 minutes via Isolation Forest et alertes Teams.",
    "case-job-hunter":
      "WeLookForYou combine prospection de startups et candidatures automatisées : 370+ envois, 5 tests techniques et 3 entretiens.",
  },
  es: {
    welcome:
      "¡Hola! Bienvenido a mi portafolio. Haz scroll para que te presente cada proyecto, o hazme preguntas abajo.",
    "case-perfect-swap":
      "Perfect Swap es mi SaaS de video con IA: de fotos de referencia y depth maps a renders en ComfyUI serverless.",
    "case-log-anomaly":
      "Log Anomaly Detector monitorea 19+ microservicios cada 15 min con Isolation Forest y alertas a Teams.",
    "case-job-hunter":
      "WeLookForYou une prospección de startups y postulaciones automatizadas: 370+ envíos, 5 pruebas técnicas y 3 entrevistas.",
  },
};

interface IndexedMorphTarget {
  influences: number[];
  jawOpen: number;
  viseme_aa: number;
  viseme_O: number;
  viseme_E: number;
  viseme_U: number;
  eyeBlinkLeft: number;
  eyeBlinkRight: number;
}

function FullBodyAvatarModel({
  analyserRef,
  isSpeaking,
}: {
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  isSpeaking: boolean;
}) {
  const { scene } = useGLTF(MODEL_PATH, DRACO_PATH);
  const groupRef = useRef<THREE.Group>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const indexedMorphs = useMemo(() => {
    const list: IndexedMorphTarget[] = [];
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        // Full-body presenter: keep shoes visible
        mesh.visible = true;
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          const d = mesh.morphTargetDictionary;
          list.push({
            influences: mesh.morphTargetInfluences,
            jawOpen: d.jawOpen ?? -1,
            viseme_aa: d.viseme_aa ?? -1,
            viseme_O: d.viseme_O ?? -1,
            viseme_E: d.viseme_E ?? -1,
            viseme_U: d.viseme_U ?? -1,
            eyeBlinkLeft: d.eyeBlinkLeft ?? -1,
            eyeBlinkRight: d.eyeBlinkRight ?? -1,
          });
        }
      }
    });
    return list;
  }, [scene]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    if (groupRef.current) {
      // Subtle breathing & gentle presenter sway
      groupRef.current.rotation.y = Math.sin(t * 0.8) * (isSpeaking ? 0.14 : 0.08);
      groupRef.current.position.y = -0.82 + Math.sin(t * 1.8) * 0.008;
    }

    let energy = 0;
    const analyser = analyserRef.current;
    if (isSpeaking && analyser) {
      if (!freqDataRef.current || freqDataRef.current.length !== analyser.frequencyBinCount) {
        freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }
      analyser.getByteFrequencyData(freqDataRef.current);
      let sum = 0;
      const bins = Math.min(28, freqDataRef.current.length);
      for (let i = 2; i < bins; i++) sum += freqDataRef.current[i];
      energy = Math.min(1, sum / Math.max(1, bins - 2) / 115);
    }

    const blinkCycle = t % 4.2;
    const blink = blinkCycle > 4.02 ? Math.sin(((blinkCycle - 4.02) / 0.18) * Math.PI) : 0;

    for (const m of indexedMorphs) {
      const lerp = (idx: number, target: number, speed = 16) => {
        if (idx < 0) return;
        const cur = m.influences[idx] ?? 0;
        m.influences[idx] = cur + (target - cur) * Math.min(1, dt * speed);
      };
      lerp(m.jawOpen, energy * 0.65);
      lerp(m.viseme_aa, energy * (0.45 + 0.3 * Math.sin(t * 13)));
      lerp(m.viseme_O, energy * (0.2 + 0.25 * Math.cos(t * 9)));
      lerp(m.viseme_E, energy * (0.15 + 0.2 * Math.sin(t * 17)));
      lerp(m.viseme_U, energy * (0.1 + 0.15 * Math.cos(t * 11)));
      lerp(m.eyeBlinkLeft, blink, 24);
      lerp(m.eyeBlinkRight, blink, 24);
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.82, 0]} scale={1}>
      <primitive object={scene} />
    </group>
  );
}

export default function FloatingPresenter({ hidden = false }: { hidden?: boolean }) {
  const { lang } = useSiteLanguage();
  const [minimized, setMinimized] = useState(false);
  const [muted, setMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>("welcome");
  const [captionVisible, setCaptionVisible] = useState(true);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const playedSectionsRef = useRef<Set<SectionId>>(new Set());
  const unlockedRef = useRef(false);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsSpeaking(false);
  }, []);

  const ensureAudioGraph = useCallback(() => {
    if (!audioRef.current) {
      const el = new Audio();
      el.crossOrigin = "anonymous";
      el.preload = "auto";
      audioRef.current = el;
    }
    if (!audioCtxRef.current && typeof window !== "undefined") {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.65;
        const src = ctx.createMediaElementSource(audioRef.current);
        src.connect(analyser);
        analyser.connect(ctx.destination);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        sourceNodeRef.current = src;
      }
    }
    return audioRef.current;
  }, []);

  const playSection = useCallback(
    async (section: SectionId, force = false) => {
      if (muted || hidden) return;
      if (!force && playedSectionsRef.current.has(section)) return;

      const el = ensureAudioGraph();
      if (!el) return;

      setActiveSection(section);
      setCaptionVisible(true);

      const src = SECTION_AUDIO[section](lang);
      if (el.src !== window.location.origin + src) {
        el.src = src;
      } else {
        el.currentTime = 0;
      }

      el.onended = () => setIsSpeaking(false);
      el.onerror = () => setIsSpeaking(false);

      try {
        if (audioCtxRef.current?.state === "suspended") {
          await audioCtxRef.current.resume();
        }
        await el.play();
        playedSectionsRef.current.add(section);
        unlockedRef.current = true;
        setAutoplayBlocked(false);
        setIsSpeaking(true);
      } catch {
        setAutoplayBlocked(true);
        setIsSpeaking(false);
      }
    },
    [ensureAudioGraph, hidden, lang, muted]
  );

  // Try automatic welcome playback on first load; gracefully fall back to first user gesture
  useEffect(() => {
    if (hidden) {
      stopAudio();
      return;
    }
    const timer = setTimeout(() => {
      void playSection("welcome", false);
    }, 650);
    return () => clearTimeout(timer);
  }, [hidden, playSection, stopAudio]);

  // Listen for custom "presenter-play" events from Hero / Case Study buttons
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ section?: SectionId; unmute?: boolean }>).detail;
      if (detail?.unmute) {
        setMuted(false);
      }
      if (detail?.section) {
        setMinimized(false);
        void playSection(detail.section, true);
      }
    };
    window.addEventListener("presenter-play", handler);
    return () => window.removeEventListener("presenter-play", handler);
  }, [playSection]);

  // Scroll-triggered case study narration via IntersectionObserver
  useEffect(() => {
    if (hidden || typeof IntersectionObserver === "undefined") return;
    const ids: SectionId[] = [
      "case-perfect-swap",
      "case-log-anomaly",
      "case-job-hunter",
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
            const id = entry.target.id as SectionId;
            setActiveSection(id);
            if (unlockedRef.current && !muted) {
              void playSection(id, false);
            }
          }
        }
      },
      { threshold: [0.45] }
    );

    for (const id of ids) {
      const node = document.getElementById(id);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [hidden, muted, playSection]);

  // If language changes mid-visit, reset played markers so replay uses the new language
  useEffect(() => {
    playedSectionsRef.current.clear();
  }, [lang]);

  useEffect(() => {
    return () => {
      stopAudio();
      sourceNodeRef.current?.disconnect();
      void audioCtxRef.current?.close();
    };
  }, [stopAudio]);

  if (hidden) return null;

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        aria-label="Open 3D presenter"
        className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full bg-black text-white px-4 py-2.5 text-xs font-semibold shadow-xl ring-1 ring-white/15 hover:bg-black/85 transition cursor-pointer"
      >
        <User className="h-4 w-4" />
        <span>{lang === "fr" ? "Présentateur 3D" : lang === "es" ? "Presentador 3D" : "3D Presenter"}</span>
      </button>
    );
  }

  const caption = SECTION_CAPTIONS[lang][activeSection];

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 flex items-end gap-2.5 pointer-events-none">
      {/* Compact caption bubble */}
      {captionVisible ? (
        <div className="pointer-events-auto hidden sm:flex flex-col gap-1.5 max-w-[230px] rounded-2xl backdrop-blur-xl bg-white/85 ring-1 ring-black/10 shadow-lg p-3 text-[11px] leading-snug text-black/85">
          <p>{caption}</p>
          {autoplayBlocked && !muted ? (
            <button
              type="button"
              onClick={() => void playSection(activeSection, true)}
              className="inline-flex w-fit items-center gap-1 rounded-full bg-black text-white px-2.5 py-1 text-[10px] font-semibold cursor-pointer hover:bg-black/85"
            >
              <Play className="h-2.5 w-2.5 fill-current" />
              {lang === "fr" ? "Activer la voix" : lang === "es" ? "Activar voz" : "Tap for voice"}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Full-body 3D presenter card */}
      <div className="pointer-events-auto relative w-[112px] h-[196px] sm:w-[136px] sm:h-[238px] rounded-2xl overflow-hidden bg-gradient-to-b from-slate-900/90 via-slate-900/80 to-slate-950/95 ring-1 ring-white/20 shadow-2xl">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.05, 2.55], fov: 36 }}
          gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
          style={{ background: "transparent" }}
        >
          <ambientLight intensity={1.1} />
          <directionalLight position={[2, 3, 4]} intensity={1.4} />
          <directionalLight position={[-2, 1, -2]} intensity={0.6} color="#93c5fd" />
          <Suspense fallback={null}>
            <FullBodyAvatarModel analyserRef={analyserRef} isSpeaking={isSpeaking} />
          </Suspense>
        </Canvas>

        {/* Top-right compact controls */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (muted) {
                setMuted(false);
                void playSection(activeSection, true);
              } else {
                setMuted(true);
                stopAudio();
              }
            }}
            aria-label={muted ? "Unmute presenter" : "Mute presenter"}
            className="size-6 rounded-full bg-black/60 text-white/90 hover:bg-black flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            aria-label="Minimize presenter"
            className="size-6 rounded-full bg-black/60 text-white/90 hover:bg-black flex items-center justify-center cursor-pointer"
          >
            <Minimize2 className="h-3 w-3" />
          </button>
        </div>

        {/* Bottom replay / voice pulse pill */}
        <button
          type="button"
          onClick={() => {
            setMuted(false);
            setCaptionVisible(true);
            void playSection(activeSection, true);
          }}
          className="absolute bottom-1.5 inset-x-1.5 flex items-center justify-center gap-1 rounded-full bg-white/15 backdrop-blur-md text-white py-1 text-[10px] font-semibold ring-1 ring-white/20 hover:bg-white/25 transition cursor-pointer"
        >
          {isSpeaking ? (
            <>
              <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {lang === "fr" ? "Parle..." : lang === "es" ? "Hablando..." : "Speaking..."}
            </>
          ) : (
            <>
              <RotateCcw className="h-2.5 w-2.5" />
              {autoplayBlocked
                ? lang === "fr"
                  ? "Écouter"
                  : lang === "es"
                  ? "Escuchar"
                  : "Listen"
                : lang === "fr"
                ? "Réécouter"
                : lang === "es"
                ? "Repetir"
                : "Replay"}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
