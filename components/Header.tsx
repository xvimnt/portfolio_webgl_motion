"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 w-full backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-foreground/10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between">
        <Link href="/" className="font-semibold tracking-tight">
          <span className="text-base">Your Name</span>
          <span className="sr-only">Home</span>
        </Link>
        <nav className="flex items-center gap-2">
          <Link href="#projects" className="px-3 py-2 text-sm text-foreground/80 hover:text-foreground">
            Projects
          </Link>
          <Link href="#about" className="px-3 py-2 text-sm text-foreground/80 hover:text-foreground">
            About
          </Link>
          <Link href="#contact" className="px-3 py-2 text-sm text-foreground/80 hover:text-foreground">
            Contact
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
