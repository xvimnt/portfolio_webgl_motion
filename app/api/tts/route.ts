import { NextRequest, NextResponse } from "next/server";
import { consumeTtsQuota, getClientIp } from "@/lib/rateLimit";
import { markModalWarm } from "@/lib/modalWarmup";

export const runtime = "nodejs";
export const maxDuration = 60;

const HF_SPACE_BASE =
  "https://resembleai-chatterbox-multilingual-tts.hf.space";
const VOICE_REFS: Record<string, string> = {
  es: "https://raw.githubusercontent.com/xvimnt/portfolio_webgl_motion/main/public/sounds/xavi_voice_14s.wav",
  en: "https://raw.githubusercontent.com/xvimnt/portfolio_webgl_motion/main/public/sounds/xavi_en_14s.wav",
  fr: "https://raw.githubusercontent.com/xvimnt/portfolio_webgl_motion/main/public/sounds/xavi_fr_14s.wav",
};
const FISH_REF_TEXTS: Record<string, string> = {
  es: "Hola, estoy grabando esta muestra para entrenar un modelo con mi voz natural. ¿Te has fijado en cómo cambia el ritmo cuando contamos una historia? El martes 14 de octubre a las nueve y media de la mañana",
  en: "Hello, I am recording this audio sample to capture the natural tone and rhythm of my voice. Have you ever noticed how differently we speak when we ask a question versus when we tell an exciting story?",
  fr: "Bonjour, j'enregistre cet échantillon audio afin de capturer le timbre naturel et la mélodie de ma voix. Avez-vous déjà remarqué à quel point notre intonation change",
};

const SUPPORTED_LANGS = new Set([
  "ar", "da", "de", "el", "en", "es", "fi", "fr", "he", "hi", "it", "ja",
  "ko", "ms", "nl", "no", "pl", "pt", "ru", "sv", "sw", "tr", "zh",
]);

function normalizeLang(input?: string): string {
  if (!input) return "es";
  const code = input.toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGS.has(code) ? code : "en";
}

function truncateAtWord(text: string, max = 290): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 100 ? cut.slice(0, lastSpace) : cut).trim();
}

const MODAL_DEFAULT_TTS_URL =
  "https://jvmonteros98--fish-speech-xavi-fishspeechworker-web.us-east.modal.run/tts";

class UpstreamRateLimitError extends Error {
  constructor(source: string) {
    super(`RATE_LIMIT_EXCEEDED:${source}`);
    this.name = "UpstreamRateLimitError";
  }
}

async function synthesizeFromModalFish(
  text: string,
  languageId: string
): Promise<{ buffer: ArrayBuffer; contentType: string } | null> {
  const apiKey = process.env.MODAL_TTS_API_KEY;
  if (!apiKey) return null;

  const url = process.env.MODAL_TTS_URL || MODAL_DEFAULT_TTS_URL;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55_000);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, language: languageId }),
      signal: controller.signal,
    });
    if (res.status === 429) {
      throw new UpstreamRateLimitError("modal");
    }
    if (!res.ok) return null;
    markModalWarm();
    const contentType = res.headers.get("content-type") || "audio/wav";
    if (!contentType.includes("audio/")) return null;
    return {
      buffer: await res.arrayBuffer(),
      contentType,
    };
  } catch (err) {
    if (err instanceof UpstreamRateLimitError) throw err;
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function synthesizeFromFishSpeech(
  text: string,
  languageId: string
): Promise<{ buffer: ArrayBuffer; contentType: string } | null> {
  if (languageId !== "es" && languageId !== "en" && languageId !== "fr") {
    return null;
  }

  const modalAudio = await synthesizeFromModalFish(text, languageId);
  if (modalAudio) return modalAudio;

  const fishSpeechUrl = process.env.FISH_SPEECH_URL;
  if (!fishSpeechUrl) return null;

  const res = await fetch(fishSpeechUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      reference_id: languageId,
      references: [
        {
          audio_url: VOICE_REFS[languageId],
          text: FISH_REF_TEXTS[languageId],
        },
      ],
      format: "wav",
    }),
  });
  if (!res.ok) return null;
  return {
    buffer: await res.arrayBuffer(),
    contentType: res.headers.get("content-type") || "audio/wav",
  };
}

