"use client";

import React, { useState } from "react";
import ThreeScene from "@/components/ThreeScene";
import Header from "@/components/Header";
import BentoGrids from "@/components/BentoGrids";
import PortfolioSections from "@/components/PortfolioSections";
import FloatingPresenter from "@/components/FloatingPresenter";

export default function Hero() {
  const [askMeOpen, setAskMeOpen] = useState(false);

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden">
      {/* Full-width 3D gradient background */}
      <div className="fixed inset-0 w-full h-full pointer-events-none z-0">
        <ThreeScene />
      </div>
      {/* Header cleanly in flow above the bento grid */}
      <div className="relative z-50 w-full pt-2 sm:pt-4 shrink-0">
        <Header />
      </div>
      {/* Bento hero grid */}
      <section className="relative z-40 flex items-center justify-center w-full py-4 sm:py-6 xl:py-8">
        <BentoGrids />
      </section>
      {/* Featured case studies, dual funnel & optional live Q&A */}
      <PortfolioSections askMeOpen={askMeOpen} onToggleAskMe={setAskMeOpen} />
      {/* Floating full-body 3D presenter narrating pre-recorded welcome + case studies */}
      <FloatingPresenter hidden={askMeOpen} />
    </div>
  );
}
