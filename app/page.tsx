import Hero from "@/components/Hero";

export default function Home() {
  return (
    <main>
      <Hero />
      <section id="projects" className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
        <h2 className="text-2xl font-semibold tracking-tight">Projects</h2>
        <p className="mt-2 text-foreground/80">Coming soon: a grid of case studies with motion previews.</p>
        {/* TODO: Implement ProjectsGrid */}
      </section>
      <section id="about" className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
        <h2 className="text-2xl font-semibold tracking-tight">About</h2>
        <p className="mt-2 text-foreground/80 max-w-2xl">Short bio, skills, and experience timeline.</p>
      </section>
      <section id="contact" className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
        <h2 className="text-2xl font-semibold tracking-tight">Contact</h2>
        <p className="mt-2 text-foreground/80">Email, socials, and a contact form (to be added).</p>
      </section>
      <footer className="border-t border-foreground/10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 text-sm text-foreground/60">
          © {new Date().getFullYear()} Your Name. All rights reserved.
        </div>
      </footer>
    </main>
  );
}
