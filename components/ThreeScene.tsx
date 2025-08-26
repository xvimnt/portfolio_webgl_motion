"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import ThreeGradientBackground from "@/components/ThreeGradientBackground";
import { Suspense, useRef, useEffect, useMemo } from "react";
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

  // Instanced scatter setup (particles over a surface)
  const count = 1200;
  const instRef = useRef<THREE.InstancedMesh | null>(null);
  const agesRef = useRef<Float32Array>(new Float32Array(count));
  const scalesRef = useRef<Float32Array>(new Float32Array(count));
  const dummy = useRef(new THREE.Object3D());
  const samplerRef = useRef<MeshSurfaceSampler | null>(null);
  const _position = useRef(new THREE.Vector3());
  const _normal = useRef(new THREE.Vector3());
  const _scale = useRef(new THREE.Vector3());

  // Surface to sample: torus knot (centered hero), non-indexed
  const surfaceGeom = useMemo(() => new THREE.TorusKnotGeometry(1.8, 0.55, 160, 24).toNonIndexed(), []);
  const particleGeom = useMemo(() => new THREE.SphereGeometry(0.06, 12, 12), []);
  const particleMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1, vertexColors: true }), []);

  useEffect(() => {
    // Build sampler from the surface geometry
    const surfaceMesh = new THREE.Mesh(surfaceGeom);
    samplerRef.current = new MeshSurfaceSampler(surfaceMesh).build();

    // Initialize ages, scales, colors, and matrices
    const ages = agesRef.current;
    const scales = scalesRef.current;
    const inst = instRef.current;
    if (!inst || !samplerRef.current) return;

    const color = new THREE.Color();
    const palette = [0xF20587, 0xF2D479, 0xF2C879, 0xF2B077, 0xF24405];

    for (let i = 0; i < count; i++) {
      ages[i] = Math.random();
      // scale curve like example: faster grow/fade, more time at full size
      const t = ages[i] > 0.5 ? 1 - ages[i] : ages[i];
      const ease = ((n: number) => { n -= 1; return n * n * n + 1; })((t) * 2);
      scales[i] = Math.abs(ease);

      // random blossom-like colors
      color.setHex(palette[Math.floor(Math.random() * palette.length)]);
      inst.setColorAt(i, color);

      // initial placement
      samplerRef.current.sample(_position.current, _normal.current);
      _normal.current.add(_position.current);
      dummy.current.position.copy(_position.current);
      dummy.current.scale.set(scales[i], scales[i], scales[i]);
      dummy.current.lookAt(_normal.current);
      dummy.current.updateMatrix();
      inst.setMatrixAt(i, dummy.current.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [surfaceGeom]);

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

      // Gentle group rotation and bobbing
      shapesRef.current.rotation.y += delta * 0.25;
      shapesRef.current.rotation.x += delta * 0.08;
      const ty = Math.cos(timeRef.current * 0.28) * 0.15;
      shapesRef.current.position.y = THREE.MathUtils.damp(shapesRef.current.position.y, ty, 3, delta);

      // Animate instances: lifecycle and scaling
      const inst = instRef.current;
      const sampler = samplerRef.current;
      if (inst && sampler) {
        const ages = agesRef.current;
        const scales = scalesRef.current;
        for (let i = 0; i < count; i++) {
          ages[i] += 0.005;
          if (ages[i] >= 1) {
            ages[i] = 0.001;
            // resample new position
            sampler.sample(_position.current, _normal.current);
            _normal.current.add(_position.current);
            dummy.current.position.copy(_position.current);
            dummy.current.scale.set(0.001, 0.001, 0.001);
            dummy.current.lookAt(_normal.current);
            dummy.current.updateMatrix();
            inst.setMatrixAt(i, dummy.current.matrix);
            continue;
          }

          // update scale using easeOutCubic mirrored
          const tNorm = ages[i] > 0.5 ? 1 - ages[i] : ages[i];
          const ease = ((n: number) => { n -= 1; return n * n * n + 1; })((tNorm) * 2);
          const prev = scales[i];
          scales[i] = Math.abs(ease);
          const s = scales[i] / Math.max(1e-5, prev || 1e-5);
          _scale.current.set(s, s, s);

          inst.getMatrixAt(i, dummy.current.matrix);
          dummy.current.matrix.scale(_scale.current);
          inst.setMatrixAt(i, dummy.current.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group ref={groupRef}>
      {/* Instanced scatter over a torus-knot surface */}
      <group ref={shapesRef}>
        <instancedMesh ref={instRef} args={[particleGeom, particleMat, count]}>
        </instancedMesh>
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
