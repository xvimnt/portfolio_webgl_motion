"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { Mic, Play, Send, Square, Volume2 } from "lucide-react";

const MODEL_PATH = "/models/xavi_rigged.glb";

type LangCode = "es" | "en" | "fr";

interface AvatarModelProps {
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  audioDriven: boolean;
  isTalkingReply: boolean;
}

function AvatarModel({ analyserRef, audioDriven, isTalkingReply }: AvatarModelProps) {
  const { scene } = useGLTF(MODEL_PATH);
  const groupRef = useRef<THREE.Group>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const morphMeshes = useMemo(() => {
    const list: THREE.Mesh[] = [];
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          list.push(mesh);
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

    if (groupRef.current) {
      const targetRotY = state.pointer.x * 0.16 + Math.sin(t * 0.6) * 0.03;
      const targetRotX = -state.pointer.y * 0.08 + Math.sin(t * 0.9) * 0.015;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY,
        dt * 4
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        targetRotX,
        dt * 4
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

      jawTarget = Math.min(0.65, amp * 0.65);
      aaTarget = Math.min(0.30, midAmp * 0.30);
      eTarget = Math.min(0.35, highAmp * 0.35);
      oTarget = Math.min(0.35, Math.max(0, amp - highAmp) * 0.35);
      uTarget = Math.min(0.30, Math.max(0, midAmp - amp) * 0.30);
      smileTarget = 0.12 + highAmp * 0.18;
    } else {
      const phrase = Math.sin(t * 0.85) + 0.5 * Math.sin(t * 0.35);
      const isSpeaking = isTalkingReply ? 1 : phrase > -0.35 ? 1 : 0.05;
      const syllable =
        Math.max(0, Math.sin(t * 8.2) * 0.55 + Math.sin(t * 13.7) * 0.35 + 0.20) *
        isSpeaking;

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
      <primitive object={scene} position={[0, -1.36, 0]} />
    </group>
  );
}

useGLTF.preload(MODEL_PATH);

export default function TalkingAvatar() {
  const [lang, setLang] = useState<LangCode>("es");
  const [isPlayingIntro, setIsPlayingIntro] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [isTalkingReply, setIsTalkingReply] = useState(false);

  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const stopAudioEngine = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      audioElRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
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
    setMicActive(false);
  };

  const playIntro = async (selectedLang: LangCode = lang) => {
    if (isPlayingIntro && selectedLang === lang) {
      stopAudioEngine();
      return;
    }
    stopAudioEngine();

    try {
      const audio = new Audio(`/sounds/intro_${selectedLang}.wav`);
      const ctx = new AudioContext();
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

  const toggleMic = async () => {
    if (micActive) {
      stopAudioEngine();
      return;
    }
    stopAudioEngine();

    try {
      setMicError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      setMicActive(true);
    } catch {
      setMicError("Mic unavailable");
      setMicActive(false);
    }
  };

  const speakReply = async (text: string, bcp47: string) => {
    try {
      const ttsRes = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, bcp47 }),
      });
      if (ttsRes.ok) {
        const blob = await ttsRes.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        const ctx = new AudioContext();
        const source = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.65;
        source.connect(analyser);
        analyser.connect(ctx.destination);

        audio.onended = () => {
          URL.revokeObjectURL(url);
          stopAudioEngine();
        };

        audioElRef.current = audio;
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        setIsPlayingIntro(true);
        await audio.play();
        return;
      }
    } catch {
      // Fallback to browser speechSynthesis below if HF Space is busy
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setIsTalkingReply(true);
      setTimeout(() => setIsTalkingReply(false), Math.min(8000, text.length * 55));
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = bcp47 || "es-ES";
    utter.onstart = () => setIsTalkingReply(true);
    utter.onend = () => setIsTalkingReply(false);
    utter.onerror = () => setIsTalkingReply(false);
    window.speechSynthesis.speak(utter);
  };

  const askAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || isThinking) return;

    stopAudioEngine();
    setIsThinking(true);
    setQuestion("");

    try {
      const res = await fetch("/api/talk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q }),
      });
      const data = await res.json();
      if (res.ok && data?.reply) {
        const detectedLang: LangCode =
          data.lang === "en" || data.lang === "fr" ? data.lang : "es";
        setLang(detectedLang);
        setReply(data.reply);
        speakReply(data.reply, data.bcp47 || "es-ES");
      } else {
        setReply("Could not reach AI service.");
      }
    } catch {
      setReply("Connection error.");
    } finally {
      setIsThinking(false);
    }
  };

  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.language) {
      const navLang = navigator.language.toLowerCase();
      if (navLang.startsWith("en")) setLang("en");
      else if (navLang.startsWith("fr")) setLang("fr");
      else setLang("es");
    }
    return () => stopAudioEngine();
  }, []);

  return (
    <div className="relative h-full w-full">
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.06, 0.76], fov: 30, near: 0.05, far: 15 }}
        gl={{ alpha: true, antialias: true }}
        className="h-full w-full"
      >
        <ambientLight intensity={0.85} />
        <directionalLight position={[1.2, 1.8, 2.2]} intensity={1.35} />
        <directionalLight position={[-1.5, 0.8, 1.0]} intensity={0.45} />
        <Suspense fallback={null}>
          <AvatarModel
            analyserRef={analyserRef}
            audioDriven={micActive || isPlayingIntro}
            isTalkingReply={isTalkingReply}
          />
          <Environment preset="studio" environmentIntensity={0.45} />
        </Suspense>
      </Canvas>

      {/* Glassmorphic voice & language controls (top-right) */}
      <div className="absolute top-3 right-3 z-50 flex items-center gap-1.5">
        <div className="inline-flex items-center rounded-full bg-white/55 backdrop-blur-md p-0.5 ring-1 ring-black/10 shadow-sm">
          {(["es", "en", "fr"] as LangCode[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setLang(code);
                if (isPlayingIntro) {
                  playIntro(code);
                }
              }}
              className={`px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded-full transition cursor-pointer ${
                lang === code
                  ? "bg-black/80 text-white"
                  : "text-black/70 hover:text-black"
              }`}
            >
              {code}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => playIntro(lang)}
          title={isPlayingIntro ? "Stop cloned voice intro" : "Play cloned voice intro"}
          className="inline-flex items-center gap-1 rounded-full bg-white/55 backdrop-blur-md px-2.5 py-1 text-[11px] font-medium text-black/80 ring-1 ring-black/10 shadow-sm hover:bg-white/80 transition cursor-pointer"
        >
          {isPlayingIntro ? (
            <>
              <Square className="h-3 w-3 text-rose-600 fill-rose-600" />
              <span>Stop</span>
            </>
          ) : (
            <>
              <Play className="h-3 w-3 text-black/75 fill-black/75" />
              <span>Voice</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={toggleMic}
          title={micActive ? "Stop live mic lip-sync" : "Live mic lip-sync"}
          className="inline-flex items-center gap-1 rounded-full bg-white/55 backdrop-blur-md px-2 py-1 text-[11px] font-medium text-black/80 ring-1 ring-black/10 shadow-sm hover:bg-white/80 transition cursor-pointer"
        >
          {micActive ? (
            <Mic className="h-3.5 w-3.5 text-emerald-600 animate-pulse" />
          ) : (
            <Volume2
              className="h-3.5 w-3.5 text-black/70"
              aria-label={micError || "Mic"}
            />
          )}
        </button>
      </div>

      {/* Reply bubble & OpenRouter Q&A bar (bottom-right, clear of stats pill on bottom-left) */}
      <div className="absolute bottom-3 right-3 z-50 flex flex-col items-end gap-1.5 max-w-[65%]">
        {reply && (
          <div className="rounded-2xl bg-white/75 backdrop-blur-md px-3 py-1.5 text-[11px] leading-snug text-black/85 ring-1 ring-black/10 shadow-sm">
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
                ? "Thinking..."
                : lang === "fr"
                ? "Posez une question..."
                : lang === "en"
                ? "Ask me anything..."
                : "Pregúntame algo..."
            }
            className="w-full bg-transparent text-[11px] text-black placeholder:text-black/50 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isThinking || !question.trim()}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/80 text-white hover:bg-black disabled:opacity-40 transition cursor-pointer"
            title="Ask Javier"
          >
            <Send className="h-3 w-3" />
          </button>
        </form>
      </div>
    </div>
  );
}
