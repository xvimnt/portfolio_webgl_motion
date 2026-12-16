"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { Mic, Volume2 } from "lucide-react";

const MODEL_PATH = "/models/xavi_rigged.glb";

interface AvatarModelProps {
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  micActive: boolean;
}

function AvatarModel({ analyserRef, micActive }: AvatarModelProps) {
  const { scene } = useGLTF(MODEL_PATH);
  const groupRef = useRef<THREE.Group>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  // Collect all meshes with morph targets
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

  // Smooth morph values
  const smoothRef = useRef<Record<string, number>>({
    jawOpen: 0,
    viseme_aa: 0,
    viseme_O: 0,
    viseme_E: 0,
    viseme_U: 0,
    mouthSmile: 0.15,
    eyeBlinkLeft: 0,
    eyeBlinkRight: 0,
  });

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    // Subtle idle head movement + pointer tracking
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

    // Natural blinking every ~3.8s
    const blinkCycle = t % 3.8;
    const blinkTarget =
      blinkCycle > 3.62 && blinkCycle < 3.78
        ? Math.sin(((blinkCycle - 3.62) / 0.16) * Math.PI)
        : 0;

    // Speech targets: live mic audio if active, otherwise organic speech cadence
    let jawTarget = 0;
    let aaTarget = 0;
    let oTarget = 0;
    let eTarget = 0;
    let uTarget = 0;
    let smileTarget = 0.18;

    if (micActive && analyserRef.current) {
      const analyser = analyserRef.current;
      if (!freqDataRef.current || freqDataRef.current.length !== analyser.frequencyBinCount) {
        freqDataRef.current = new Uint8Array(analyser.frequencyBinCount);
      }
      analyser.getByteFrequencyData(freqDataRef.current);
      const data = freqDataRef.current;

      // Split voice energy into low (jaw), mid (aa/E), high (O/U)
      let low = 0;
      let mid = 0;
      let high = 0;
      for (let i = 2; i < 10; i++) low += data[i] || 0;
      for (let i = 10; i < 28; i++) mid += data[i] || 0;
      for (let i = 28; i < 55; i++) high += data[i] || 0;

      const amp = Math.min(1, (low / (8 * 255)) * 2.1);
      const midAmp = Math.min(1, (mid / (18 * 255)) * 2.2);
      const highAmp = Math.min(1, (high / (27 * 255)) * 2.5);

      // Keep combined mouth opening bounded <= 0.85 so the face never over-stretches
      jawTarget = Math.min(0.65, amp * 0.65);
      aaTarget = Math.min(0.30, midAmp * 0.30);
      eTarget = Math.min(0.35, highAmp * 0.35);
      oTarget = Math.min(0.35, Math.max(0, amp - highAmp) * 0.35);
      uTarget = Math.min(0.30, Math.max(0, midAmp - amp) * 0.30);
      smileTarget = 0.12 + highAmp * 0.18;
    } else {
      // Organic conversational speech cadence (bounded so mouth never over-opens)
      const phrase = Math.sin(t * 0.85) + 0.5 * Math.sin(t * 0.35);
      const isSpeaking = phrase > -0.35 ? 1 : 0.05;
      const syllable =
        Math.max(0, Math.sin(t * 8.2) * 0.55 + Math.sin(t * 13.7) * 0.35 + 0.20) *
        isSpeaking;

      // Blend cleanly between vowel shapes without stacking jaw drops
      const vowelPhase = (Math.sin(t * 2.9) + 1) * 0.5;
      jawTarget = Math.min(0.68, syllable * 0.62);
      aaTarget = vowelPhase < 0.35 ? syllable * 0.25 : 0;
      oTarget = vowelPhase >= 0.35 && vowelPhase < 0.65 ? syllable * 0.42 : 0;
      eTarget = vowelPhase >= 0.65 && vowelPhase < 0.85 ? syllable * 0.35 : 0;
      uTarget = vowelPhase >= 0.85 ? syllable * 0.38 : 0;
      smileTarget = 0.14 + Math.max(0, Math.sin(t * 1.1)) * 0.12;
    }

    const s = smoothRef.current;
    const speed = micActive ? 22 : 14;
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
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const stopMic = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    analyserRef.current = null;
    setMicActive(false);
  };

  const toggleMic = async () => {
    if (micActive) {
      stopMic();
      return;
    }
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

  useEffect(() => {
    return () => stopMic();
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
          <AvatarModel analyserRef={analyserRef} micActive={micActive} />
          <Environment preset="studio" environmentIntensity={0.45} />
        </Suspense>
      </Canvas>

      {/* Subtle glassmorphic voice toggle button */}
      <button
        type="button"
        onClick={toggleMic}
        title={micActive ? "Stop live voice lip-sync" : "Speak with your voice"}
        className="absolute top-3 right-3 z-50 inline-flex items-center gap-1.5 rounded-full bg-white/50 backdrop-blur-md px-2.5 py-1 text-[11px] font-medium text-black/80 ring-1 ring-black/10 shadow-sm hover:bg-white/75 transition cursor-pointer"
      >
        {micActive ? (
          <>
            <Mic className="h-3.5 w-3.5 text-emerald-600 animate-pulse" />
            <span>Live Voice</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3.5 w-3.5 text-black/70" />
            <span>{micError ? "Mic Blocked" : "Talk"}</span>
          </>
        )}
      </button>
    </div>
  );
}
