import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/auth";
import { db, schema } from "@/lib/db";
import { generateBriefDraft, scoreCandidate } from "@/lib/vetting";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "operator") {
    return NextResponse.json({ error: "Only operators can review candidates." }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    candidateId?: string;
    action?: "score" | "approve" | "reject" | "brief";
    language?: "en" | "si" | "es" | "pt";
  } | null;

  if (!body?.candidateId || !body.action) {
    return NextResponse.json({ error: "candidateId and action are required." }, { status: 400 });
  }

  const candidate = await db.query.creatorCandidates.findFirst({
    where: eq(schema.creatorCandidates.id, body.candidateId),
  });
  if (!candidate) {
    return NextResponse.json({ error: "Candidate not found." }, { status: 404 });
  }

  try {
    if (body.action === "score") {
      const result = await scoreCandidate(candidate.id);
      return NextResponse.json({ ok: true, result });
    }

    if (body.action === "reject") {
      await db
        .update(schema.creatorCandidates)
        .set({ status: "rejected", reviewedAt: new Date() })
        .where(eq(schema.creatorCandidates.id, candidate.id));
      return NextResponse.json({ ok: true });
    }

    if (body.action === "brief") {
      const language = body.language ?? "en";
      const draft = await generateBriefDraft(candidate.id, language);
      return NextResponse.json({ ok: true, draft });
    }

    if (body.action === "approve") {
      const creatorId = candidate.promotedCreatorId ?? randomUUID();
      if (!candidate.promotedCreatorId) {
        await db.insert(schema.creators).values({
          id: creatorId,
          name: candidate.displayName || candidate.handle,
          regionId: candidate.regionId,
          decision: candidate.recommendation ?? "test",
          notes: candidate.reasoning
            ? `Promoted from discovery. ${candidate.reasoning}`
            : "Promoted from discovery review queue.",
          targetRegionAudiencePct: null,
          topCountries: candidate.audienceGeo,
          creatorCode: candidate.handle,
        });
        await db.insert(schema.creatorPlatforms).values({
          id: randomUUID(),
          creatorId,
          platform: candidate.platform,
          handle: candidate.handle,
          profileUrl: candidate.profileUrl,
          followers: candidate.followers,
          avgViews: candidate.medianViews12,
          engagementPct: candidate.engagementRate,
          fit: "unverified",
        });
      }

      await db
        .update(schema.creatorCandidates)
        .set({
          status: "shortlisted",
          promotedCreatorId: creatorId,
          reviewedAt: new Date(),
        })
        .where(eq(schema.creatorCandidates.id, candidate.id));

      return NextResponse.json({ ok: true, creatorId });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
