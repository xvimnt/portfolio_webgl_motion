"use client";

import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Mail, Menu as MenuIcon } from "lucide-react";

export default function Header() {
  return (
    <header className="sticky top-8 z-50 w-full bg-transparent">
      <div className="mx-auto max-w-6xl p-2 sm:p-6 flex items-center justify-between gap-6 rounded-2xl backdrop-blur-xl bg-white/5 dark:bg-white/5 ring-1 ring-white/15 dark:ring-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.03)] supports-[backdrop-filter]:bg-white/5 supports-[backdrop-filter]:backdrop-blur-xl">
        {/* Left: signature + description */}
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/" className="font-semibold tracking-tight flex items-center shrink-0">
            <Image src="/signature.svg" alt="Signature" width={200} height={60} className="h-20 w-auto" />
            <span className="sr-only">Home</span>
          </Link>
          <p className="hidden md:block text-black dark:text-black text-base md:text-lg lg:text-xl leading-tight font-medium">
            <span className="block">Frontend Developer & UI/UX Designer</span>
            <span className="block">building delightful, high‑performance interfaces.</span>
          </p>
        </div>

        {/* Right: actions */}
        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Link href="mailto:hello@example.com" aria-label="Let's talk">
              <Button
                size="lg"
                variant="ghost"
                className="group rounded-full px-6 transition-colors bg-white/50 hover:bg-white/60 text-black ring-1 ring-white/30 dark:bg-white/10 dark:hover:bg-white/20 dark:text-black"
              >
                <span className="inline-flex overflow-hidden w-0 group-hover:w-5 transition-all duration-200 ease-out">
                  <Mail className="size-5" />
                </span>
                <span className="ml-0 group-hover:ml-3 transition-all duration-200 ease-out">Let&apos;s Talk</span>
              </Button>
            </Link>
            <Button
              size="lg"
              variant="outline"
              className="group rounded-full px-6 transition-colors bg-white/40 hover:bg-white/50 dark:bg-white/5 dark:hover:bg-white/10 border-white/20 text-black dark:text-black"
              aria-label="Open menu"
            >
              <span className="inline-flex overflow-hidden w-0 group-hover:w-5 transition-all duration-200 ease-out">
                <MenuIcon className="size-5" />
              </span>
              <span className="ml-0 group-hover:ml-3 transition-all duration-200 ease-out">Menu</span>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
