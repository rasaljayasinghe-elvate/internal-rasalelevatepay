import { and, desc, eq } from "drizzle-orm";
import { DataError } from "@/components/DataError";
import { Badge } from "@/components/fields";
import { DECISION_LABEL, DECISION_STYLE, formatCount, formatPct, formatUsd, PLATFORM_LABEL } from "@/lib/campaigns";
import { databaseErrorMessage, db, schema } from "@/lib/db";
import { apifyConfig, apifySetupBannerVars, DISCOVERY_NICHES } from "@/lib/apify";
import { getSelectedRegionId, listRegions, regionFilterId } from "@/lib/regions";
import DiscoveryControls from "./DiscoveryControls";
import ReviewActions from "./ReviewActions";

export const dynamic = "force-dynamic";

export default async function DiscoveryPage({
  searchParams,
}: {
  searchParams: Promise<{ platform?: string; recommendation?: string; status?: string }>;
}) {
  const params = await searchParams;
  const apify = apifyConfig();
  const selected = await getSelectedRegionId();
  const regionId = regionFilterId(selected);
  const regions = await listRegions();

  let candidates: (typeof schema.creatorCandidates.$inferSelect)[] = [];
  let loadError: string | null = null;

  try {
    const filters = [];
    if (regionId) filters.push(eq(schema.creatorCandidates.regionId, regionId));
    if (params.platform) {
      filters.push(
        eq(
          schema.creatorCandidates.platform,
          params.platform as "instagram" | "tiktok" | "youtube" | "facebook",
        ),
      );
    }
    if (params.recommendation) {
      filters.push(
        eq(
          schema.creatorCandidates.recommendation,
          params.recommendation as "buy_now" | "test" | "rescope" | "hold" | "skipped",
        ),
      );
    }
    if (params.status) {
      filters.push(
        eq(
          schema.creatorCandidates.status,
          params.status as "discovered" | "scored" | "shortlisted" | "rejected" | "briefed",
        ),
      );
    }

    candidates = await db
      .select()
      .from(schema.creatorCandidates)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(schema.creatorCandidates.discoveredAt))
      .limit(100);
  } catch (err) {
    loadError = databaseErrorMessage(err);
  }

  const regionCode = (id: string | null) => regions.find((r) => r.id === id)?.code ?? "—";

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-neutral-500">
            Creator Discovery
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Review queue</h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-600">
            Apify finds candidates by region and niche; AI scores them. Humans approve, reject, or
            draft a localized brief — never auto-send outreach or spend.
          </p>
        </div>
        <DiscoveryControls disabled={!apify.configured} niches={DISCOVERY_NICHES} />
      </div>

      {!apify.configured && (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-950">Apify not configured</h2>
          <p className="mt-1 text-sm text-amber-900">Set these env vars to run discovery:</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-amber-950">
            {apifySetupBannerVars().map((v) => (
              <li key={v}>
                <code>{v}</code>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form className="mt-5 flex flex-wrap gap-2 text-sm">
        <select
          name="platform"
          defaultValue={params.platform ?? ""}
          className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5"
        >
          <option value="">All platforms</option>
          {Object.entries(PLATFORM_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          name="recommendation"
          defaultValue={params.recommendation ?? ""}
          className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5"
        >
          <option value="">All recommendations</option>
          {Object.entries(DECISION_LABEL)
            .filter(([k]) => k !== "skipped")
            .map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
        </select>
        <select
          name="status"
          defaultValue={params.status ?? ""}
          className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5"
        >
          <option value="">All statuses</option>
          <option value="discovered">Discovered</option>
          <option value="scored">Scored</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="rejected">Rejected</option>
          <option value="briefed">Briefed</option>
        </select>
        <button
          type="submit"
          className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 font-medium hover:border-brand"
        >
          Filter
        </button>
      </form>

      {loadError && (
        <div className="mt-6">
          <DataError message={loadError} />
        </div>
      )}

      <div className="mt-6 space-y-4">
        {candidates.length === 0 && !loadError && (
          <p className="rounded-2xl border border-neutral-200 bg-white p-6 text-sm text-neutral-600">
            No candidates in this filter. Run discovery for the selected region, or widen filters.
          </p>
        )}
        {candidates.map((c) => (
          <article
            key={c.id}
            className="rounded-2xl border border-neutral-200 bg-white p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">
                    {c.profileUrl ? (
                      <a href={c.profileUrl} target="_blank" rel="noreferrer" className="hover:text-brand">
                        @{c.handle}
                      </a>
                    ) : (
                      `@${c.handle}`
                    )}
                  </h2>
                  <Badge className="bg-neutral-100 text-neutral-700">
                    {PLATFORM_LABEL[c.platform] ?? c.platform}
                  </Badge>
                  <Badge className="bg-neutral-100 text-neutral-700">{regionCode(c.regionId)}</Badge>
                  <Badge className="bg-brand-50 text-brand">{c.status}</Badge>
                  {c.recommendation && (
                    <Badge className={DECISION_STYLE[c.recommendation]}>
                      {DECISION_LABEL[c.recommendation]}
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-sm text-neutral-600">
                  {c.displayName ?? "—"}
                  {c.language ? ` · ${c.language}` : ""}
                </p>
              </div>
              <ReviewActions candidateId={c.id} status={c.status} />
            </div>

            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
              <Stat label="Followers" value={formatCount(c.followers)} />
              <Stat label="Median views" value={formatCount(c.medianViews12)} />
              <Stat label="Engagement" value={formatPct(c.engagementRate)} />
              <Stat label="Est. CPA" value={formatUsd(c.estimatedCpaUsd)} />
            </div>

            {c.reasoning && (
              <p className="mt-3 border-l-2 border-brand pl-3 text-sm text-neutral-700">{c.reasoning}</p>
            )}
            {c.briefDraft && (
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl bg-neutral-50 p-3 text-xs text-neutral-700">
                {c.briefDraft}
              </pre>
            )}
            {c.bio && <p className="mt-3 text-sm text-neutral-500 line-clamp-2">{c.bio}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-neutral-50 px-3 py-2">
      <div className="text-xs uppercase tracking-wide text-neutral-500">{label}</div>
      <div className="mt-0.5 font-medium tabular-nums">{value}</div>
    </div>
  );
}
