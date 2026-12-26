import type { Metadata } from "next";
import { Geist, Geist_Mono, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import MouseSpotlight from "@/components/MouseSpotlight";
import MicrosoftClarity from "@/components/MicrosoftClarity";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const sourceSerif = Source_Serif_4({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "Xavi Monterroso — AI & Full-Stack Engineer | Product & UI/UX",
    template: "%s | Xavi Monterroso",
  },
  description:
    "AI & Full-Stack Engineer based in Paris, France (CET). Shipping production AI workflows, FastAPI backends, ML monitoring systems, and modern Next.js products.",
  openGraph: {
    title: "Xavi Monterroso — AI & Full-Stack Engineer | Product & UI/UX",
    description:
      "Based in Paris, France (CET). Production AI pipelines, FastAPI backends, ML systems, and crisp Next.js interfaces.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} ${sourceSerif.variable} antialiased min-h-screen bg-background text-foreground`}>
        <MicrosoftClarity />
        <MouseSpotlight />
        {children}
      </body>
    </html>
  );
}
