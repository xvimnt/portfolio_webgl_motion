"use client";

import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";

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

    // Glass-like material
    obj.traverse((child: any) => {
      if (child.isMesh) {
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#a3b8ff"), // subtle blue tint
          transmission: 1.0, // real-time refraction
          thickness: 0.6,
          ior: 1.3,
          roughness: 0.08,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.1,
          attenuationColor: new THREE.Color("#a3b8ff"),
          attenuationDistance: 2.0,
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
    const margin = 2.2; // even smaller margin to bring object closer/larger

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
      groupRef.current.position.y = -1.9;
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

  // Visibility: show after 5s, hide when user scrolls down
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 5000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      if (typeof window !== "undefined" && window.scrollY > 10) {
        setVisible(false);
      }
    };
    if (typeof window !== "undefined") {
      window.addEventListener("scroll", onScroll, { passive: true } as AddEventListenerOptions);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("scroll", onScroll as EventListener);
      }
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="pointer-events-none flex flex-col items-center gap-0 pb-4">
      <div className="pointer-events-none" style={{ width: 220, height: 260, overflow: "visible" }}>
        <Canvas
          dpr={dpr}
          gl={{ alpha: true, antialias: true }}
          camera={{ position: [0, 0, 6.5], fov: 28 }}
          onCreated={({ gl }) => {
            gl.setClearColor(new THREE.Color(0x000000), 0); // transparent
            // Enhance PBR/transmission appearance
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.1;
            // Use physically correct lighting
            // @ts-ignore - property name varies across Three versions
            gl.physicallyCorrectLights = true;
            // Ensure sRGB output for correct colors
            // @ts-ignore - Three types may differ across versions
            gl.outputColorSpace = THREE.SRGBColorSpace;
          }}
       >
          <Suspense fallback={null}>
            {/* simple neutral light */}
            <ambientLight intensity={0.4} />
            <hemisphereLight color={new THREE.Color('#bfd5ff')} groundColor={new THREE.Color('#ffffff')} intensity={0.35} />
            <directionalLight position={[2, 3, 5]} intensity={0.4} />
            <SpinningObj />
          </Suspense>
        </Canvas>
      </div>
      <p className="text-xs leading-none text-black select-none">scroll down</p>
    </div>
  );
}
