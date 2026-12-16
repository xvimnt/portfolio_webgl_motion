import { NextRequest, NextResponse } from "next/server";
import { consumeTtsQuota, getClientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const HF_SPACE_BASE =
  "https://resembleai-chatterbox-multilingual-tts.hf.space";
const VOICE_REF_URL =
  "https://raw.githubusercontent.com/xvimnt/portfolio_webgl_motion/main/public/sounds/xavi_voice_14s.wav";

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

    // Fast Path 1: Cartesia Sonic-2 (~150-300ms, $0 idle)
    const cartesiaKey = process.env.CARTESIA_API_KEY;
    const cartesiaVoice = process.env.CARTESIA_VOICE_ID;
    if (cartesiaKey && cartesiaVoice) {
      const cartRes = await fetch("https://api.cartesia.ai/tts/bytes", {
        method: "POST",
        headers: {
          "X-API-Key": cartesiaKey,
          "Cartesia-Version": "2024-11-13",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model_id: "sonic-2",
          transcript: text,
          voice: { mode: "id", id: cartesiaVoice },
          language: languageId,
          output_format: {
            container: "mp3",
            bit_rate: 128000,
            sample_rate: 44100,
          },
        }),
      });
      if (cartRes.ok) {
        const buf = await cartRes.arrayBuffer();
        return new NextResponse(buf, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
          },
        });
      }
    }

    // Fast Path 2: Fish Audio (~250-400ms, $0 idle)
    const fishKey = process.env.FISH_API_KEY;
    const fishVoice = process.env.FISH_VOICE_ID;
    if (fishKey && fishVoice) {
      const fishRes = await fetch("https://api.fish.audio/v1/tts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${fishKey}`,
          "Content-Type": "application/json",
          model: "s1",
        },
        body: JSON.stringify({
          text,
          reference_id: fishVoice,
          format: "mp3",
        }),
      });
      if (fishRes.ok) {
        const buf = await fishRes.arrayBuffer();
        return new NextResponse(buf, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
          },
        });
      }
    }

    // Fallback: ResembleAI Chatterbox Multilingual Space (free, slower)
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
              path: VOICE_REF_URL,
              url: VOICE_REF_URL,
              orig_name: "xavi_voice_14s.wav",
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
      return NextResponse.json(
        { error: "HF Space submit failed" },
        { status: 502 }
      );
    }

    const { event_id } = (await submitRes.json()) as { event_id?: string };
    if (!event_id) {
      return NextResponse.json(
        { error: "Missing event_id from HF Space" },
        { status: 502 }
      );
    }

    // 2. Poll SSE result stream for output audio URL
    const sseRes = await fetch(
      `${HF_SPACE_BASE}/gradio_api/call/generate_tts_audio/${event_id}`
    );
    if (!sseRes.ok) {
      return NextResponse.json(
        { error: "HF Space SSE failed" },
        { status: 502 }
      );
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
      return NextResponse.json(
        { error: "No audio URL returned" },
        { status: 502 }
      );
    }

    let validatedAudioUrl: URL;
    try {
      validatedAudioUrl = new URL(audioUrl);
      const expectedHost = new URL(HF_SPACE_BASE).hostname;
      if (
        validatedAudioUrl.protocol !== "https:" ||
        validatedAudioUrl.hostname !== expectedHost
      ) {
        return NextResponse.json(
          { error: "Invalid audio URL host" },
          { status: 502 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid audio URL" },
        { status: 502 }
      );
    }

    // 3. Fetch generated WAV and stream back to client
    const audioRes = await fetch(validatedAudioUrl.toString());
    if (!audioRes.ok) {
      return NextResponse.json(
        { error: "Failed to download generated audio" },
        { status: 502 }
      );
    }

    const arrayBuffer = await audioRes.arrayBuffer();
    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": audioRes.headers.get("content-type") || "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("/api/tts error:", error);
    return NextResponse.json({ error: "TTS error" }, { status: 500 });
  }
}
