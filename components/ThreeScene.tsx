"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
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

type BubblePortraitProps = {
  onFadeChange?: (fade: number) => void;
};

function BubblePortrait({ onFadeChange }: BubblePortraitProps) {
  const groupRef = useRef<THREE.Group>(null);
  const target = useRef({ rx: 0, ry: 0, tz: 0 });
  const shapesRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);
  const fadeRef = useRef(1);
  const prevFadeRef = useRef(1);
  const { camera, size } = useThree();
  const mouseNDC = useRef(new THREE.Vector2());
  const mouseWorld = useRef(new THREE.Vector3());
  const mouseWorldPrev = useRef(new THREE.Vector3());
  const mouseVel = useRef(new THREE.Vector3());
  const raycaster = useRef(new THREE.Raycaster());
  const intersectPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0));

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
      const p = Math.max(0, Math.min(1, y / Math.max(1, h)));
      // 1 at top, 0 after ~1 viewport of scroll
      fadeRef.current = 1 - p;
      target.current.ry = p * 0.35;
      target.current.rx = -p * 0.12;
      target.current.tz = -p * 0.25;
      // Update scene tilt and depth on scroll
    };
    onScroll();
    const targetEl = (scroller instanceof Window) ? window : (scroller as HTMLElement);
    targetEl.addEventListener("scroll", onScroll, { passive: true });
    return () => targetEl.removeEventListener("scroll", onScroll);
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
      child.userData.vel = new THREE.Vector3();
    });
  }, []);

  // Mouse tracking: convert screen coords -> NDC -> world on z=0 plane
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const x = (e.clientX / Math.max(1, size.width)) * 2 - 1;
      const y = -(e.clientY / Math.max(1, size.height)) * 2 + 1;
      mouseNDC.current.set(x, y);
      raycaster.current.setFromCamera(mouseNDC.current, camera);
      raycaster.current.ray.intersectPlane(intersectPlane.current, mouseWorld.current);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [camera, size.width, size.height]);

  useFrame((_, delta) => {
    timeRef.current += delta;
    const g = groupRef.current;
    if (!g) return;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, target.current.ry, 4, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, target.current.rx, 4, delta);
    g.position.z = THREE.MathUtils.damp(g.position.z, target.current.tz, 4, delta);

    // Update mouse velocity in world space (units per second)
    mouseVel.current.copy(mouseWorld.current).sub(mouseWorldPrev.current);
    if (delta > 0) mouseVel.current.multiplyScalar(1 / Math.max(1e-4, delta));
    mouseWorldPrev.current.copy(mouseWorld.current);

    // No text overlay fade for the first bubble; keep only scaling/position animations

    // No second bubble; only decorative shapes remain

    // Subtle rotation for decorative shapes
    if (shapesRef.current) {
      // Apply scroll fade to shape groups (scale down and hide)
      const fade = THREE.MathUtils.clamp(fadeRef.current, 0, 1);
      if (onFadeChange && Math.abs(fade - prevFadeRef.current) > 0.001) {
        prevFadeRef.current = fade;
        onFadeChange(fade);
      }
      const targetScale = Math.max(0.001, fade);
      const sG = THREE.MathUtils.damp(shapesRef.current.scale.x, targetScale, 8, delta);
      shapesRef.current.scale.setScalar(sG);
      shapesRef.current.visible = sG > 0.01;
      
      shapesRef.current.rotation.y += delta * 0.05;
      shapesRef.current.rotation.x += delta * 0.02;

      // Per-shape floating motion
      const t = timeRef.current;
      const ray = raycaster.current.ray;
      const hasDepth = Math.abs(ray.direction.z) > 1e-5;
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

        // Mouse repulsion effect (velocity-aware, depth-aware)
        const vel: THREE.Vector3 = child.userData.vel ?? (child.userData.vel = new THREE.Vector3());
        // Compute mouse position at this child's z-depth along the camera ray
        let mouseAtDepth = mouseWorld.current;
        if (hasDepth) {
          const tDepth = (child.position.z - ray.origin.z) / ray.direction.z;
          mouseAtDepth = new THREE.Vector3().copy(ray.origin).addScaledVector(ray.direction, tDepth);
        }
        const toMouse = new THREE.Vector3().subVectors(child.position, mouseAtDepth);
        const d = toMouse.length();
        const radius = 1.6 + (i % 3) * 0.35; // larger influence radius per-shape
        if (d < radius && d > 0.0001) {
          const baseStrength = 4.2; // stronger base push
          const speedBoost = THREE.MathUtils.clamp(mouseVel.current.length() * 0.03, 0, 4.0);
          const strength = baseStrength + speedBoost; // stronger when mouse moves fast
          const falloff = 1 - d / radius;
          const dir = toMouse.normalize();
          // Primary radial push away from mouse
          vel.addScaledVector(dir, strength * falloff * delta);
          // Extra push opposite to mouse motion for snappier reaction
          const antiMouseMotion = new THREE.Vector3().copy(mouseVel.current).multiplyScalar(-0.003 * falloff * delta);
          vel.add(antiMouseMotion);
          // Lower damping when inside radius for quicker escape
          vel.multiplyScalar(0.82);
        } else {
          // Normal damping when far from cursor
          vel.multiplyScalar(0.90);
        }
        // Clamp velocity to avoid excessively large speeds
        const maxSpeed = 2.5;
        if (vel.lengthSq() > maxSpeed * maxSpeed) {
          vel.setLength(maxSpeed);
        }
        child.position.add(vel);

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
    </group>
  );
}

type ThreeSceneProps = {
  onFadeChange?: (fade: number) => void;
};

export default function ThreeScene({ onFadeChange }: ThreeSceneProps) {
  return (
    <div className="w-full h-[100svh]">
      <Canvas shadows camera={{ position: [0, 0, 6], fov: 35 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 5, 5]} intensity={0.8} castShadow />
        <Suspense fallback={null}>
          <Environment preset="studio" />
          <BubblePortrait onFadeChange={onFadeChange} />
        </Suspense>
        {/* Controls removed to make card static (no dragging) */}
      </Canvas>
    </div>
  );
}
