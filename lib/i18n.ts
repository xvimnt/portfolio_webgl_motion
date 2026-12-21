"use client";

import { useEffect, useState } from "react";

export type LangCode = "en" | "es" | "fr";

export function detectBrowserLang(): LangCode {
  if (typeof navigator === "undefined") return "en";
  const primary = (navigator.language || navigator.languages?.[0] || "en").toLowerCase();
  if (primary.startsWith("es")) return "es";
  if (primary.startsWith("fr")) return "fr";
  return "en";
}

export const TRANSLATIONS = {
  en: {
    header: {
      home: "Home",
      letsTalk: "Let's Talk",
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
        projects: "PROJECTS",
        contact: "CONTACT",
      },
    },
    bento: {
      iBuild: "I build",
      typeWords: [
        "Enterprise Apps",
        "Chatbots",
        "Web Designs",
        "AI Tools",
        "AI Flows",
        "Landing Pages",
      ],
      connectTitle: "We have many ways to connect",
      trustedBy: "Trusted By",
      companiesCount: "15+ Companies",
      trustedSubtitle: "Collaborated with teams worldwide",
      services: "Services",
      returnLabel: "Return",
      projectsLabel: "Projects",
      thisMonth: "this month",
      successfulProjects: "Successful projects",
      countries: "Countries",
      differentTechnologies: "Different technologies",
      yearsExperience: "Years of professional experience",
      languages: {
        native: "Native",
        spanish: "Spanish",
        english: "English",
        french: "French",
      },
      aiFutureCard:
        "Building the future with the latest AI tools and design trends.",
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
  es: {
    header: {
      home: "Inicio",
      letsTalk: "Hablemos",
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
        projects: "PROYECTOS",
        contact: "CONTACTO",
      },
    },
    bento: {
      iBuild: "Construyo",
      typeWords: [
        "Apps Empresariales",
        "Chatbots",
        "Diseño Web",
        "Herramientas IA",
        "Flujos IA",
        "Landing Pages",
      ],
      connectTitle: "Tenemos muchas formas de conectar",
      trustedBy: "Con la confianza de",
      companiesCount: "15+ Empresas",
      trustedSubtitle: "Colaborando con equipos en todo el mundo",
      services: "Servicios",
      returnLabel: "Retorno",
      projectsLabel: "Proyectos",
      thisMonth: "este mes",
      successfulProjects: "Proyectos exitosos",
      countries: "Países",
      differentTechnologies: "Tecnologías distintas",
      yearsExperience: "Años de experiencia profesional",
      languages: {
        native: "Nativo",
        spanish: "Español",
        english: "Inglés",
        french: "Francés",
      },
      aiFutureCard:
        "Construyendo el futuro con las últimas herramientas de IA y tendencias de diseño.",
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
  fr: {
    header: {
      home: "Accueil",
      letsTalk: "Parlons-en",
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
        projects: "PROJETS",
        contact: "CONTACT",
      },
    },
    bento: {
      iBuild: "Je crée",
      typeWords: [
        "Apps Entreprise",
        "Chatbots",
        "Design Web",
        "Outils IA",
        "Flux IA",
        "Landing Pages",
      ],
      connectTitle: "Plusieurs façons de se connecter",
      trustedBy: "Approuvé par",
      companiesCount: "15+ Entreprises",
      trustedSubtitle: "Collaboration avec des équipes internationales",
      services: "Services",
      returnLabel: "Retour",
      projectsLabel: "Projets",
      thisMonth: "ce mois-ci",
      successfulProjects: "Projets réussis",
      countries: "Pays",
      differentTechnologies: "Technologies maîtrisées",
      yearsExperience: "Ans d'expérience professionnelle",
      languages: {
        native: "Natif",
        spanish: "Espagnol",
        english: "Anglais",
        french: "Français",
      },
      aiFutureCard:
        "Construire l'avenir avec les derniers outils d'IA et tendances design.",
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
} as const;

export type SiteTranslations = (typeof TRANSLATIONS)[LangCode];

export function useSiteLanguage(): { lang: LangCode; t: SiteTranslations } {
  const [lang, setLang] = useState<LangCode>("en");

  useEffect(() => {
    const detected = detectBrowserLang();
    setLang(detected);
    if (typeof document !== "undefined") {
      document.documentElement.lang = detected;
    }
  }, []);

  return { lang, t: TRANSLATIONS[lang] };
}
