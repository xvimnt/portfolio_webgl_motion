"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, MeshTransmissionMaterial } from "@react-three/drei";
import ThreeGradientBackground from "@/components/ThreeGradientBackground";
import { Suspense, useRef, useEffect } from "react";
import * as THREE from "three";

function BubbleMaterial() {
  // Unlit, constant color/brightness material
  return (
    <meshBasicMaterial
      color="#f4f7fb"
      opacity={0.85}
      transparent
      depthWrite
      depthTest
      toneMapped={false}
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
      // Apply scroll fade to the hero shape (scale down and hide)
      const fade = THREE.MathUtils.clamp(fadeRef.current, 0, 1);
      if (onFadeChange && Math.abs(fade - prevFadeRef.current) > 0.001) {
        prevFadeRef.current = fade;
        onFadeChange(fade);
      }
      const targetScale = Math.max(0.001, fade);
      const sG = THREE.MathUtils.damp(shapesRef.current.scale.x, targetScale, 8, delta);
      shapesRef.current.scale.setScalar(sG);
      shapesRef.current.visible = sG > 0.01;

      // Gentle group rotation
      shapesRef.current.rotation.y += delta * 0.25;
      shapesRef.current.rotation.x += delta * 0.08;

      // Single child gentle bobbing around center
      const child = shapesRef.current.children[0];
      if (child) {
        const t = timeRef.current;
        const tx = Math.sin(t * 0.35) * 0.35;
        const ty = Math.cos(t * 0.28) * 0.28;
        const tz = Math.sin(t * 0.22) * 0.15;
        child.position.x = THREE.MathUtils.damp(child.position.x, tx, 3, delta);
        child.position.y = THREE.MathUtils.damp(child.position.y, ty, 3, delta);
        child.position.z = THREE.MathUtils.damp(child.position.z, tz, 3, delta);
      }
    }
  });

  return (
    <group ref={groupRef}>
      {/* Single central hero shape */}
      <group ref={shapesRef}>
        <mesh position={[0, 0, 0]} rotation={[0.2, 0.3, 0]}>
          <torusKnotGeometry args={[1.0, 0.18, 220, 28]} />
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
    <div className="w-full h-[100svh] bg-white">
      <Canvas shadows={false} camera={{ position: [0, 0, 6], fov: 35 }} onCreated={({ gl }) => {
        gl.toneMappingExposure = 1.1;
        gl.setClearColor(new THREE.Color('#ffffff'), 1);
      }}>
        {/* No in-scene lights; illumination comes from Environment and background */}
        <Suspense fallback={null}>
          {/* Neutral, soft environment to avoid harsh black/white swings on glass */}
          <Environment preset="studio" blur={1.2} background={false} />
          {/* Three.js gradient sprites background */}
          <ThreeGradientBackground />
          <BubblePortrait onFadeChange={onFadeChange} />
        </Suspense>
      </Canvas>
    </div>
  );
}
