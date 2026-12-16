"use client";

import { useCallback, useEffect, useRef } from "react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface FaceLandmarkerLike {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => {
    faceLandmarks?: Array<Array<{ x: number; y: number; z: number }>>;
    faceBlendshapes?: Array<{
      categories: Array<{ categoryName: string; score: number }>;
    }>;
  };
  close: () => void;
}

interface UseCameraInterviewOptions {
  isAvatarBusy: boolean;
  onQuestionDetected: (transcript: string) => void;
}

const WASM_CDN =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export function useCameraInterview({
  isAvatarBusy,
  onQuestionDetected,
}: UseCameraInterviewOptions) {
  const activeRef = useRef(false);
  const isAvatarBusyRef = useRef(isAvatarBusy);
  isAvatarBusyRef.current = isAvatarBusy;

  const onQuestionDetectedRef = useRef(onQuestionDetected);
  onQuestionDetectedRef.current = onQuestionDetected;

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<FaceLandmarkerLike | null>(null);
  const landmarkerReadyRef = useRef(false);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const lastLookingAtAvatarTsRef = useRef(0);
  const wasLookingDuringSpeechRef = useRef(false);
  const prevLipActivityRef = useRef(0);
  const lastLipMotionTsRef = useRef(0);

  const clearPendingSpeech = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    wasLookingDuringSpeechRef.current = false;
  }, []);

  const stopRecognition = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    clearPendingSpeech();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }
  }, [clearPendingSpeech]);

  const startRecognition = useCallback(() => {
    if (!activeRef.current || isAvatarBusyRef.current) return;
    if (typeof window === "undefined") return;

    const win = window as Window & {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    stopRecognition();

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang =
        (typeof navigator !== "undefined" && navigator.language) || "en-US";

      const commitTranscript = () => {
        if (!activeRef.current || isAvatarBusyRef.current) {
          clearPendingSpeech();
          return;
        }
        const combined = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`
          .replace(/\s+/g, " ")
          .trim();
        const looked =
          !landmarkerReadyRef.current ||
          wasLookingDuringSpeechRef.current ||
          Date.now() - lastLookingAtAvatarTsRef.current < 3800;

        clearPendingSpeech();

        if (combined.length >= 2 && looked) {
          stopRecognition();
          onQuestionDetectedRef.current(combined);
        }
      };

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        if (!activeRef.current || isAvatarBusyRef.current) return;

        let interim = "";
        let gotFinal = false;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result?.[0]?.transcript || "";
          if (!text) continue;
          if (result.isFinal) {
            finalTranscriptRef.current = `${finalTranscriptRef.current} ${text}`.trim();
            gotFinal = true;
          } else {
            interim += text;
          }
        }
        interimTranscriptRef.current = interim.trim();

        const isLookingNow =
          !landmarkerReadyRef.current ||
          Date.now() - lastLookingAtAvatarTsRef.current < 3500;
        if (isLookingNow) {
          wasLookingDuringSpeechRef.current = true;
        }

        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
        }

        const lipsQuiet =
          landmarkerReadyRef.current &&
          Date.now() - lastLipMotionTsRef.current > 650;
        const delayMs = gotFinal ? (lipsQuiet ? 850 : 1200) : 1650;
        silenceTimerRef.current = setTimeout(commitTranscript, delayMs);
      };

      rec.onerror = () => {
        // Ignore transient no-speech / aborted errors; onend handles clean restart
      };

      rec.onend = () => {
        if (!activeRef.current || isAvatarBusyRef.current) return;
        restartTimerRef.current = setTimeout(() => {
          if (activeRef.current && !isAvatarBusyRef.current) {
            startRecognition();
          }
        }, 300);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      // SpeechRecognition may fail if already starting; retry gently
      if (activeRef.current && !isAvatarBusyRef.current) {
        restartTimerRef.current = setTimeout(startRecognition, 800);
      }
    }
  }, [clearPendingSpeech, stopRecognition]);

  const stopInterview = useCallback(() => {
    activeRef.current = false;
    stopRecognition();

    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (landmarkerRef.current) {
      try {
        landmarkerRef.current.close();
      } catch {}
      landmarkerRef.current = null;
    }
    landmarkerReadyRef.current = false;

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
      videoRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, [stopRecognition]);

  const startInterview = useCallback(async (): Promise<boolean> => {
    if (activeRef.current) return true;
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: true,
      });

      streamRef.current = stream;
      activeRef.current = true;
      lastLookingAtAvatarTsRef.current = Date.now();

      // Hidden off-screen video element for eye-gaze & lip-movement analysis (no visible UI)
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      videoRef.current = video;
      await video.play().catch(() => {});

      // Start speech recognition right away while MediaPipe initializes in background
      startRecognition();

      // Load MediaPipe FaceLandmarker asynchronously for real eye-gaze & lip tracking
      void (async () => {
        try {
          const vision = await import("@mediapipe/tasks-vision");
          if (!activeRef.current) return;

          const filesetResolver =
            await vision.FilesetResolver.forVisionTasks(WASM_CDN);
          if (!activeRef.current) return;

          let landmarker: FaceLandmarkerLike;
          try {
            landmarker = (await vision.FaceLandmarker.createFromOptions(
              filesetResolver,
              {
                baseOptions: {
                  modelAssetPath: MODEL_URL,
                  delegate: "GPU",
                },
                runningMode: "VIDEO",
                numFaces: 1,
                outputFaceBlendshapes: true,
              }
            )) as unknown as FaceLandmarkerLike;
          } catch {
            landmarker = (await vision.FaceLandmarker.createFromOptions(
              filesetResolver,
              {
                baseOptions: {
                  modelAssetPath: MODEL_URL,
                  delegate: "CPU",
                },
                runningMode: "VIDEO",
                numFaces: 1,
                outputFaceBlendshapes: true,
              }
            )) as unknown as FaceLandmarkerLike;
          }

          if (!activeRef.current) {
            landmarker.close();
            return;
          }

          landmarkerRef.current = landmarker;
          landmarkerReadyRef.current = true;

          let lastVideoTime = -1;
          pollTimerRef.current = setInterval(() => {
            const vid = videoRef.current;
            const lm = landmarkerRef.current;
            if (
              !activeRef.current ||
              !vid ||
              !lm ||
              vid.readyState < 2 ||
              vid.currentTime === lastVideoTime
            ) {
              return;
            }
            lastVideoTime = vid.currentTime;

            try {
              const res = lm.detectForVideo(vid, performance.now());
              const face = res.faceLandmarks?.[0];
              const shapes = res.faceBlendshapes?.[0]?.categories;
              if (!face || face.length < 460 || !shapes) return;

              const scoreMap = new Map<string, number>();
              for (const c of shapes) {
                scoreMap.set(c.categoryName, c.score);
              }

              // 1) Head orientation check (facing the 3D avatar / screen)
              const nose = face[1];
              const forehead = face[10];
              const chin = face[152];
              const leftCheek = face[234];
              const rightCheek = face[454];

              const leftDist = Math.abs(nose.x - leftCheek.x);
              const rightDist = Math.abs(rightCheek.x - nose.x);
              const yawAsymmetry =
                Math.abs(leftDist - rightDist) /
                Math.max(leftDist + rightDist, 0.001);

              const topDist = Math.abs(nose.y - forehead.y);
              const bottomDist = Math.abs(chin.y - nose.y);
              const pitchRatio =
                topDist / Math.max(topDist + bottomDist, 0.001);

              const headFacingScreen =
                yawAsymmetry < 0.44 && pitchRatio > 0.28 && pitchRatio < 0.74;

              // 2) Eye-gaze blendshapes check (eyes directed at the subject, not looking away)
              const lookLeft =
                ((scoreMap.get("eyeLookOutLeft") || 0) +
                  (scoreMap.get("eyeLookInRight") || 0)) *
                0.5;
              const lookRight =
                ((scoreMap.get("eyeLookInLeft") || 0) +
                  (scoreMap.get("eyeLookOutRight") || 0)) *
                0.5;
              const lookDown =
                ((scoreMap.get("eyeLookDownLeft") || 0) +
                  (scoreMap.get("eyeLookDownRight") || 0)) *
                0.5;
              const lookUp =
                ((scoreMap.get("eyeLookUpLeft") || 0) +
                  (scoreMap.get("eyeLookUpRight") || 0)) *
                0.5;

              const eyesOnSubject =
                lookLeft < 0.56 &&
                lookRight < 0.56 &&
                lookDown < 0.64 &&
                lookUp < 0.64;

              if (headFacingScreen && eyesOnSubject) {
                lastLookingAtAvatarTsRef.current = Date.now();
              }

              // 3) Lip / jaw motion check
              const jawOpen = scoreMap.get("jawOpen") || 0;
              const mouthFunnel = scoreMap.get("mouthFunnel") || 0;
              const mouthPucker = scoreMap.get("mouthPucker") || 0;
              const lipActivity =
                jawOpen + (mouthFunnel + mouthPucker) * 0.4;

              if (
                Math.abs(lipActivity - prevLipActivityRef.current) > 0.025 ||
                jawOpen > 0.06
              ) {
                lastLipMotionTsRef.current = Date.now();
              }
              prevLipActivityRef.current = lipActivity;
            } catch {
              // Ignore single-frame detection errors
            }
          }, 150);
        } catch {
          // Graceful fallback: keep voice recognition active even if WASM fails to load
          landmarkerReadyRef.current = false;
        }
      })();

      return true;
    } catch {
      stopInterview();
      return false;
    }
  }, [startRecognition, stopInterview]);

  // Pause speech recognition while the avatar is thinking or talking to prevent echo loops
  useEffect(() => {
    if (!activeRef.current) return;
    if (isAvatarBusy) {
      stopRecognition();
    } else {
      const resumeTimer = setTimeout(() => {
        if (activeRef.current && !isAvatarBusyRef.current) {
          startRecognition();
        }
      }, 450);
      return () => clearTimeout(resumeTimer);
    }
  }, [isAvatarBusy, startRecognition, stopRecognition]);

  useEffect(() => {
    return () => stopInterview();
  }, [stopInterview]);

  return { startInterview, stopInterview };
}
