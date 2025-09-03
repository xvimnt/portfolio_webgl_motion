"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { animate, spring } from "@motionone/dom";
import ThreeScene from "@/components/ThreeScene";
import BottomObject from "@/components/BottomObject";
import Header from "@/components/Header";
import BentoGrids from "@/components/BentoGrids";
import CTAText from "@/components/CTAText";

export default function Hero() {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState(1);
  const [ctaVisible, setCtaVisible] = useState(false);
  const [readyToClose, setReadyToClose] = useState(false);
  const [closeProgress, setCloseProgress] = useState(0); // 0..1

  useEffect(() => {
    if (titleRef.current) {
      animate(
        titleRef.current,
        { opacity: [0, 1], transform: ["translateY(12px)", "translateY(0px)"] },
        { duration: 0.6, easing: "ease-out", delay: 0.05 }
      );
    }
    if (subtitleRef.current) {
      animate(
        subtitleRef.current,
        { opacity: [0, 1], transform: ["translateY(8px)", "translateY(0px)"] },
        { duration: 0.6, easing: "ease-out", delay: 0.15 }
      );
    }
    if (ctaRef.current) {
      animate(
        ctaRef.current,
        { opacity: [0, 1], transform: ["translateY(8px)", "translateY(0px)"] },
        { duration: 0.6, easing: spring({ velocity: 0.2, mass: 0.5 }), delay: 0.25 }
      );
    }
  }, []);

  // When we are no longer ready (scrolled back up before last card), reset close progress
  useEffect(() => {
    if (!readyToClose && closeProgress !== 0) setCloseProgress(0);
  }, [readyToClose, closeProgress]);

  const onWheel = useCallback(
    (e: React.WheelEvent<HTMLElement>) => {
      if (!readyToClose) return; // only drive close after last card visible
      const k = 0.0016; // sensitivity
      const next = Math.max(0, Math.min(1, closeProgress + e.deltaY * k));
      if (next !== closeProgress) setCloseProgress(next);
    },
    [readyToClose, closeProgress]
  );

  return (
    <section className="relative overflow-hidden min-h-[100svh] flex items-start" onWheel={onWheel}>
      {/* Full-width 3D scene */}
      <div className="w-full h-full">
        <ThreeScene onFadeChange={setFade} />
      </div>
      {/* Header inside the hero, over the canvas */}
      <div className="pointer-events-none absolute left-0 right-0 top-4 z-50">
        <div className="pointer-events-auto">
          <Header />
        </div>
      </div>
      {/* Bottom overlay: spinning object and label (outside scene) */}
      <div className="pointer-events-none absolute left-0 right-0 bottom-2 sm:bottom-3 md:bottom-4 z-50 flex justify-center">
        <BottomObject />
      </div>
      {/* Bento grids cross-slide in from sides as shapes fade out */}
      <BentoGrids
        progress={Math.max(0, 1 - fade)}
        onFinalFadeChange={setCtaVisible}
        onReadyToCloseChange={setReadyToClose}
        closeProgress={closeProgress}
      />
      <CTAText show={ctaVisible} />
    </section>
  );
}
