"use client";

import React, { useEffect, useRef, useState } from "react";
import ThreeScene from "@/components/ThreeScene";
import Header from "@/components/Header";
import BentoGrids from "@/components/BentoGrids";
import PortfolioSections from "@/components/PortfolioSections";
import StorytellingReveal from "@/components/StorytellingReveal";

export default function Hero() {
  const [askMeOpen, setAskMeOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId: number | null = null;
    const isDesktop = () => window.innerWidth >= 1280;

    const update = () => {
      rafId = null;
      if (!isDesktop() || !stageRef.current) {
        setScrollProgress(0);
        return;
      }
      const rect = stageRef.current.getBoundingClientRect();
      const scrollable = Math.max(stageRef.current.offsetHeight - window.innerHeight, 1);
      const raw = -rect.top / scrollable;
      setScrollProgress(Math.max(0, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (rafId === null) rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden">
      {/* Full-width 3D gradient background */}
      <div className="fixed inset-0 w-full h-full pointer-events-none z-0">
        <ThreeScene />
      </div>

      {/* Desktop sticky storytelling stage: Bento cards disappear one-by-one to reveal full-body 3D avatar */}
      <div ref={stageRef} className="relative z-40 w-full xl:h-[260vh]">
        <div className="xl:sticky xl:top-0 xl:h-[100dvh] flex flex-col xl:overflow-hidden">
          <div className="relative z-50 w-full pt-2 sm:pt-4 shrink-0">
            <Header />
          </div>
          <section className="relative z-40 flex-1 min-h-0 flex items-center justify-center w-full py-4 sm:py-6 xl:py-5">
            <BentoGrids scrollProgress={scrollProgress} />
            <div className="hidden xl:block">
              <StorytellingReveal progress={scrollProgress} />
            </div>
          </section>
        </div>
      </div>

      {/* Featured case studies, dual funnel & optional live Q&A */}
      <PortfolioSections askMeOpen={askMeOpen} onToggleAskMe={setAskMeOpen} />
    </div>
  );
}
