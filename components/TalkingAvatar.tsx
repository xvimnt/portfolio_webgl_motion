"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { Play, Send, Square, X } from "lucide-react";
import CameraInterviewModal from "./CameraInterviewModal";
import { useCameraInterview } from "@/hooks/useCameraInterview";
import { detectBrowserLang, LangCode, TRANSLATIONS } from "@/lib/i18n";

const MODEL_PATH = "/models/xavi_rigged.glb?v=bd8b374";

interface AvatarModelProps {
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  audioDriven: boolean;
  isTalkingReply: boolean;
}

function AvatarModel({
  analyserRef,
  pointerRef,
  audioDriven,
  isTalkingReply,
}: AvatarModelProps) {
  const { scene } = useGLTF(MODEL_PATH);
  const groupRef = useRef<THREE.Group>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  // Collect all meshes with morph targets & tune body/eye material to prevent white specular glare
  const morphMeshes = useMemo(() => {
    const list: THREE.Mesh[] = [];
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          list.push(mesh);
        }

        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial && m.name === "avaturn_body_material") {
            // Skin & eyes are dielectric; eliminate mirror/specular glare on pupils while keeping full diffuse brightness
            m.metalness = 0;
            m.envMapIntensity = 0.05;
            if (!m.userData.eyeGlarePatched) {
              m.userData.eyeGlarePatched = true;
              m.customProgramCacheKey = () => "avaturn-body-eye-glare-fix-v2";
              m.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader.replace(
                  "#include <roughnessmap_fragment>",
                  "#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, 0.88);"
                );
              };
              m.needsUpdate = true;
            }
          }
        }
      }
    });
    return list;
  }, [scene]);

  const smoothRef = useRef<Record<string, number>>({
    jawOpen: 0,
    viseme_aa: 0,
    viseme_O: 0,
    viseme_E: 0,
    viseme_U: 0,
    mouthSmile: 0.14,
    eyeBlinkLeft: 0,
    eyeBlinkRight: 0,
  });

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    // Subtle idle head movement + global window pointer tracking
    if (groupRef.current) {
      const px = pointerRef.current.x;
      const py = pointerRef.current.y;
      const targetRotY = px * 0.38 + Math.sin(t * 0.6) * 0.025;
      const targetRotX = -py * 0.2 + Math.sin(t * 0.9) * 0.012;
      groupRef.current.rotation.y = THREE.MathUtils.damp(
        groupRef.current.rotation.y,
        targetRotY,
        6,
        dt
      );
      groupRef.current.rotation.x = THREE.MathUtils.damp(
        groupRef.current.rotation.x,
        targetRotX,
        6,
        dt
      );
    }

    const blinkCycle = t % 3.8;
    const blinkTarget =
      blinkCycle > 3.62 && blinkCycle < 3.78
        ? Math.sin(((blinkCycle - 3.62) / 0.16) * Math.PI)
        : 0;

    let jawTarget = 0;
    let aaTarget = 0;
    let oTarget = 0;
    let eTarget = 0;
    let uTarget = 0;
    let smileTarget = 0.14;

    if (audioDriven && analyserRef.current) {
      const analyser = analyserRef.current;
      if (!freqDataRef.current || freqDataRef.current.length !== analyser.frequencyBinCount) {
        freqDataRef.current = new Uint8Array(analyser.frequencyBinCount);
      }
      analyser.getByteFrequencyData(freqDataRef.current);
      const data = freqDataRef.current;

      let low = 0;
      let mid = 0;
      let high = 0;
      for (let i = 2; i < 10; i++) low += data[i] || 0;
      for (let i = 10; i < 28; i++) mid += data[i] || 0;
      for (let i = 28; i < 55; i++) high += data[i] || 0;

      const amp = Math.min(1, (low / (8 * 255)) * 2.1);
      const midAmp = Math.min(1, (mid / (18 * 255)) * 2.2);
      const highAmp = Math.min(1, (high / (27 * 255)) * 2.5);

      // Light noise gate so pauses/silence keep the mouth cleanly closed
      if (amp > 0.04 || midAmp > 0.04) {
        jawTarget = Math.min(0.65, amp * 0.65);
        aaTarget = Math.min(0.30, midAmp * 0.30);
        eTarget = Math.min(0.35, highAmp * 0.35);
        oTarget = Math.min(0.35, Math.max(0, amp - highAmp) * 0.35);
        uTarget = Math.min(0.30, Math.max(0, midAmp - amp) * 0.30);
        smileTarget = 0.12 + highAmp * 0.18;
      }
    } else if (isTalkingReply) {
      const syllable = Math.max(
        0,
        Math.sin(t * 8.2) * 0.55 + Math.sin(t * 13.7) * 0.35 + 0.2
      );
      const vowelPhase = (Math.sin(t * 2.9) + 1) * 0.5;
      jawTarget = Math.min(0.68, syllable * 0.62);
      aaTarget = vowelPhase < 0.35 ? syllable * 0.25 : 0;
      oTarget = vowelPhase >= 0.35 && vowelPhase < 0.65 ? syllable * 0.42 : 0;
      eTarget = vowelPhase >= 0.65 && vowelPhase < 0.85 ? syllable * 0.35 : 0;
      uTarget = vowelPhase >= 0.85 ? syllable * 0.38 : 0;
      smileTarget = 0.14 + Math.max(0, Math.sin(t * 1.1)) * 0.12;
    }

    const s = smoothRef.current;
    const speed = audioDriven ? 22 : 14;
    s.jawOpen = THREE.MathUtils.lerp(s.jawOpen, jawTarget, dt * speed);
    s.viseme_aa = THREE.MathUtils.lerp(s.viseme_aa, aaTarget, dt * speed);
    s.viseme_O = THREE.MathUtils.lerp(s.viseme_O, oTarget, dt * speed);
    s.viseme_E = THREE.MathUtils.lerp(s.viseme_E, eTarget, dt * speed);
    s.viseme_U = THREE.MathUtils.lerp(s.viseme_U, uTarget, dt * speed);
    s.mouthSmile = THREE.MathUtils.lerp(s.mouthSmile, smileTarget, dt * 6);
    s.eyeBlinkLeft = THREE.MathUtils.lerp(s.eyeBlinkLeft, blinkTarget, dt * 28);
    s.eyeBlinkRight = THREE.MathUtils.lerp(s.eyeBlinkRight, blinkTarget, dt * 28);

    for (const mesh of morphMeshes) {
      const dict = mesh.morphTargetDictionary!;
      const inf = mesh.morphTargetInfluences!;
      for (const [key, val] of Object.entries(s)) {
        const idx = dict[key];
        if (idx !== undefined) {
          inf[idx] = val;
        }
      }
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={scene} position={[0, -1.43, 0]} />
    </group>
  );
}

