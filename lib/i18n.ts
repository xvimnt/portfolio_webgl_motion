"use client";

import { useEffect, useState, useCallback } from "react";

export type LangCode = "en" | "es" | "fr";

const LANG_STORAGE_KEY = "portfolio-site-lang";
const LANG_EVENT_NAME = "portfolio-site-lang-change";

export function detectBrowserLang(): LangCode {
  if (typeof navigator === "undefined") return "en";
  const primary = (navigator.language || navigator.languages?.[0] || "en").toLowerCase();
  if (primary.startsWith("fr")) return "fr";
  if (primary.startsWith("es")) return "es";
  return "en";
}

export const TRANSLATIONS = {
  en: {
    header: {
      home: "Home",
      letsTalk: "Book a Call",
      menu: "Menu",
      close: "Close",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      muteSound: "Mute sound",
      enableSound: "Enable sound",
      soundOn: "Sound is on",
      soundOff: "Sound is off",
      nav: {
        home: "HOME",
        about: "ABOUT",
        projects: "CASE STUDIES",
        contact: "CONTACT",
      },
    },
    bento: {
      iBuild: "I build",
      typeWords: [
        "AI Systems",
        "FastAPI Backends",
        "Enterprise Apps",
        "Chatbots",
        "Web Designs",
        "AI Flows",
      ],
      location: "Based in Paris, France (CET)",
      roleTitle: "AI & Full-Stack Engineer",
      heroSummary:
        "I design and ship production AI pipelines, FastAPI backends, and crisp Next.js interfaces for startups and product teams.",
      connectTitle: "We have many ways to connect",
      services: "Services",
      returnLabel: "Return",
      projectsLabel: "Projects",
      thisMonth: "this month",
      trustedBy: "Production experience",
      companiesCount: "US, EU & LatAm",
      trustedSubtitle: "Ufinet, Affiliated Monitoring, Pavus AI & UCLA Health",
      monitoredServices: "Services monitored by ML",
      automatedApps: "Automated applications sent",
      countries: "Countries worked with",
      yearsExperience: "Years shipping production software",
      languages: {
        native: "Native",
        spanish: "Spanish",
        english: "English",
        french: "French",
      },
      aiFutureCard:
        "From production AI agents & voice workers to clean, conversion-focused Next.js products.",
      viewProjectsCta: "View Case Studies",
      tryAssistantTitle: "Interactive 3D AI Assistant",
      tryAssistantSubtitle:
        "Optional live demo: interview my cloned voice in EN, FR or ES — launched on demand so the page stays instant.",
      tryAssistantButton: "Launch AI Voice / Text Demo",
      tryAssistantHint: "On-demand GPU · zero blocking load",
      bookCall: "Book Call",
      email: "Email",
    },
    sections: {
      caseStudiesEyebrow: "SELECTED WORK",
      caseStudiesTitle: "Production Case Studies",
      caseStudiesSubtitle:
        "Three systems shipped end-to-end across AI video generation, ML observability, and full-stack automation.",
      problemLabel: "Problem",
      solutionLabel: "Architecture",
      resultLabel: "Result",
      viewRepo: "View Code",
      viewLive: "Live Demo",
      cases: [
        {
          id: "perfect-swap",
          title: "Character Swap",
          badge: "AI Video SaaS",
          image: "/images/projects/perfect-swap.jpg",
          problem:
            "Creators and teams lacked a repeatable pipeline to keep a character's identity consistent across AI video swaps.",
          solution:
            "Built an E0→E6 pipeline with FastAPI, Next.js on Cloudflare Pages, ComfyUI serverless GPUs, Gemini & Grok Vision, depth maps, and Paddle billing.",
          result:
            "End-to-end SaaS in production with clean stateless storage/queue architecture and monitored uptime.",
          stack: ["Python", "FastAPI", "Next.js", "ComfyUI", "Cloudflare"],
          repoUrl: "https://github.com/xvimnt",
          liveUrl: "",
        },
        {
          id: "log-anomaly",
          title: "Log Anomaly Detector",
          badge: "ML Observability",
          image: "/images/projects/log-anomaly-detector.jpg",
          problem:
            "Ops teams had to spot traffic spikes, latency regressions, and deploy failures across 19+ services without labeled failure logs.",
          solution:
            "Engineered an unsupervised Isolation Forest pipeline querying Sumo Logic every 15 min with incremental Parquet retraining and Microsoft Teams alerts.",
          result:
            "Automated monitoring of 19+ microservices across Python, RabbitMQ, Nginx & PHP without downloading raw logs.",
          stack: ["Python", "Scikit-learn", "Parquet", "Sumo Logic", "YAML"],
          repoUrl: "https://github.com/xvimnt/log-anomaly",
          liveUrl: "",
        },
        {
          id: "job-hunter",
          title: "Job Hunter Automation",
          badge: "Automation & Tooling",
          image: "/images/projects/job-hunter-automation.jpg",
          problem:
            "Manually tailoring cover letters and filling repetitive ATS portals wasted hours every week during technical job searches.",
          solution:
            "Built a Python automation engine with persistent browser sessions, unified ATS handlers, SQLite tracking, Docker, and tailored cover letter generation.",
          result:
            "300+ applications submitted in 2 weeks, directly generating 5 technical assessments and 3 interviews.",
          stack: ["Python", "SQLite", "Docker", "GitHub Actions", "Playwright"],
          repoUrl: "https://github.com/xvimnt/job-hunter-automation",
          liveUrl: "",
        },
        {
          id: "mi-real-estate",
          title: "MI Real Estate",
          badge: "Full-Stack SaaS",
          image: "/images/projects/mi-real-estate.png",
          problem:
            "Real estate teams needed a unified platform for property management, automated PDF reports, analytics, and digital signatures.",
          solution:
            "Built a full-stack T3 platform with Next.js, TypeScript, tRPC, Prisma, NextAuth, OpenAI integration, Chart.js, and React PDF generation.",
          result:
            "End-to-end type-safe internal operations platform with automated PDF documents and role-based workflows.",
          stack: ["Next.js", "TypeScript", "tRPC", "Prisma", "OpenAI"],
          repoUrl: "https://github.com/xvimnt/MI",
          liveUrl: "",
        },
        {
          id: "cold-reach-crm",
          title: "Cold Reach CRM",
          badge: "AI Outreach SaaS",
          image: "/images/projects/cold-reach-crm.jpg",
          problem:
            "Finding English-speaking French startups, enriching founder contacts, and personalizing outreach drafts took hours of manual research.",
          solution:
            "Built a FastAPI + Next.js mini-CRM backed by Supabase that enriches companies via the French government API, YC, and Hunter.io, generating CV-grounded emails.",
          result:
            "Automated startup discovery, founder enrichment, and personalized outreach tracking in a single workspace.",
          stack: ["Python", "FastAPI", "Supabase", "Next.js", "TypeScript"],
          repoUrl: "https://github.com/xvimnt/french-startup-outreach-crm",
          liveUrl: "https://french-startup-outreach-crm.pages.dev",
        },
        {
          id: "interactive-3d-portfolio",
          title: "3D AI Portfolio",
          badge: "3D WebGL & Voice AI",
          image: "/images/projects/interactive-3d-portfolio.jpg",
          problem:
            "Static portfolios fail to demonstrate real-time AI, voice cloning, and interactive 3D engineering in a single experience.",
          solution:
            "Built a Three.js talking avatar with real-time Web Audio lip-sync, MediaPipe gaze/VAD tracking, OpenRouter streaming LLM, and Fish Audio S2-Pro on Modal GPUs.",
          result:
            "Live multilingual AI interview portfolio deployed on Cloudflare Workers with expressive cloned voice in EN, FR, and ES.",
          stack: ["Next.js", "Three.js", "Modal GPU", "OpenRouter", "Cloudflare"],
          repoUrl: "https://github.com/xvimnt/portfolio_webgl_motion",
          liveUrl: "https://xvimnt-portfolio.jvmonteros98.workers.dev",
        },
      ],
      funnelEyebrow: "WORK TOGETHER",
      funnelTitle: "Two Clear Ways to Collaborate",
      clientsBadge: "FOR CLIENTS & FOUNDERS",
      clientsTitle: "Ship fast with senior AI + Full-Stack execution",
      clientsOffers: [
        {
          title: "Full-Stack MVP in production",
          desc: "Next.js, FastAPI, PostgreSQL/Supabase, auth, billing, and CI/CD ready for real users.",
        },
        {
          title: "AI agents & workflow automation",
          desc: "LLM pipelines, voice/vision integrations, scrapers, CRM enrichment, and cost-guarded GPU inference.",
        },
        {
          title: "UI/UX redesign & new features",
          desc: "Modern product interfaces, dashboards, performance tuning, and end-to-end feature delivery.",
        },
      ],
      clientsCta: "Book a 15-min Discovery Call",
      recruitersBadge: "FOR RECRUITERS & HIRING TEAMS",
      recruitersTitle: "Based in Paris, France (CET) · Open to AI / Full-Stack",
      recruitersAvailability:
        "Part-Time / Contract immediately · Full-Time from April 2027 (CDI / Stage / Master's Alternance). Bachelor in AI at ECE Paris. EN (C1) · FR (C1) · ES (Native).",
      recruitersStackLabel: "Core Production Stack",
      recruitersStack:
        "Python · FastAPI · Django · NestJS · TypeScript · Next.js · React · PostgreSQL · RabbitMQ · LangChain · OpenAI API · Docker · Cloudflare Workers · Modal",
      cvFrCta: "Request CV (FR)",
      cvEnCta: "Download CV (EN · PDF)",
      linkedinCta: "LinkedIn Profile",
      footerNote: "Xavi Monterroso · Paris, France (CET) · Built with Next.js & Cloudflare Workers",
    },
    avatar: {
      voice: "Voice",
      stop: "Stop",
      listening: "Listening...",
      playIntroTitle: "Play cloned voice intro",
      stopIntroTitle: "Stop cloned voice intro",
      askPlaceholder: "Ask me anything...",
      thinkingPlaceholder: "Thinking...",
      askButtonTitle: "Ask Javier",
      closeReplyAria: "Close message",
      serviceError: "Could not reach AI service.",
      connectionError: "Connection error.",
      rateLimitError:
        "You've reached the limit of 15 responses. Please try again in 24 hours.",
      voiceRateLimitError:
        "Voice model rate limit exceeded. Please try again later.",
      warmup: {
        warmingVoice: "Waking voice engine...",
        loadingAvatar: "Loading 3D model & voice...",
        syncingAvatar: "Syncing avatar...",
        ready: "Ready",
        coldStartHint: "First cold start · a few seconds",
      },
    },
    modal: {
      title: "Real-time 3D Interview",
      description:
        "Your camera will be activated to read your lips and gaze so you can have a real-time interview directly with the 3D model.",
      accept: "Enable camera & start",
      loading: "Activating...",
      dismiss: "Continue without camera",
    },
  },
  fr: {
    header: {
      home: "Accueil",
      letsTalk: "Planifier un appel",
      menu: "Menu",
      close: "Fermer",
      openMenu: "Ouvrir le menu",
      closeMenu: "Fermer le menu",
      muteSound: "Couper le son",
      enableSound: "Activer le son",
      soundOn: "Son activé",
      soundOff: "Son désactivé",
      nav: {
        home: "ACCUEIL",
        about: "À PROPOS",
        projects: "ÉTUDES DE CAS",
        contact: "CONTACT",
      },
    },
    bento: {
      iBuild: "Je crée",
      typeWords: [
        "Systèmes IA",
        "Backends FastAPI",
        "Apps Entreprise",
        "Chatbots",
        "Design Web",
        "Flux IA",
      ],
      location: "Basé à Paris, France (CET)",
      roleTitle: "Ingénieur IA & Full-Stack",
      heroSummary:
        "Je conçois et déploie des pipelines IA en production, des backends FastAPI et des interfaces Next.js soignées pour startups et équipes produit.",
      connectTitle: "Plusieurs façons de se connecter",
      services: "Services",
      returnLabel: "Retour",
      projectsLabel: "Projets",
      thisMonth: "ce mois-ci",
      trustedBy: "Expérience en production",
      companiesCount: "US, UE & LatAm",
      trustedSubtitle: "Ufinet, Affiliated Monitoring, Pavus AI & UCLA Health",
      monitoredServices: "Services suivis par ML",
      automatedApps: "Candidatures automatisées",
      countries: "Pays de collaboration",
      yearsExperience: "Ans d'expérience en production",
      languages: {
        native: "Natif",
        spanish: "Espagnol",
        english: "Anglais",
        french: "Français",
      },
      aiFutureCard:
        "Des agents IA et workers vocaux en production jusqu'aux produits SaaS Next.js performants.",
      viewProjectsCta: "Voir les études de cas",
      tryAssistantTitle: "Assistant IA 3D interactif",
      tryAssistantSubtitle:
        "Démo optionnelle en direct : échangez avec ma voix clonée en FR, EN ou ES — lancée à la demande pour un chargement instantané.",
      tryAssistantButton: "Tester l'assistant IA vocal / texte",
      tryAssistantHint: "GPU à la demande · aucun blocage",
      bookCall: "Appel 15 min",
      email: "E-mail",
    },
    sections: {
      caseStudiesEyebrow: "PROJETS SÉLECTIONNÉS",
      caseStudiesTitle: "Études de cas en production",
      caseStudiesSubtitle:
        "Trois systèmes livrés de bout en bout : vidéo IA, observabilité ML et automatisation full-stack.",
      problemLabel: "Problème",
      solutionLabel: "Architecture",
      resultLabel: "Résultat",
      viewRepo: "Voir le code",
      viewLive: "Démo live",
      cases: [
        {
          id: "perfect-swap",
          title: "Character Swap",
          badge: "SaaS Vidéo IA",
          image: "/images/projects/perfect-swap.jpg",
          problem:
            "Les créateurs manquaient d'un pipeline fiable pour conserver l'identité d'un personnage dans des swaps vidéo IA.",
          solution:
            "Architecture E0→E6 avec FastAPI, Next.js sur Cloudflare Pages, ComfyUI serverless, Gemini & Grok Vision, depth maps et facturation Paddle.",
          result:
            "SaaS complet en production avec architecture stateless (stockage/files) et monitoring actif.",
          stack: ["Python", "FastAPI", "Next.js", "ComfyUI", "Cloudflare"],
          repoUrl: "https://github.com/xvimnt",
          liveUrl: "",
        },
        {
          id: "log-anomaly",
          title: "Log Anomaly Detector",
          badge: "Observabilité ML",
          image: "/images/projects/log-anomaly-detector.jpg",
          problem:
            "Les équipes Ops devaient détecter les pics de trafic, régressions de latence et erreurs de déploiement sur 19+ services sans logs labellisés.",
          solution:
            "Pipeline Isolation Forest non supervisé interrogeant Sumo Logic toutes les 15 min, réentraînement incrémental Parquet et alertes Microsoft Teams.",
          result:
            "Surveillance automatisée de 19+ microservices (Python, RabbitMQ, Nginx, PHP) sans télécharger les logs bruts.",
          stack: ["Python", "Scikit-learn", "Parquet", "Sumo Logic", "YAML"],
          repoUrl: "https://github.com/xvimnt/log-anomaly",
          liveUrl: "",
        },
        {
          id: "job-hunter",
          title: "Job Hunter Automation",
          badge: "Automatisation & Outils",
          image: "/images/projects/job-hunter-automation.jpg",
          problem:
            "Personnaliser chaque lettre de motivation et remplir des formulaires ATS répétitifs prenait des heures chaque semaine.",
          solution:
            "Moteur Python avec sessions navigateur persistantes, handlers ATS unifiés, suivi SQLite, Docker et génération de lettres ciblées.",
          result:
            "300+ candidatures envoyées en 2 semaines, générant 5 tests techniques et 3 entretiens.",
          stack: ["Python", "SQLite", "Docker", "GitHub Actions", "Playwright"],
          repoUrl: "https://github.com/xvimnt/job-hunter-automation",
          liveUrl: "",
        },
        {
          id: "mi-real-estate",
          title: "MI Real Estate",
          badge: "SaaS Full-Stack",
          image: "/images/projects/mi-real-estate.png",
          problem:
            "Les équipes immobilières avaient besoin d'une plateforme unique pour la gestion interne, les rapports PDF automatisés et les signatures numériques.",
          solution:
            "Plateforme T3 complète avec Next.js, TypeScript, tRPC, Prisma, NextAuth, intégration OpenAI, Chart.js et génération PDF.",
          result:
            "Outil interne entièrement typé avec workflows documentaires automatisés et gestion par rôles.",
          stack: ["Next.js", "TypeScript", "tRPC", "Prisma", "OpenAI"],
          repoUrl: "https://github.com/xvimnt/MI",
          liveUrl: "",
        },
        {
          id: "cold-reach-crm",
          title: "Cold Reach CRM",
          badge: "SaaS Prospection IA",
          image: "/images/projects/cold-reach-crm.jpg",
          problem:
            "Trouver des startups anglophones en France, enrichir les contacts fondateurs et personnaliser les emails prenait des heures.",
          solution:
            "Mini-CRM FastAPI + Next.js avec Supabase enrichi via l'API publique française, YC et Hunter.io pour générer des emails ciblés à partir du CV.",
          result:
            "Pipeline automatisé de découverte, enrichissement et suivi de prospection dans un seul espace.",
          stack: ["Python", "FastAPI", "Supabase", "Next.js", "TypeScript"],
          repoUrl: "https://github.com/xvimnt/french-startup-outreach-crm",
          liveUrl: "https://french-startup-outreach-crm.pages.dev",
        },
        {
          id: "interactive-3d-portfolio",
          title: "3D AI Portfolio",
          badge: "3D WebGL & Voix IA",
          image: "/images/projects/interactive-3d-portfolio.jpg",
          problem:
            "Un portfolio statique ne permet pas de montrer en direct l'IA temps réel, le clonage vocal et la 3D interactive.",
          solution:
            "Avatar parlant Three.js avec lip-sync Web Audio, suivi regard/VAD MediaPipe, LLM streaming OpenRouter et Fish Audio S2-Pro sur GPU Modal.",
          result:
            "Portfolio interactif multilingue déployé sur Cloudflare Workers avec voix clonée expressive en EN, FR et ES.",
          stack: ["Next.js", "Three.js", "Modal GPU", "OpenRouter", "Cloudflare"],
          repoUrl: "https://github.com/xvimnt/portfolio_webgl_motion",
          liveUrl: "https://xvimnt-portfolio.jvmonteros98.workers.dev",
        },
      ],
      funnelEyebrow: "COLLABORONS",
      funnelTitle: "Deux parcours clairs selon votre besoin",
      clientsBadge: "POUR CLIENTS & FONDATEURS",
      clientsTitle: "Avancez vite avec une exécution senior IA + Full-Stack",
      clientsOffers: [
        {
          title: "MVP Full-Stack en production",
          desc: "Next.js, FastAPI, PostgreSQL/Supabase, auth, paiements et CI/CD prêts pour vos premiers utilisateurs.",
        },
        {
          title: "Agents IA & automatisations",
          desc: "Pipelines LLM, intégrations voix/vision, scraping, enrichissement CRM et inférence GPU maîtrisée.",
        },
        {
          title: "Refonte UI/UX & nouvelles features",
          desc: "Interfaces produit modernes, tableaux de bord, optimisation des performances et livraison rapide.",
        },
      ],
      clientsCta: "Réserver un appel découverte (15 min)",
      recruitersBadge: "POUR RECRUTEURS & ÉQUIPES TECH",
      recruitersTitle: "Basé à Paris, France (CET) · Disponible IA / Full-Stack",
      recruitersAvailability:
        "Temps partiel / Freelance immédiat · Temps plein dès avril 2027 (CDI / Stage / Alternance Master). Bachelor IA à l'ECE Paris. FR (C1) · EN (C1) · ES (Natif).",
      recruitersStackLabel: "Stack principal en production",
      recruitersStack:
        "Python · FastAPI · Django · NestJS · TypeScript · Next.js · React · PostgreSQL · RabbitMQ · LangChain · OpenAI API · Docker · Cloudflare Workers · Modal",
      cvFrCta: "Demander le CV (FR)",
      cvEnCta: "Télécharger le CV (EN · PDF)",
      linkedinCta: "Profil LinkedIn",
      footerNote: "Xavi Monterroso · Paris, France (CET) · Construit avec Next.js & Cloudflare Workers",
    },
    avatar: {
      voice: "Voix",
      stop: "Arrêter",
      listening: "Écoute...",
      playIntroTitle: "Lancer la présentation vocale",
      stopIntroTitle: "Arrêter la présentation vocale",
      askPlaceholder: "Posez une question...",
      thinkingPlaceholder: "Réflexion...",
      askButtonTitle: "Demander à Javier",
      closeReplyAria: "Fermer le message",
      serviceError: "Impossible de joindre le service IA.",
      connectionError: "Erreur de connexion.",
      rateLimitError:
        "Vous avez atteint la limite de 15 réponses. Réessayez dans 24 heures.",
      voiceRateLimitError:
        "La limite du modèle vocal a été dépassée. Veuillez réessayer plus tard.",
      warmup: {
        warmingVoice: "Démarrage du moteur vocal...",
        loadingAvatar: "Chargement du modèle 3D et de la voix...",
        syncingAvatar: "Synchronisation de l'avatar...",
        ready: "Prêt",
        coldStartHint: "Premier démarrage · quelques secondes",
      },
    },
    modal: {
      title: "Entretien en temps réel",
      description:
        "Votre caméra sera activée pour lire vos lèvres et votre regard afin d'avoir un entretien en temps réel avec le modèle 3D.",
      accept: "Activer la caméra et commencer",
      loading: "Activation...",
      dismiss: "Continuer sans caméra",
    },
  },
  es: {
    header: {
      home: "Inicio",
      letsTalk: "Agendar llamada",
      menu: "Menú",
      close: "Cerrar",
      openMenu: "Abrir menú",
      closeMenu: "Cerrar menú",
      muteSound: "Silenciar sonido",
      enableSound: "Activar sonido",
      soundOn: "Sonido activado",
      soundOff: "Sonido desactivado",
      nav: {
        home: "INICIO",
        about: "ACERCA",
        projects: "CASOS DE ESTUDIO",
        contact: "CONTACTO",
      },
    },
    bento: {
      iBuild: "Construyo",
      typeWords: [
        "Sistemas IA",
        "Backends FastAPI",
        "Apps Empresariales",
        "Chatbots",
        "Diseño Web",
        "Flujos IA",
      ],
      location: "Basado en París, Francia (CET)",
      roleTitle: "Ingeniero de IA & Full-Stack",
      heroSummary:
        "Diseño y despliego pipelines de IA en producción, backends FastAPI e interfaces Next.js para startups y equipos de producto.",
      connectTitle: "Tenemos muchas formas de conectar",
      services: "Servicios",
      returnLabel: "Retorno",
      projectsLabel: "Proyectos",
      thisMonth: "este mes",
      trustedBy: "Experiencia en producción",
      companiesCount: "EE. UU., UE y LatAm",
      trustedSubtitle: "Ufinet, Affiliated Monitoring, Pavus AI y UCLA Health",
      monitoredServices: "Servicios monitoreados con ML",
      automatedApps: "Postulaciones automatizadas",
      countries: "Países de colaboración",
      yearsExperience: "Años enviando software a producción",
      languages: {
        native: "Nativo",
        spanish: "Español",
        english: "Inglés",
        french: "Francés",
      },
      aiFutureCard:
        "De agentes de IA y workers de voz en producción a productos SaaS Next.js.",
      viewProjectsCta: "Ver casos de estudio",
      tryAssistantTitle: "Asistente IA 3D interactivo",
      tryAssistantSubtitle:
        "Demo opcional en vivo: conversa con mi voz clonada en ES, EN o FR — se carga bajo demanda.",
      tryAssistantButton: "Probar asistente IA por voz / texto",
      tryAssistantHint: "GPU bajo demanda · carga instantánea",
      bookCall: "Llamada 15 min",
      email: "Correo",
    },
    sections: {
      caseStudiesEyebrow: "TRABAJO SELECCIONADO",
      caseStudiesTitle: "Casos de estudio en producción",
      caseStudiesSubtitle:
        "Tres sistemas construidos de principio a fin: video con IA, observabilidad ML y automatización full-stack.",
      problemLabel: "Problema",
      solutionLabel: "Arquitectura",
      resultLabel: "Resultado",
      viewRepo: "Ver código",
      viewLive: "Demo en vivo",
      cases: [
        {
          id: "perfect-swap",
          title: "Character Swap",
          badge: "SaaS de Video IA",
          image: "/images/projects/perfect-swap.jpg",
          problem:
            "Los creadores no tenían un pipeline confiable para mantener la identidad de un personaje en swaps de video IA.",
          solution:
            "Pipeline E0→E6 con FastAPI, Next.js en Cloudflare Pages, ComfyUI serverless, Gemini & Grok Vision, depth maps y Paddle.",
          result:
            "SaaS en producción con arquitectura stateless (storage/queues) y monitoreo activo.",
          stack: ["Python", "FastAPI", "Next.js", "ComfyUI", "Cloudflare"],
          repoUrl: "https://github.com/xvimnt",
          liveUrl: "",
        },
        {
          id: "log-anomaly",
          title: "Log Anomaly Detector",
          badge: "Observabilidad ML",
          image: "/images/projects/log-anomaly-detector.jpg",
          problem:
            "Detectar picos de tráfico, latencia y fallos de deploy en 19+ servicios sin datos etiquetados.",
          solution:
            "Pipeline Isolation Forest consultando Sumo Logic cada 15 min, reentrenamiento incremental en Parquet y alertas a Microsoft Teams.",
          result:
            "Monitoreo automático de 19+ microservicios (Python, RabbitMQ, Nginx, PHP) sin descargar logs crudos.",
          stack: ["Python", "Scikit-learn", "Parquet", "Sumo Logic", "YAML"],
          repoUrl: "https://github.com/xvimnt/log-anomaly",
          liveUrl: "",
        },
        {
          id: "job-hunter",
          title: "Job Hunter Automation",
          badge: "Automatización",
          image: "/images/projects/job-hunter-automation.jpg",
          problem:
            "Personalizar cartas y llenar portales ATS repetitivos consumía horas cada semana.",
          solution:
            "Motor en Python con sesiones persistentes, handlers ATS unificados, SQLite, Docker y generación de cartas a medida.",
          result:
            "300+ postulaciones en 2 semanas → 5 pruebas técnicas y 3 entrevistas.",
          stack: ["Python", "SQLite", "Docker", "GitHub Actions", "Playwright"],
          repoUrl: "https://github.com/xvimnt/job-hunter-automation",
          liveUrl: "",
        },
        {
          id: "mi-real-estate",
          title: "MI Real Estate",
          badge: "SaaS Full-Stack",
          image: "/images/projects/mi-real-estate.png",
          problem:
            "Los equipos inmobiliarios necesitaban una plataforma unificada para gestión interna, reportes PDF automáticos y firmas digitales.",
          solution:
            "Plataforma T3 completa con Next.js, TypeScript, tRPC, Prisma, NextAuth, OpenAI, Chart.js y generación de PDF.",
          result:
            "Sistema interno tipado de punta a punta con automatización documental y control por roles.",
          stack: ["Next.js", "TypeScript", "tRPC", "Prisma", "OpenAI"],
          repoUrl: "https://github.com/xvimnt/MI",
          liveUrl: "",
        },
        {
          id: "cold-reach-crm",
          title: "Cold Reach CRM",
          badge: "SaaS Prospección IA",
          image: "/images/projects/cold-reach-crm.jpg",
          problem:
            "Encontrar startups angloparlantes en Francia, enriquecer contactos y personalizar correos tomaba horas de investigación manual.",
          solution:
            "Mini-CRM con FastAPI, Next.js y Supabase que enriquece empresas con la API oficial francesa, YC y Hunter.io generando correos desde el CV.",
          result:
            "Pipeline automatizado de descubrimiento, enriquecimiento y seguimiento en un solo lugar.",
          stack: ["Python", "FastAPI", "Supabase", "Next.js", "TypeScript"],
          repoUrl: "https://github.com/xvimnt/french-startup-outreach-crm",
          liveUrl: "https://french-startup-outreach-crm.pages.dev",
        },
        {
          id: "interactive-3d-portfolio",
          title: "3D AI Portfolio",
          badge: "3D WebGL y Voz IA",
          image: "/images/projects/interactive-3d-portfolio.jpg",
          problem:
            "Un portafolio estático no demuestra IA en tiempo real, clonación de voz ni 3D interactivo en vivo.",
          solution:
            "Avatar parlante en Three.js con lip-sync Web Audio, seguimiento de mirada/VAD con MediaPipe, LLM streaming en OpenRouter y Fish Audio S2-Pro en GPUs Modal.",
          result:
            "Portafolio interactivo multilingüe desplegado en Cloudflare Workers con voz clonada expresiva en EN, FR y ES.",
          stack: ["Next.js", "Three.js", "Modal GPU", "OpenRouter", "Cloudflare"],
          repoUrl: "https://github.com/xvimnt/portfolio_webgl_motion",
          liveUrl: "https://xvimnt-portfolio.jvmonteros98.workers.dev",
        },
      ],
      funnelEyebrow: "TRABAJEMOS JUNTOS",
      funnelTitle: "Dos caminos claros según lo que buscas",
      clientsBadge: "PARA CLIENTES Y FUNDADORES",
      clientsTitle: "Lanza rápido con ejecución senior IA + Full-Stack",
      clientsOffers: [
        {
          title: "MVP Full-Stack en producción",
          desc: "Next.js, FastAPI, PostgreSQL/Supabase, auth, pagos y CI/CD listos para usuarios reales.",
        },
        {
          title: "Agentes IA y automatizaciones",
          desc: "Pipelines LLM, integraciones voz/visión, CRM enrichment e inferencia GPU eficiente.",
        },
        {
          title: "Rediseño UI/UX y nuevas features",
          desc: "Interfaces modernas, dashboards, optimización de rendimiento y entrega rápida.",
        },
      ],
      clientsCta: "Agendar llamada de 15 min",
      recruitersBadge: "PARA RECLUTADORES Y EQUIPOS",
      recruitersTitle: "Basado en París, Francia (CET) · Disponible IA / Full-Stack",
      recruitersAvailability:
        "Medio tiempo / Freelance inmediato · Tiempo completo desde abril 2027 (CDI / Stage / Alternance Máster). Bachelor IA en ECE Paris. ES (Nativo) · EN (C1) · FR (C1).",
      recruitersStackLabel: "Stack principal en producción",
      recruitersStack:
        "Python · FastAPI · Django · NestJS · TypeScript · Next.js · React · PostgreSQL · RabbitMQ · LangChain · OpenAI API · Docker · Cloudflare Workers · Modal",
      cvFrCta: "Solicitar CV (FR)",
      cvEnCta: "Descargar CV (EN · PDF)",
      linkedinCta: "Perfil LinkedIn",
      footerNote: "Xavi Monterroso · París, Francia (CET) · Hecho con Next.js & Cloudflare Workers",
    },
    avatar: {
      voice: "Voz",
      stop: "Detener",
      listening: "Escuchando...",
      playIntroTitle: "Reproducir presentación con voz",
      stopIntroTitle: "Detener presentación con voz",
      askPlaceholder: "Pregúntame algo...",
      thinkingPlaceholder: "Pensando...",
      askButtonTitle: "Preguntar a Javier",
      closeReplyAria: "Cerrar mensaje",
      serviceError: "No se pudo conectar con el servicio de IA.",
      connectionError: "Error de conexión.",
      rateLimitError:
        "Has alcanzado el límite de 15 respuestas. Podrás volver a intentarlo en 24 horas.",
      voiceRateLimitError:
        "Se ha excedido el límite del modelo de voz. Por favor, intenta más tarde.",
      warmup: {
        warmingVoice: "Despertando motor de voz...",
        loadingAvatar: "Cargando modelo 3D y voz...",
        syncingAvatar: "Sincronizando avatar...",
        ready: "Listo",
        coldStartHint: "Primer arranque en frío · unos segundos",
      },
    },
    modal: {
      title: "Entrevista en tiempo real",
      description:
        "La cámara se activará para leer tus labios y tu mirada, permitiéndote tener una entrevista en tiempo real directamente con el modelo 3D.",
      accept: "Activar cámara y comenzar",
      loading: "Activando...",
      dismiss: "Continuar sin cámara",
    },
  },
} as const;

export type SiteTranslations = (typeof TRANSLATIONS)[LangCode];

export function useSiteLanguage(): {
  lang: LangCode;
  setLang: (next: LangCode) => void;
  t: SiteTranslations;
} {
  const [lang, setLangState] = useState<LangCode>("en");

  useEffect(() => {
    let initial: LangCode = detectBrowserLang();
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "en" || saved === "fr" || saved === "es") {
        initial = saved;
      }
    } catch {
      // ignore storage errors
    }
    setLangState(initial);
    if (typeof document !== "undefined") {
      document.documentElement.lang = initial;
    }

    const onSync = (e: Event) => {
      const next = (e as CustomEvent<LangCode>).detail;
      if (next === "en" || next === "fr" || next === "es") {
        setLangState(next);
        document.documentElement.lang = next;
      }
    };
    window.addEventListener(LANG_EVENT_NAME, onSync);
    return () => window.removeEventListener(LANG_EVENT_NAME, onSync);
  }, []);

  const setLang = useCallback((next: LangCode) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent<LangCode>(LANG_EVENT_NAME, { detail: next }));
    }
  }, []);

  return { lang, setLang, t: TRANSLATIONS[lang] };
}
