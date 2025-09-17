// src/app/api/generate/route.ts
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import OpenAI from "openai";

export const dynamic = "force-dynamic"; // ensure per-request eval in dev

const STYLE_PROMPTS: Record<string, string> = {
  professional:
    "Tone: professional, confident, clear. No clichés. Balanced enthusiasm.",
  luxury:
    "Tone: high-end magazine editorial; refined, evocative, and aspirational. Highlight craftsmanship, materials, and exclusivity.",
  playful:
    "Tone: friendly, warm, lightly witty. Use vivid sensory details and approachable language.",
  social_punchy:
    "Tone: short, high-impact, made for Instagram/TikTok. Front-load hooks. Keep sentences tight.",
  investor:
    "Tone: analytical and opportunity-focused. Emphasize ROI angles, neighborhood comps, potential rent, and long-term value (without making guarantees).",
};

async function makeSupabaseServer() {
  // ⬅ IMPORTANT: await cookies() in Next 15
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          cookieStore.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          cookieStore.set({ name, value: "", ...options, expires: new Date(0) });
        },
      },
    }
  );
}

export async function POST(req: NextRequest) {
  try {
    const { address, beds, baths, sqft, features, style = "professional" } =
      await req.json();

    // 1) Auth via server-bound Supabase client (RLS aware)
    const supabase = await makeSupabaseServer(); // ⬅ IMPORTANT: await the helper
    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();

    if (!user || userErr) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // 2) OpenAI: generate payload
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const styleDirective = STYLE_PROMPTS[style] ?? STYLE_PROMPTS.professional;

    const prompt = `
You are a world-class real estate copywriter. Your goal is to make each property unforgettable.
Write marketing copy that makes even ordinary features feel exciting and valuable.

${styleDirective}

Rules:
- Do NOT use generic clichés like "beautiful," "spacious," or "must-see."
- Use fresh, surprising imagery and sensory language.
- Sell the lifestyle and emotional benefit, not just the square footage.
- Keep it fair-housing compliant (avoid references to protected classes).
- Vary your phrasing — no two properties should feel the same.
- Infuse subtle persuasion (why this home is a rare opportunity).
- Return structured JSON only:

{
  "listing_description": "...",
  "social_captions": ["...", "...", "..."],
  "email": {
    "subject": "...",
    "body": "..."
  }
}

Property details:
- Address: ${address}
- Bedrooms: ${beds}
- Bathrooms: ${baths}
- Size: ${sqft} sqft
- Features: ${features || "N/A"}
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.85,
    });

    // 3) Parse result safely into the shape your UI expects
    const content = completion.choices[0]?.message?.content || "";
    let payload: {
      listing_description: string;
      social_captions: string[];
      email: { subject: string; body: string };
    } = {
      listing_description: content,
      social_captions: [],
      email: { subject: "", body: "" },
    };

    try {
      const parsed = JSON.parse(content);
      if (parsed?.listing_description && parsed?.email) {
        payload = parsed;
      }
    } catch {
      // keep fallback if JSON.parse fails
    }

    // 4) Insert into DB (RLS: only the owner can insert/read)
    const { error: insertErr } = await supabase.from("generated_assets").insert({
      user_id: user.id,
      address,
      style,
      listing_description: payload.listing_description,
      social_captions: payload.social_captions,
      email_subject: payload.email?.subject ?? "",
      email_body: payload.email?.body ?? "",
    });

    if (insertErr) {
      console.error("[/api/generate] Insert error:", insertErr.message);
      // still return payload so the UI can display results
    }

    // 5) Return the payload (your Dashboard expects this shape)
    return NextResponse.json(payload, { status: 200 });
  } catch (err: any) {
    console.error("[/api/generate] ERROR:", err?.message || err);
    return NextResponse.json(
      { error: "Generation failed", detail: String(err?.message || err) },
      { status: 500 }
    );
  }
}
