import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { callModelJson } from "@/lib/llm";

const recommendationEnum = z.enum(["buy_now", "test", "rescope", "hold"]);

const vettingSchema = z.object({
  recommendation: recommendationEnum,
  fitScore: z.number().min(0).max(100),
  audienceQualityScore: z.number().min(0).max(100),
  estimatedSignupsLow: z.number().int().nonnegative(),
  estimatedSignupsHigh: z.number().int().nonnegative(),
  estimatedCpaUsd: z.number().nonnegative(),
  reasoning: z.string().min(1),
});

export type VettingResult = z.infer<typeof vettingSchema>;

export async function scoreCandidate(candidateId: string): Promise<VettingResult> {
  const candidate = await db.query.creatorCandidates.findFirst({
    where: eq(schema.creatorCandidates.id, candidateId),
    with: { region: true },
  });
  if (!candidate) throw new Error("Candidate not found.");

  const prompt = `You are vetting influencer/creator candidates for Elevate Pay — a fintech that gives freelancers and remote workers in emerging markets USD accounts to receive international payments.

Region: ${candidate.region?.name ?? "unknown"} (${candidate.region?.code ?? "?"})
Platform: ${candidate.platform}
Handle: @${candidate.handle}
Display name: ${candidate.displayName ?? "—"}
Bio: ${candidate.bio ?? "—"}
Language: ${candidate.language ?? "—"}
Followers: ${candidate.followers ?? "—"}
Median views (last ~12 posts): ${candidate.medianViews12 ?? "—"}
Engagement rate %: ${candidate.engagementRate ?? "—"}
Breakout score: ${candidate.breakoutScore ?? "—"}
Consistency score: ${candidate.consistencyScore ?? "—"}
Audience geo: ${JSON.stringify(candidate.audienceGeo ?? [])}
Niche keywords: ${JSON.stringify(candidate.nicheKeywords ?? [])}

Score this creator for a paid Elevate Pay campaign. Prefer creators whose audience is freelancers, remote workers, software developers, digital nomads, or people earning in USD via Upwork/Fiverr. Penalise entertainment-only or wrong-geo audiences.

Return ONLY JSON with keys:
recommendation ("buy_now" | "test" | "rescope" | "hold"),
fitScore (0-100),
audienceQualityScore (0-100),
estimatedSignupsLow (int),
estimatedSignupsHigh (int),
estimatedCpaUsd (number),
reasoning (short paragraph).`;

  const raw = await callModelJson(prompt);
  const parsed = vettingSchema.parse(raw);

  await db
    .update(schema.creatorCandidates)
    .set({
      status: "scored",
      recommendation: parsed.recommendation,
      fitScore: String(parsed.fitScore),
      audienceQualityScore: String(parsed.audienceQualityScore),
      estimatedSignupsLow: parsed.estimatedSignupsLow,
      estimatedSignupsHigh: parsed.estimatedSignupsHigh,
      estimatedCpaUsd: String(parsed.estimatedCpaUsd),
      reasoning: parsed.reasoning,
      scoredAt: new Date(),
    })
    .where(eq(schema.creatorCandidates.id, candidateId));

  return parsed;
}

export async function generateBriefDraft(
  candidateId: string,
  language: "en" | "si" | "es" | "pt",
): Promise<string> {
  const candidate = await db.query.creatorCandidates.findFirst({
    where: eq(schema.creatorCandidates.id, candidateId),
    with: { region: true },
  });
  if (!candidate) throw new Error("Candidate not found.");

  const langLabel =
    language === "si"
      ? "Sinhala"
      : language === "es"
        ? "Spanish"
        : language === "pt"
          ? "Portuguese"
          : "English";

  const prompt = `Write a short creator brief draft for Elevate Pay in ${langLabel}.

Creator: @${candidate.handle} on ${candidate.platform}
Region: ${candidate.region?.name ?? "—"}
Product: Elevate Pay helps freelancers get a USD account and receive international payments.

Include: goal, key message, required deliverable, CTA, and compliance note (no guaranteed earnings claims).
Return plain text only — not JSON. This is a DRAFT for a human to edit; do not send outreach.`;

  const { callModelText } = await import("@/lib/llm");
  const draft = await callModelText(prompt);

  await db
    .update(schema.creatorCandidates)
    .set({
      briefDraft: draft,
      briefLanguage: language,
      status: candidate.status === "rejected" ? candidate.status : "briefed",
    })
    .where(eq(schema.creatorCandidates.id, candidateId));

  return draft;
}
