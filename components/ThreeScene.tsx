"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, MeshTransmissionMaterial } from "@react-three/drei";
import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";

function BubbleMaterial() {
  return (
    <MeshTransmissionMaterial
      samples={8}
      resolution={256}
      transmission={1}
      thickness={1.2}
      roughness={0.08}
      clearcoat={1}
      clearcoatRoughness={0.12}
      chromaticAberration={0.02}
      anisotropicBlur={0.2}
      distortion={0.05}
      distortionScale={0.2}
      temporalDistortion={0.05}
      ior={1.25}
      envMapIntensity={1.4}
      color="#ffffff"
      attenuationColor="#a78bfa"
      attenuationDistance={2.0}
      backside
    />
  );
}

function BubblePortrait() {
  const groupRef = useRef<THREE.Group>(null);
  const target = useRef({ rx: 0, ry: 0, tz: 0 });
  const reveal = useRef(0);
  const secondBubbleRef = useRef<THREE.Group>(null);
  const shapesRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  useEffect(() => {
    const main = document.querySelector("main");
    const scroller: HTMLElement | Window = (main as HTMLElement) || window;
    const onScroll = () => {
      const h = (scroller instanceof Window)
        ? window.innerHeight || 1
        : (scroller as HTMLElement).clientHeight || 1;
      const y = (scroller instanceof Window)
        ? window.scrollY
        : (scroller as HTMLElement).scrollTop;
      const p = Math.max(0, Math.min(1.5, y / h));
      target.current.ry = p * 0.35;
      target.current.rx = -p * 0.12;
      target.current.tz = -p * 0.25;
      // Reveal starts after ~1/2 screen scroll, fully visible by ~1 screen
      reveal.current = Math.max(0, Math.min(1, (p - 0.5) / 0.5));
    };
    onScroll();
    scroller.addEventListener("scroll", onScroll as any, { passive: true } as any);
    return () => scroller.removeEventListener("scroll", onScroll as any);
  }, []);

  // Initialize base positions and motion parameters for floating shapes
  useEffect(() => {
    if (!shapesRef.current) return;
    shapesRef.current.children.forEach((child, i) => {
      // Store base position and motion params in userData
      child.userData.base = child.position.clone();
      child.userData.speed = 0.4 + 0.25 * (1 + Math.sin(i * 1.37));
      child.userData.amp = new THREE.Vector2(0.8 + (i % 3) * 0.25, 0.6 + ((i + 1) % 4) * 0.2);
      child.userData.phase = i * 0.9;
    });
  }, []);

  useFrame((_, delta) => {
    timeRef.current += delta;
    const g = groupRef.current;
    if (!g) return;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, target.current.ry, 4, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, target.current.rx, 4, delta);
    g.position.z = THREE.MathUtils.damp(g.position.z, target.current.tz, 4, delta);

    // No text overlay fade for the first bubble; keep only scaling/position animations

    // Animate second bubble entrance
    const r = reveal.current;
    const secondTargetScale = THREE.MathUtils.clamp(r, 0.001, 1); // grow from ~0 to 1
    if (secondBubbleRef.current) {
      const s2 = THREE.MathUtils.damp(secondBubbleRef.current.scale.x, secondTargetScale, 6, delta);
      secondBubbleRef.current.scale.setScalar(s2);
      // Slide from right to center
      const targetX = THREE.MathUtils.lerp(2.6, 0, r);
      secondBubbleRef.current.position.x = THREE.MathUtils.damp(secondBubbleRef.current.position.x, targetX, 6, delta);
    }

    // Subtle rotation for decorative shapes
    if (shapesRef.current) {
      shapesRef.current.rotation.y += delta * 0.05;
      shapesRef.current.rotation.x += delta * 0.02;

      // Per-shape floating motion
      const t = timeRef.current;
      shapesRef.current.children.forEach((child, i) => {
        const base: THREE.Vector3 = child.userData.base ?? child.position.clone();
        const speed: number = child.userData.speed ?? 0.5;
        const amp: THREE.Vector2 = child.userData.amp ?? new THREE.Vector2(0.8, 0.6);
        const phase: number = child.userData.phase ?? 0;
        const tx = base.x + Math.sin(t * speed + phase) * amp.x * 1.2;
        const ty = base.y + Math.cos(t * (speed * 0.9) + phase) * amp.y * 1.2;
        const tz = base.z + Math.sin(t * (speed * 0.6) + phase) * 0.3;
        // Damp towards target positions for smoothness
        child.position.x = THREE.MathUtils.damp(child.position.x, tx, 3, delta);
        child.position.y = THREE.MathUtils.damp(child.position.y, ty, 3, delta);
        child.position.z = THREE.MathUtils.damp(child.position.z, tz, 3, delta);
        // Gentle self-rotation
        child.rotation.y += delta * 0.2 * Math.sign(Math.sin(phase));
        child.rotation.x += delta * 0.07 * Math.sign(Math.cos(phase));
      });
    }
  });

  return (
    <group ref={groupRef}>
      {/* Decorative glassmorphism shapes floating around the photo */}
      <group ref={shapesRef}>
        {/* Scatter a set of shapes across a wide area */}
        <mesh position={[-4.2, 1.2, -0.8]} rotation={[0.5, 0.2, 0.1]} castShadow receiveShadow>
          <torusGeometry args={[0.9, 0.14, 64, 96]} />
          <BubbleMaterial />
        </mesh>
        <mesh position={[3.6, -0.6, 0.2]} rotation={[0.2, 0.8, -0.3]} castShadow receiveShadow>
          <icosahedronGeometry args={[0.7, 2]} />
          <BubbleMaterial />
        </mesh>
        <mesh position={[-1.2, 2.4, -0.6]} rotation={[0.3, -0.5, 0.2]} castShadow receiveShadow>
          <torusKnotGeometry args={[0.55, 0.1, 160, 24]} />
          <BubbleMaterial />
        </mesh>
        <mesh position={[1.4, 1.8, -0.2]} rotation={[0.1, 0.3, 0.2]} castShadow receiveShadow>
          <torusGeometry args={[0.6, 0.12, 64, 96]} />
          <BubbleMaterial />
        </mesh>
        <mesh position={[-3.8, -1.4, 0]} rotation={[0.2, -0.3, 0.1]} castShadow receiveShadow>
          <icosahedronGeometry args={[0.55, 1]} />
          <BubbleMaterial />
        </mesh>
        <mesh position={[2.2, -2.0, -0.5]} rotation={[0.25, -0.1, 0.25]} castShadow receiveShadow>
          <torusKnotGeometry args={[0.5, 0.09, 120, 18]} />
          <BubbleMaterial />
        </mesh>
      </group>
      {/* Second bubble group (appears and slides in on scroll) */}
      <group ref={secondBubbleRef} position={[2.6, 0, 0]} scale={[0.001, 0.001, 0.001]}>
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[1.1, 64, 64]} />
          <BubbleMaterial />
        </mesh>
        <mesh rotation={[0, Math.PI, 0]}>
          <sphereGeometry args={[1.0, 64, 64]} />
          {/* Placeholder inner material for second bubble; can be replaced with another texture */}
          <meshStandardMaterial color="#d1d5db" roughness={0.5} metalness={0} envMapIntensity={0.6} />
        </mesh>
      </group>
    </group>
  );
}

export default function ThreeScene() {
  return (
    <div className="w-full h-[100svh]">
      <Canvas shadows camera={{ position: [0, 0, 6], fov: 35 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 5, 5]} intensity={0.8} castShadow />
        <Suspense fallback={null}>
          <Environment preset="studio" />
          <BubblePortrait />
        </Suspense>
        {/* Controls removed to make card static (no dragging) */}
      </Canvas>
    </div>
  );
}