async function synthesizeFromHfSpace(
  text: string,
  languageId: string
): Promise<{ buffer: ArrayBuffer; contentType: string }> {
  const voiceRefUrl = VOICE_REFS[languageId] || VOICE_REFS.es;
  // 1. Submit job to ResembleAI Chatterbox Multilingual Space (Gradio v4/v5 API)
  const submitRes = await fetch(
    `${HF_SPACE_BASE}/gradio_api/call/generate_tts_audio`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: [
          text,
          languageId,
          {
            path: voiceRefUrl,
            url: voiceRefUrl,
            orig_name: `xavi_${languageId}_14s.wav`,
            meta: { _type: "gradio.FileData" },
          },
          0.5, // exaggeration
          0.8, // temperature
          0,   // seed
          0.5, // cfg/pace
        ],
      }),
    }
  );

  if (submitRes.status === 429) {
    throw new UpstreamRateLimitError("hf-submit");
  }
  if (!submitRes.ok) {
    throw new Error(`HF Space submit failed (${submitRes.status})`);
  }

  const { event_id } = (await submitRes.json()) as { event_id?: string };
  if (!event_id) {
    throw new Error("Missing event_id from HF Space");
  }

  // 2. Poll SSE result stream for output audio URL
  const sseRes = await fetch(
    `${HF_SPACE_BASE}/gradio_api/call/generate_tts_audio/${event_id}`
  );
  if (sseRes.status === 429) {
    throw new UpstreamRateLimitError("hf-sse");
  }
  if (!sseRes.ok) {
    throw new Error(`HF Space SSE failed (${sseRes.status})`);
  }

  const sseText = await sseRes.text();
  let audioUrl: string | null = null;
  for (const line of sseText.split("\n")) {
    if (line.startsWith("data:")) {
      const payload = line.slice(5).trim();
      try {
        const parsed = JSON.parse(payload);
        if (Array.isArray(parsed) && parsed[0]?.url) {
          audioUrl = parsed[0].url;
        }
      } catch {
        // ignore non-JSON heartbeat/status lines
      }
    }
  }

  if (!audioUrl) {
    throw new Error("No audio URL returned from HF Space");
  }

  let validatedAudioUrl: URL;
  try {
    validatedAudioUrl = new URL(audioUrl);
  } catch {
    throw new Error("Invalid audio URL");
  }

  const expectedHost = new URL(HF_SPACE_BASE).hostname;
  if (
    validatedAudioUrl.protocol !== "https:" ||
    validatedAudioUrl.hostname !== expectedHost
  ) {
    throw new Error("Invalid audio URL host");
  }

  // 3. Fetch generated WAV
  const audioRes = await fetch(validatedAudioUrl.toString());
  if (!audioRes.ok) {
    throw new Error(`Failed to download generated audio (${audioRes.status})`);
  }

  const buffer = await audioRes.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new Error("Empty audio payload returned");
  }

  return {
    buffer,
    contentType: audioRes.headers.get("content-type") || "audio/wav",
  };
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const quota = consumeTtsQuota(clientIp);
    if (!quota.allowed) {
      return NextResponse.json(
        { error: "VOICE_RATE_LIMIT_EXCEEDED" },
        { status: 429, headers: { "Retry-After": String(quota.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const rawText = typeof body?.text === "string" ? body.text : "";
    const text = truncateAtWord(rawText, 600);
    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const languageId = normalizeLang(body?.bcp47 || body?.lang);
    const wantsStream = body?.stream === true;

    // Low-latency PCM stream from Modal Fish Speech 1.5 for ES / EN / FR
    if (
      wantsStream &&
      (languageId === "es" || languageId === "en" || languageId === "fr") &&
      process.env.MODAL_TTS_API_KEY
    ) {
      const baseUrl = process.env.MODAL_TTS_URL || MODAL_DEFAULT_TTS_URL;
      const streamUrl =
        process.env.MODAL_TTS_STREAM_URL ||
        baseUrl.replace(/\/tts\/?$/, "/tts-stream");
      try {
        const streamRes = await fetch(streamUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.MODAL_TTS_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text, language: languageId }),
          signal: req.signal,
        });
        if (streamRes.status === 429) {
          return NextResponse.json(
            { error: "VOICE_RATE_LIMIT_EXCEEDED" },
            { status: 429, headers: { "Cache-Control": "no-store" } }
          );
        }
        if (streamRes.ok && streamRes.body) {
          markModalWarm();
          return new NextResponse(streamRes.body, {
            status: 200,
            headers: {
              "Content-Type": "application/octet-stream",
              "X-Sample-Rate": streamRes.headers.get("x-sample-rate") || "44100",
              "X-TTS-Mode": "stream",
              "Cache-Control": "no-store",
            },
          });
        }
      } catch {
        // Fall through to buffered synthesis
      }
    }

    // Use Fish Speech 1.5 for ES / EN / FR when configured; Chatterbox for other languages & fallback
    try {
      const fishResult = await synthesizeFromFishSpeech(text, languageId);
      if (fishResult) {
        return new NextResponse(fishResult.buffer, {
          status: 200,
          headers: {
            "Content-Type": fishResult.contentType,
            "Cache-Control": "no-store",
          },
        });
      }
    } catch (err) {
      if (err instanceof UpstreamRateLimitError) {
        return NextResponse.json(
          { error: "VOICE_RATE_LIMIT_EXCEEDED" },
          { status: 429, headers: { "Cache-Control": "no-store" } }
        );
      }
      // Fall through to Chatterbox Multilingual Space
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { buffer, contentType } = await synthesizeFromHfSpace(
          text,
          languageId
        );
        return new NextResponse(buffer, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "no-store",
          },
        });
      } catch (err) {
        if (err instanceof UpstreamRateLimitError) {
          return NextResponse.json(
            { error: "VOICE_RATE_LIMIT_EXCEEDED" },
            { status: 429, headers: { "Cache-Control": "no-store" } }
          );
        }
        lastError = err;
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 800));
        }
      }
    }

    console.error("/api/tts failed after retry:", lastError);
    return NextResponse.json(
      { error: "Voice synthesis temporarily unavailable" },
      { status: 502 }
    );
  } catch (error) {
    console.error("/api/tts error:", error);
    return NextResponse.json({ error: "TTS error" }, { status: 500 });
  }
}
