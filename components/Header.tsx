"use client";

import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Mail, Menu as MenuIcon } from "lucide-react";

export default function Header() {
  return (
    <header className="sticky top-8 z-50 w-full bg-transparent">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        {/* Left: signature + description */}
        <div className="flex items-center gap-3 min-w-0 mt-6">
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
                variant="default"
                className="group rounded-full px-6 transition-colors"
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
              className="group rounded-full px-6 transition-colors"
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
