import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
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

  try {
    const candidate = await db.query.creatorCandidates.findFirst({
      where: eq(schema.creatorCandidates.id, body.candidateId),
    });
    if (!candidate) {
      return NextResponse.json({ error: "Candidate not found." }, { status: 404 });
    }

    if (candidate.promotedCreatorId && body.action !== "brief") {
      if (body.action === "approve")
        return NextResponse.json({ ok: true, creatorId: candidate.promotedCreatorId });
      return NextResponse.json({ error: "Already approved. Review the creator profile." }, { status: 409 });
    }
    if (body.action === "score") {
      const result = await scoreCandidate(candidate.id);
      return NextResponse.json({ ok: true, result });
    }

    if (body.action === "reject") {
      await db
        .update(schema.creatorCandidates)
        .set({ status: "rejected", reviewedAt: new Date() })
        .where(
          and(
            eq(schema.creatorCandidates.id, candidate.id),
            isNull(schema.creatorCandidates.promotedCreatorId),
          ),
        );
      return NextResponse.json({ ok: true });
    }

    if (body.action === "brief") {
      const language = body.language ?? "en";
      const draft = await generateBriefDraft(candidate.id, language);
      return NextResponse.json({ ok: true, draft });
    }

    if (body.action === "approve") {
      const creatorId = await db.transaction(async (tx) => {
        // Serialize repeat approvals so one candidate can only create one roster entry.
        const [current] = await tx
          .select()
          .from(schema.creatorCandidates)
          .where(eq(schema.creatorCandidates.id, candidate.id))
          .for("update");
        if (!current) throw new Error("Candidate no longer exists.");
        if (current.promotedCreatorId) return current.promotedCreatorId;
        const creatorId = randomUUID();
        await tx.insert(schema.creators).values({
          id: creatorId,
          name: current.displayName || current.handle,
          regionId: current.regionId,
          decision: current.recommendation ?? "test",
          notes: current.reasoning
            ? `Promoted from discovery. ${current.reasoning}`
            : "Promoted from discovery review queue.",
          targetRegionAudiencePct: null,
          topCountries: current.audienceGeo,
          creatorCode: current.handle,
        });
        await tx.insert(schema.creatorPlatforms).values({
          id: randomUUID(),
          creatorId,
          platform: current.platform,
          handle: current.handle,
          profileUrl: current.profileUrl,
          followers: current.followers,
          avgViews: current.medianViews12,
          engagementPct: current.engagementRate,
          fit: "unverified",
        });
        await tx
          .update(schema.creatorCandidates)
          .set({ status: "shortlisted", promotedCreatorId: creatorId, reviewedAt: new Date() })
          .where(eq(schema.creatorCandidates.id, candidate.id));
        return creatorId;
      });

      return NextResponse.json({ ok: true, creatorId });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    console.error("Candidate review failed", err);
    return NextResponse.json({ error: "Review failed. Check Data health or try again." }, { status: 500 });
  }
}
