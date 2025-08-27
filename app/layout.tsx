import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import GradientMesh from "@/components/GradientMesh";
import MouseSpotlight from "@/components/MouseSpotlight";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Portfolio — Frontend Dev & UI/UX",
    template: "%s | Portfolio",
  },
  description: "Personal portfolio showcasing frontend, UI/UX, motion, and 3D work.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-background text-foreground`}>
        <GradientMesh />
        <MouseSpotlight />
        {children}
      </body>
    </html>
  );
}
