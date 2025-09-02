"use client";

import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { Environment } from "@react-three/drei";
import { animate } from "@motionone/dom";

// Type guard: only Perspective/Orthographic cameras implement updateProjectionMatrix
function hasUpdateProjectionMatrix(
  c: any
): c is THREE.PerspectiveCamera | THREE.OrthographicCamera {
  return typeof c?.updateProjectionMatrix === "function";
}

function SpinningObj() {
  const obj = useLoader(OBJLoader, "/objs/diamond.obj");
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();

  // Center, scale, and lightly style
  useEffect(() => {
    if (!obj) return;
    const bbox = new THREE.Box3().setFromObject(obj);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    bbox.getCenter(center);
    bbox.getSize(size);

    // Center model at origin
    obj.position.sub(center);

    // Scale to a small target size for the tiny canvas
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const target = 0.5; // smaller to ensure full headroom during rotation
    const scale = target / maxDim;
    obj.scale.setScalar(scale);

    // Diamond-like material
    obj.traverse((child: any) => {
      if (child.isMesh) {
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#ffffff"), // no tint
          transmission: 1.0,
          thickness: 0.18,
          ior: 2.4, // diamond-like IOR
          roughness: 0.005,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.01,
          specularIntensity: 0.6,
          specularColor: new THREE.Color('#ffffff'),
          attenuationColor: new THREE.Color("#ffffff"),
          attenuationDistance: 1000,
          envMapIntensity: 2.0,
          transparent: true,
          opacity: 1.0,
        });
        child.castShadow = false;
        child.receiveShadow = false;
      }
    });

    // Auto-fit camera distance based on bounding sphere to avoid clipping
    const sphere = new THREE.Sphere();
    new THREE.Box3().setFromObject(obj).getBoundingSphere(sphere);
    const margin = 2.6; // even smaller margin to bring object closer/larger

    // If it's a perspective camera, compute distance from FOV
    const persp = camera as THREE.PerspectiveCamera;
    if ((persp as any).isPerspectiveCamera) {
      const fovRad = THREE.MathUtils.degToRad(persp.fov);
      const dist = (sphere.radius * margin) / Math.sin(fovRad / 2);
      persp.position.set(0, 0, dist);
      persp.near = Math.max(0.01, dist - sphere.radius * 5);
      persp.far = dist + sphere.radius * 10;
      persp.updateProjectionMatrix();
    } else {
      // Orthographic fallback: just center and ensure far plane contains object
      camera.position.set(0, 0, sphere.radius * 3 * margin);
      if (hasUpdateProjectionMatrix(camera)) {
        camera.updateProjectionMatrix();
      }
    }
  }, [obj]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.8;
      // Lift the model within the canvas to prevent bottom cutoff
      groupRef.current.position.y = -2.6;
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={obj} />
    </group>
  );
}

export default function BottomObject() {
  // Fixed small canvas; transparent background
  // Position is handled by the parent container (Hero)
  const dpr = useMemo(() => {
    if (typeof window === "undefined") return 1;
    return Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  }, []);

  // Visibility: show after 5s
  const [visible, setVisible] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLParagraphElement>(null);

  // Scroll-driven fade (1 at top, 0 after ~1 viewport of scroll)
  const [fade, setFade] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 5000);
    return () => clearTimeout(t);
  }, []);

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
      setFade(1 - p);
    };
    // initialize
    onScroll();
    const targetEl = (scroller instanceof Window) ? window : (scroller as HTMLElement);
    targetEl.addEventListener("scroll", onScroll as EventListener, { passive: true } as AddEventListenerOptions);
    return () => targetEl.removeEventListener("scroll", onScroll as EventListener);
  }, []);

  // When it becomes visible, play a fade-in + slight rise animation toward current fade
  useEffect(() => {
    if (!visible) return;
    const el = wrapperRef.current;
    const label = labelRef.current;
    const a1 = el
      ? animate(
          el,
          { opacity: [0, Math.max(0, Math.min(1, fade))], transform: ["translateY(8px)", "translateY(0px)"] },
          { duration: 3, easing: "ease-out" }
        )
      : null;
    const a2 = label
      ? animate(
          label,
          { opacity: [0, Math.max(0, Math.min(1, fade))], transform: ["translateY(8px)", "translateY(0px)"] },
          { duration: 3, easing: "ease-out", delay: 0.15 }
        )
      : null;
    return () => {
      a1?.cancel();
      a2?.cancel();
    };
  }, [visible, fade]);

  if (!visible) return null;

  const clampedFade = Math.max(0, Math.min(1, fade));
  const scale = Math.max(0.001, clampedFade);

  return (
    <div ref={wrapperRef} className="pointer-events-none flex flex-col items-center gap-0 pb-4" style={{ opacity: 0 }}>
      <div
        className="pointer-events-none"
        style={{ width: 220, height: 260, overflow: "visible", opacity: clampedFade, transform: `scale(${scale})` }}
      >
        <Canvas
          dpr={dpr}
          gl={{ alpha: true, antialias: true }}
          camera={{ position: [0, 0, 6.5], fov: 28 }}
          onCreated={({ gl }) => {
            gl.setClearColor(new THREE.Color(0x000000), 0); // transparent
            // Enhance PBR/transmission appearance
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.2;
            // Use physically correct lighting
            // @ts-ignore - property name varies across Three versions
            gl.physicallyCorrectLights = true;
            // Ensure sRGB output for correct colors
            // @ts-ignore - Three types may differ across versions
            gl.outputColorSpace = THREE.SRGBColorSpace;
          }}
       >
          <Suspense fallback={null}>
            {/* Realistic reflections */}
            <Environment preset="studio" />
            {/* simple neutral light */}
            <ambientLight intensity={0.35} color={new THREE.Color('#ffffff')} />
            <hemisphereLight color={new THREE.Color('#ffffff')} groundColor={new THREE.Color('#ffffff')} intensity={0.35} />
            <directionalLight position={[2, 3, 5]} intensity={0.5} color={new THREE.Color('#ffffff')} />
            <SpinningObj />
          </Suspense>
        </Canvas>
      </div>
      <p ref={labelRef} className="text-sm leading-none text-gray-500 select-none" style={{ opacity: clampedFade }}>scroll down</p>
    </div>
  );
}