useGLTF.preload(MODEL_PATH);

export default function TalkingAvatar() {
  const [lang, setLang] = useState<LangCode>("en");
  const t = TRANSLATIONS[lang];
  const [isPlayingIntro, setIsPlayingIntro] = useState(false);
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [isTalkingReply, setIsTalkingReply] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(true);
  const [isRateLimited, setIsRateLimited] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const soundEnabledRef = useRef<boolean>(false);
  const isThinkingRef = useRef<boolean>(false);
  isThinkingRef.current = isThinking;
  const historyRef = useRef<Array<{ role: "user" | "assistant"; content: string }>>([]);

  useEffect(() => {
    const updatePointer = (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
      const halfW = Math.max(window.innerWidth * 0.5, 1);
      const halfH = Math.max(window.innerHeight * 0.5, 1);
      pointerRef.current.x = THREE.MathUtils.clamp((clientX - cx) / halfW, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(-(clientY - cy) / halfH, -1, 1);
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
    };

    const handleMouseLeave = () => {
      pointerRef.current.x = 0;
      pointerRef.current.y = 0;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  const stopAudioEngine = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      audioElRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    analyserRef.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingIntro(false);
    setIsTalkingReply(false);
  };

  const startIntro = async (selectedLang: LangCode = lang) => {
    stopAudioEngine();
    try {
      const audio = new Audio(`/sounds/intro_${selectedLang}.wav`);
      const ctx = new AudioContext();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);
      analyser.connect(ctx.destination);

      audio.onended = () => {
        stopAudioEngine();
      };

      audioElRef.current = audio;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      setIsPlayingIntro(true);
      await audio.play();
    } catch {
      stopAudioEngine();
    }
  };

  const playIntro = async (selectedLang: LangCode = lang) => {
    if (isPlayingIntro && selectedLang === lang) {
      stopAudioEngine();
      return;
    }
    await startIntro(selectedLang);
  };

  const speakReply = async (
    text: string,
    bcp47: string,
    onSpeakStart: () => void
  ) => {
    let started = false;
    const triggerStart = () => {
      if (started) return;
      started = true;
      onSpeakStart();
    };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);
      const ttsRes = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, bcp47 }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!soundEnabledRef.current) {
        triggerStart();
        return;
      }

      if (ttsRes.ok) {
        const blob = await ttsRes.blob();
        if (!soundEnabledRef.current) {
          triggerStart();
          return;
        }
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        const ctx = new AudioContext();
        if (ctx.state === "suspended") {
          await ctx.resume();
        }
        const source = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.65;
        source.connect(analyser);
        analyser.connect(ctx.destination);

        audio.onplay = () => {
          triggerStart();
        };
        audio.onended = () => {
          URL.revokeObjectURL(url);
          stopAudioEngine();
          setReply(null);
        };

        audioElRef.current = audio;
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        setIsPlayingIntro(true);
        await audio.play();
        triggerStart();
        return;
      }
    } catch {
      // Fallback to browser speechSynthesis below if HF Space is busy or times out
    }

    if (!soundEnabledRef.current) {
      triggerStart();
      return;
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      triggerStart();
      setIsTalkingReply(true);
      setTimeout(() => {
        setIsTalkingReply(false);
        setReply(null);
      }, Math.min(8000, text.length * 55));
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = bcp47 || "es-ES";
    utter.onstart = () => {
      setIsTalkingReply(true);
      triggerStart();
    };
    utter.onend = () => {
      setIsTalkingReply(false);
      setReply(null);
    };
    utter.onerror = () => {
      setIsTalkingReply(false);
      triggerStart();
    };
    window.speechSynthesis.speak(utter);
    setTimeout(triggerStart, 300);
  };

  const submitQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || isThinkingRef.current) return;

    stopAudioEngine();
    setReply(null);
    setIsThinking(true);
    isThinkingRef.current = true;

    try {
      const res = await fetch("/api/talk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: q,
          history: historyRef.current.slice(-6),
        }),
      });
      const data = await res.json();
      if (res.status === 429) {
        setIsRateLimited(true);
        setReply(t.avatar.rateLimitError);
        return;
      }
      if (res.ok && data?.reply) {
        const detectedLang: LangCode =
          data.lang === "es" || data.lang === "fr" ? data.lang : "en";
        setLang(detectedLang);
        historyRef.current = [
          ...historyRef.current.slice(-4),
          { role: "user", content: q },
          { role: "assistant", content: data.reply },
        ];
        if (soundEnabledRef.current) {
          await speakReply(data.reply, data.bcp47 || "en-US", () => {
            setReply(data.reply);
            setIsThinking(false);
            isThinkingRef.current = false;
          });
        } else {
          setReply(data.reply);
        }
      } else {
        setReply(t.avatar.serviceError);
      }
    } catch {
      setReply(t.avatar.connectionError);
    } finally {
      setIsThinking(false);
      isThinkingRef.current = false;
    }
  };

  const askAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || isThinkingRef.current) return;
    setQuestion("");
    await submitQuestion(q);
  };

  const submitQuestionRef = useRef(submitQuestion);
  submitQuestionRef.current = submitQuestion;

  const { startInterview } = useCameraInterview({
    isAvatarBusy: isThinking || isPlayingIntro || isTalkingReply || isRateLimited,
    onQuestionDetected: (transcript) => {
      void submitQuestionRef.current(transcript);
    },
  });

  const handleAcceptCamera = async () => {
    // Enable sound automatically so the 3D avatar speaks back during the live interview
    soundEnabledRef.current = true;
    window.dispatchEvent(
      new CustomEvent("portfolio:set-sound", {
        detail: { enabled: true, playWelcome: false },
      })
    );
    await startInterview();
    setShowCameraModal(false);
  };

  const startIntroRef = useRef(startIntro);
  startIntroRef.current = startIntro;
  const stopAudioEngineRef = useRef(stopAudioEngine);
  stopAudioEngineRef.current = stopAudioEngine;

  useEffect(() => {
    setLang(detectBrowserLang());
    soundEnabledRef.current = Boolean(
      (window as Window & { __portfolioSoundEnabled?: boolean }).__portfolioSoundEnabled
    );

    const handleSoundToggled = (event: Event) => {
      const detail = (
        event as CustomEvent<{ enabled?: boolean; playWelcome?: boolean }>
      ).detail;
      const isEnabled = Boolean(detail?.enabled);
      soundEnabledRef.current = isEnabled;

      if (isEnabled && detail?.playWelcome) {
        const browserLang = detectBrowserLang();
        setLang(browserLang);
        void startIntroRef.current(browserLang);
      } else if (!isEnabled) {
        stopAudioEngineRef.current();
      }
    };

    window.addEventListener("portfolio:sound-toggled", handleSoundToggled);
    return () => {
      window.removeEventListener("portfolio:sound-toggled", handleSoundToggled);
      stopAudioEngineRef.current();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full">
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 0.94], fov: 30, near: 0.05, far: 15 }}
        gl={{
          alpha: true,
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
        className="h-full w-full"
      >
        {/* Bright, even diffuse lighting keeps the avatar vivid without creating specular glare in the pupils */}
        <ambientLight intensity={0.95} />
        <hemisphereLight args={["#ffffff", "#d8e2ec", 1.75]} />
        <directionalLight position={[2.8, 3.0, 1.0]} intensity={0.6} color="#fff9f0" />
        <directionalLight position={[-2.5, 1.2, 1.0]} intensity={0.35} color="#eef6ff" />
        <directionalLight position={[0, 1.8, -2.2]} intensity={0.5} />
        <Suspense fallback={null}>
          <AvatarModel
            analyserRef={analyserRef}
            pointerRef={pointerRef}
            audioDriven={isPlayingIntro}
            isTalkingReply={isTalkingReply}
          />
        </Suspense>
        <Suspense fallback={null}>
          <Environment resolution={128} environmentIntensity={0.25}>
            <Lightformer
              form="rect"
              intensity={1.5}
              position={[0, 4, -2]}
              scale={[8, 4, 1]}
              color="#ffffff"
            />
            <Lightformer
              form="rect"
              intensity={0.8}
              position={[-4, 1, 1]}
              scale={[4, 4, 1]}
              color="#eef6ff"
            />
            <Lightformer
              form="rect"
              intensity={0.8}
              position={[4, 1, 1]}
              scale={[4, 4, 1]}
              color="#fff7ed"
            />
          </Environment>
        </Suspense>
      </Canvas>

      {/* Glassmorphic voice intro control (top-right) */}
      <div className="absolute top-3 right-3 z-50 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => playIntro(lang)}
          title={isPlayingIntro ? t.avatar.stopIntroTitle : t.avatar.playIntroTitle}
          className="inline-flex items-center gap-1 rounded-full bg-white/55 backdrop-blur-md px-2.5 py-1 text-[11px] font-medium text-black/80 ring-1 ring-black/10 shadow-sm hover:bg-white/80 transition cursor-pointer"
        >
          {isPlayingIntro ? (
            <>
              <Square className="h-3 w-3 text-rose-600 fill-rose-600" />
              <span>{t.avatar.stop}</span>
            </>
          ) : (
            <>
              <Play className="h-3 w-3 text-black/75 fill-black/75" />
              <span>{t.avatar.voice}</span>
            </>
          )}
        </button>
      </div>

      {/* Reply bubble & OpenRouter Q&A bar (bottom-right, clear of stats pill on bottom-left) */}
      <div className="absolute bottom-3 right-3 z-50 flex flex-col items-end gap-1.5 max-w-[65%]">
        {reply && (
          <div className="relative rounded-2xl bg-white/80 backdrop-blur-md pl-3 pr-7 py-2 text-[11px] leading-snug text-black/85 ring-1 ring-black/10 shadow-sm">
            <button
              type="button"
              onClick={() => setReply(null)}
              aria-label={t.avatar.closeReplyAria}
              className="absolute top-1.5 right-1.5 inline-flex size-4 items-center justify-center rounded-full text-black/45 hover:bg-black/10 hover:text-black transition cursor-pointer"
            >
              <X className="h-2.5 w-2.5" />
            </button>
            {reply}
          </div>
        )}
        <form
          onSubmit={askAvatar}
          className="flex items-center gap-1 rounded-full bg-white/60 backdrop-blur-md pl-3 pr-1 py-1 ring-1 ring-black/10 shadow-sm w-44 md:w-56"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              isThinking
                ? t.avatar.thinkingPlaceholder
                : t.avatar.askPlaceholder
            }
            className="w-full bg-transparent text-[11px] text-black placeholder:text-black/50 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isThinking || !question.trim()}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/80 text-white hover:bg-black disabled:opacity-40 transition cursor-pointer"
            title={t.avatar.askButtonTitle}
          >
            <Send className="h-3 w-3" />
          </button>
        </form>
      </div>

      <CameraInterviewModal
        open={showCameraModal}
        lang={lang}
        onAccept={handleAcceptCamera}
        onDismiss={() => setShowCameraModal(false)}
      />
    </div>
  );
}
