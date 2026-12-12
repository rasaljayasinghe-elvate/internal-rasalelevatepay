import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { DEFAULT_REGION_ID } from "@/lib/regions";

type IngestRow = {
  email?: string;
  userId?: string;
  regionCode?: string;
  creatorCode?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  dubLinkId?: string;
  signupDate?: string;
  kycStatus?: string;
  firstDepositDate?: string;
  totalDepositedUsd?: string | number;
};

/**
 * Future webhook / API ingest for signups.
 * Secure with header: Authorization: Bearer $INGEST_API_KEY
 * or x-api-key: $INGEST_API_KEY
 */
export async function POST(req: Request) {
  if (!authorizeIngest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as
    | { rows?: IngestRow[]; row?: IngestRow }
    | IngestRow
    | null;

  const rows: IngestRow[] = Array.isArray((body as { rows?: IngestRow[] } | null)?.rows)
    ? ((body as { rows: IngestRow[] }).rows)
    : (body as { row?: IngestRow } | null)?.row
      ? [(body as { row: IngestRow }).row]
      : body && typeof body === "object" && !("rows" in body)
        ? [body as IngestRow]
        : [];

  if (rows.length === 0) {
    return NextResponse.json({ error: "Provide row or rows[]." }, { status: 400 });
  }

  const regions = await db.select().from(schema.regions);
  let upserted = 0;
  const unmatchedCreatorCodes: string[] = [];

  for (const row of rows) {
    const userId = (row.userId || row.email || "").trim();
    if (!userId) continue;

    const region =
      regions.find((r) => r.code === row.regionCode?.toUpperCase()) ??
      regions.find((r) => r.id === DEFAULT_REGION_ID) ??
      null;

    if (row.creatorCode) {
      const creator = await db.query.creators.findFirst({
        where: eq(schema.creators.creatorCode, row.creatorCode),
      });
      if (!creator) unmatchedCreatorCodes.push(row.creatorCode);
    }

    const fields = {
      email: row.email?.trim().toLowerCase() || null,
      regionId: region?.id ?? null,
      signupDate: row.signupDate ?? null,
      kycStatus: row.kycStatus ?? null,
      firstDepositDate: row.firstDepositDate ?? null,
      totalDepositedUsd:
        row.totalDepositedUsd != null ? String(row.totalDepositedUsd) : null,
      currency: "USD",
      utmSource: row.utmSource ?? null,
      utmMedium: row.utmMedium ?? null,
      utmCampaign: row.utmCampaign ?? null,
      creatorCode: row.creatorCode ?? null,
      dubLinkId: row.dubLinkId ?? null,
      snapshotDate: new Date().toISOString().slice(0, 10),
      updatedAt: new Date(),
    };

    await db
      .insert(schema.users)
      .values({ userId, ...fields })
      .onConflictDoUpdate({
        target: schema.users.userId,
        set: fields,
      });
    upserted++;
  }

  return NextResponse.json({ upserted, unmatchedCreatorCodes });
}

function authorizeIngest(req: Request): boolean {
  const key = process.env.INGEST_API_KEY?.trim();
  if (!key) return false;
  const auth = req.headers.get("authorization");
  if (auth === `Bearer ${key}`) return true;
  return req.headers.get("x-api-key") === key;
}
