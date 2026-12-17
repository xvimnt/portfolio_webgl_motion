"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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
  onAudioQuestion: (wavBase64: string) => void;
}

const WASM_CDN =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const TARGET_SAMPLE_RATE = 16000;

function encodePcmToWavBase64(
  chunks: Float32Array[],
  inputSampleRate: number
): string {
  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  if (totalLen === 0) return "";

  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  // Downsample to 16kHz mono for compact payload and optimal speech recognition
  const ratio = inputSampleRate / TARGET_SAMPLE_RATE;
  const outLength = Math.max(1, Math.floor(totalLen / ratio));
  const dataBytes = outLength * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, TARGET_SAMPLE_RATE, true);
  view.setUint32(28, TARGET_SAMPLE_RATE * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  let writePos = 44;
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(totalLen, Math.max(start + 1, Math.floor((i + 1) * ratio)));
    let sum = 0;
    for (let j = start; j < end; j++) {
      sum += merged[j];
    }
    const sample = Math.max(-1, Math.min(1, sum / (end - start)));
    view.setInt16(
      writePos,
      sample < 0 ? Math.round(sample * 0x8000) : Math.round(sample * 0x7fff),
      true
    );
    writePos += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function useCameraInterview({
  isAvatarBusy,
  onAudioQuestion,
}: UseCameraInterviewOptions) {
  const [isListening, setIsListening] = useState(false);

  const activeRef = useRef(false);
  const isAvatarBusyRef = useRef(isAvatarBusy);
  const resumeAfterTsRef = useRef(0);

  const onAudioQuestionRef = useRef(onAudioQuestion);
  onAudioQuestionRef.current = onAudioQuestion;

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<FaceLandmarkerLike | null>(null);
  const landmarkerReadyRef = useRef(false);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const micCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);

  const noiseFloorRef = useRef(0.008);
  const consecutiveVoiceFramesRef = useRef(0);
  const isSpeakingRef = useRef(false);
  const preRollChunksRef = useRef<Float32Array[]>([]);
  const speechChunksRef = useRef<Float32Array[]>([]);
  const speechStartTsRef = useRef(0);
  const lastVoiceTsRef = useRef(0);

  const lastLookingAtAvatarTsRef = useRef(0);
  const prevLipActivityRef = useRef(0);
  const lastLipMotionTsRef = useRef(0);

  const resetCaptureBuffers = useCallback(() => {
    isSpeakingRef.current = false;
    consecutiveVoiceFramesRef.current = 0;
    speechChunksRef.current = [];
    preRollChunksRef.current = [];
    setIsListening(false);
  }, []);

  // Pause capture while avatar is speaking/thinking, and add brief echo decay cooldown afterward
  useEffect(() => {
    const wasBusy = isAvatarBusyRef.current;
    isAvatarBusyRef.current = isAvatarBusy;
    if (isAvatarBusy) {
      resetCaptureBuffers();
    } else if (wasBusy) {
      resumeAfterTsRef.current = Date.now() + 450;
      resetCaptureBuffers();
    }
  }, [isAvatarBusy, resetCaptureBuffers]);

  const stopInterview = useCallback(() => {
    activeRef.current = false;
    resetCaptureBuffers();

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

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {}
      processorRef.current = null;
    }
    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {}
      sourceRef.current = null;
    }
    if (silentGainRef.current) {
      try {
        silentGainRef.current.disconnect();
      } catch {}
      silentGainRef.current = null;
    }
    if (micCtxRef.current && micCtxRef.current.state !== "closed") {
      micCtxRef.current.close().catch(() => {});
    }
    micCtxRef.current = null;

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
      videoRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, [resetCaptureBuffers]);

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
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;
      activeRef.current = true;
      lastLookingAtAvatarTsRef.current = Date.now();
      noiseFloorRef.current = 0.008;

      // 1) Hidden off-screen video element for eye-gaze & lip-movement analysis
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      videoRef.current = video;
      await video.play().catch(() => {});

      // 2) Live Web Audio VAD + 16kHz WAV capture directly from the active mic stream
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length > 0) {
        const audioOnlyStream = new MediaStream(audioTracks);
        const ctx = new AudioContext();
        if (ctx.state === "suspended") {
          await ctx.resume();
        }
        const source = ctx.createMediaStreamSource(audioOnlyStream);
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;

        processor.onaudioprocess = (event: AudioProcessingEvent) => {
          if (!activeRef.current) return;
          const now = Date.now();

          if (isAvatarBusyRef.current || now < resumeAfterTsRef.current) {
            if (isSpeakingRef.current) {
              resetCaptureBuffers();
            }
            return;
          }

          const input = event.inputBuffer.getChannelData(0);
          let sumSq = 0;
          for (let i = 0; i < input.length; i++) {
            sumSq += input[i] * input[i];
          }
          const rms = Math.sqrt(sumSq / input.length);
          const chunkCopy = new Float32Array(input);

          if (!isSpeakingRef.current) {
            // Keep ~500ms circular pre-roll so the first syllable is never clipped
            preRollChunksRef.current.push(chunkCopy);
            if (preRollChunksRef.current.length > 6) {
              preRollChunksRef.current.shift();
            }

            const startThresh = Math.max(0.015, noiseFloorRef.current * 2.3);
            const isLooking =
              !landmarkerReadyRef.current ||
              now - lastLookingAtAvatarTsRef.current < 4500;

            if (rms > startThresh && isLooking) {
              consecutiveVoiceFramesRef.current += 1;
              if (consecutiveVoiceFramesRef.current >= 2) {
                isSpeakingRef.current = true;
                speechStartTsRef.current = now;
                lastVoiceTsRef.current = now;
                speechChunksRef.current = [...preRollChunksRef.current];
                preRollChunksRef.current = [];
                setIsListening(true);
              }
            } else {
              consecutiveVoiceFramesRef.current = 0;
              // Gently adapt ambient noise floor during quiet frames
              noiseFloorRef.current = Math.max(
                0.003,
                Math.min(0.03, noiseFloorRef.current * 0.94 + rms * 0.06)
              );
            }
            return;
          }

          // Actively recording spoken question
          speechChunksRef.current.push(chunkCopy);
          const keepThresh = Math.max(0.011, noiseFloorRef.current * 1.75);
          if (rms > keepThresh) {
            lastVoiceTsRef.current = now;
          }

          const lipsQuiet =
            landmarkerReadyRef.current &&
            now - lastLipMotionTsRef.current > 650;
          const silenceLimitMs = lipsQuiet ? 900 : 1200;
          const reachedSilence = now - lastVoiceTsRef.current >= silenceLimitMs;
          const reachedMaxDuration = now - speechStartTsRef.current >= 14000;

          if (reachedSilence || reachedMaxDuration) {
            const captured = speechChunksRef.current;
            const voicedMs = lastVoiceTsRef.current - speechStartTsRef.current;
            isSpeakingRef.current = false;
            consecutiveVoiceFramesRef.current = 0;
            speechChunksRef.current = [];
            setIsListening(false);

            if (voicedMs >= 220 && captured.length > 0) {
              const wavBase64 = encodePcmToWavBase64(captured, ctx.sampleRate);
              if (wavBase64) {
                onAudioQuestionRef.current(wavBase64);
              }
            }
          }
        };

        source.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(ctx.destination);

        micCtxRef.current = ctx;
        sourceRef.current = source;
        processorRef.current = processor;
        silentGainRef.current = silentGain;
      }

      // 3) Suppress MediaPipe's benign C++ stderr INFO logs (mapped to console.error by Emscripten)
      const isMediaPipeInfoLog = (args: unknown[]) => {
        const msg = args.map((a) => (typeof a === "string" ? a : "")).join(" ");
        return (
          msg.includes("INFO: Created TensorFlow Lite") ||
          msg.includes("XNNPACK delegate")
        );
      };

      const withMutedMediaPipeInfoSync = <T,>(fn: () => T): T => {
        const origError = console.error;
        console.error = (...args: unknown[]) => {
          if (isMediaPipeInfoLog(args)) return;
          origError.apply(console, args);
        };
        try {
          return fn();
        } finally {
          console.error = origError;
        }
      };

      const withMutedMediaPipeInfoAsync = async <T,>(
        fn: () => Promise<T>
      ): Promise<T> => {
        const origError = console.error;
        console.error = (...args: unknown[]) => {
          if (isMediaPipeInfoLog(args)) return;
          origError.apply(console, args);
        };
        try {
          return await fn();
        } finally {
          console.error = origError;
        }
      };

      // 4) Load MediaPipe FaceLandmarker asynchronously for calibrated eye-gaze & lip tracking
      void (async () => {
        try {
          const vision = await import("@mediapipe/tasks-vision");
          if (!activeRef.current) return;

          const filesetResolver =
            await vision.FilesetResolver.forVisionTasks(WASM_CDN);
          if (!activeRef.current) return;

          let landmarker: FaceLandmarkerLike;
          try {
            landmarker = (await withMutedMediaPipeInfoAsync(() =>
              vision.FaceLandmarker.createFromOptions(filesetResolver, {
                baseOptions: {
                  modelAssetPath: MODEL_URL,
                  delegate: "GPU",
                },
                runningMode: "VIDEO",
                numFaces: 1,
                outputFaceBlendshapes: true,
              })
            )) as unknown as FaceLandmarkerLike;
          } catch {
            landmarker = (await withMutedMediaPipeInfoAsync(() =>
              vision.FaceLandmarker.createFromOptions(filesetResolver, {
                baseOptions: {
                  modelAssetPath: MODEL_URL,
                  delegate: "CPU",
                },
                runningMode: "VIDEO",
                numFaces: 1,
                outputFaceBlendshapes: true,
              })
            )) as unknown as FaceLandmarkerLike;
          }

          if (!activeRef.current) {
            landmarker.close();
            return;
          }

          landmarkerRef.current = landmarker;
          landmarkerReadyRef.current = true;

          let lastVideoTime = -1;
          let lastDetectTs = 0;
          pollTimerRef.current = setInterval(() => {
            const vid = videoRef.current;
            const lm = landmarkerRef.current;
            if (
              !activeRef.current ||
              !vid ||
              !lm ||
              vid.readyState < 2 ||
              vid.videoWidth === 0 ||
              vid.videoHeight === 0 ||
              vid.currentTime === lastVideoTime
            ) {
              return;
            }
            lastVideoTime = vid.currentTime;
            const ts = Math.max(lastDetectTs + 1, Math.round(performance.now()));
            lastDetectTs = ts;

            try {
              const res = withMutedMediaPipeInfoSync(() =>
                lm.detectForVideo(vid, ts)
              );
              const face = res.faceLandmarks?.[0];
              const shapes = res.faceBlendshapes?.[0]?.categories;
              if (!face || face.length < 460 || !shapes) return;

              const scoreMap = new Map<string, number>();
              for (const c of shapes) {
                scoreMap.set(c.categoryName, c.score);
              }

              // 1) Head orientation check (calibrated for webcam above screen looking at center avatar)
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
                yawAsymmetry < 0.48 && pitchRatio > 0.22 && pitchRatio < 0.80;

              // 2) Eye-gaze blendshapes check (allows natural downward angle toward center of monitor)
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
                lookLeft < 0.65 &&
                lookRight < 0.65 &&
                lookDown < 0.88 &&
                lookUp < 0.72;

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
          landmarkerReadyRef.current = false;
        }
      })();

      return true;
    } catch {
      stopInterview();
      return false;
    }
  }, [resetCaptureBuffers, stopInterview]);

  useEffect(() => {
    return () => stopInterview();
  }, [stopInterview]);

  return { startInterview, stopInterview, isListening };
}
