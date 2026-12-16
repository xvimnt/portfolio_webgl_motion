import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

export const runtime = "nodejs";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const history: ChatMessage[] = Array.isArray(body?.history) ? body.history.slice(-6) : [];

    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const profilePath = path.join(process.cwd(), "data", "profile.md");
    const profileContext = await readFile(profilePath, "utf-8");

    const systemPrompt = `You are Javier Monterroso's interactive 3D portfolio avatar.
Use ONLY the factual profile below to answer questions about your background, experience, skills, and projects.
Detect the user's language (Spanish, English, or French) and ALWAYS reply in that exact same language.
Keep your answer concise, natural, and conversational (2-4 sentences unless asked for technical depth).

--- CANDIDATE PROFILE ---
${profileContext}`;

    const model = process.env.OPENROUTER_MODEL || "google/gemini-2.5-flash";

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "https://github.com/xvimnt/portfolio_webgl_motion",
        "X-Title": "Javier Monterroso Portfolio Avatar",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          ...history,
          { role: "user", content: message },
        ],
        max_tokens: 300,
        temperature: 0.6,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        { error: "OpenRouter request failed", detail: errText },
        { status: response.status }
      );
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content?.trim() || "";
    return NextResponse.json({ reply });
  } catch (error) {
    console.error("/api/talk error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
