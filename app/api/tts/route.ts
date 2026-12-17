import { NextRequest, NextResponse } from "next/server";
import { consumeTtsQuota, getClientIp } from "@/lib/rateLimit";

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

const RUNPOD_DEFAULT_FISH_ENDPOINT_ID = "vdaysajrqz8bpr";

async function synthesizeFromRunPodFish(
  text: string,
  languageId: string
): Promise<{ buffer: ArrayBuffer; contentType: string } | null> {
  const apiKey = process.env.RUNPOD_API_KEY;
  if (!apiKey) return null;

  const endpointId =
    process.env.RUNPOD_FISH_ENDPOINT_ID || RUNPOD_DEFAULT_FISH_ENDPOINT_ID;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };

  const res = await fetch(`https://api.runpod.ai/v2/${endpointId}/runsync`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      input: { text, language: languageId },
    }),
  });
  if (!res.ok) return null;

  let data = (await res.json()) as {
    id?: string;
    status?: string;
    output?: { audio_base64?: string; content_type?: string; error?: string };
  };

  const deadline = Date.now() + 55_000;
  while (
    (data.status === "IN_QUEUE" || data.status === "IN_PROGRESS") &&
    data.id &&
    Date.now() < deadline
  ) {
    await new Promise((r) => setTimeout(r, 2000));
    const pollRes = await fetch(
      `https://api.runpod.ai/v2/${endpointId}/status/${data.id}`,
      { headers }
    );
    if (!pollRes.ok) break;
    data = (await pollRes.json()) as typeof data;
  }

  const b64 = data.output?.audio_base64;
  if (data.status !== "COMPLETED" || !b64) return null;

  const bytes = Buffer.from(b64, "base64");
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  );
  return {
    buffer,
    contentType: data.output?.content_type || "audio/wav",
  };
}

async function synthesizeFromFishSpeech(
  text: string,
  languageId: string
): Promise<{ buffer: ArrayBuffer; contentType: string } | null> {
  if (languageId !== "es" && languageId !== "en" && languageId !== "fr") {
    return null;
  }

  const runpodAudio = await synthesizeFromRunPodFish(text, languageId);
  if (runpodAudio) return runpodAudio;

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
        { error: "RATE_LIMIT_EXCEEDED" },
        { status: 429, headers: { "Retry-After": String(quota.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const rawText = typeof body?.text === "string" ? body.text : "";
    const text = truncateAtWord(rawText, 290);
    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const languageId = normalizeLang(body?.bcp47 || body?.lang);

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
    } catch {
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
