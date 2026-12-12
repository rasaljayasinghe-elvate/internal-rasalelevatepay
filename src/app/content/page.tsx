import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { DataError } from "@/components/DataError";
import { Badge } from "@/components/fields";
import { formatCount, formatPct, formatUsd, PLATFORM_LABEL } from "@/lib/campaigns";
import { databaseErrorMessage, db, schema } from "@/lib/db";
import { metricoolConfig } from "@/lib/metricool";
import { metaConfig, metaSetupBannerVars } from "@/lib/meta";
import {
  getSelectedRegionId,
  listRegions,
  regionFilterId,
  REGION_STATUS_LABEL,
} from "@/lib/regions";
import ContentSyncButton from "./ContentSyncButton";

export const dynamic = "force-dynamic";

export default async function ContentPage() {
  const meta = metaConfig();
  const metricool = metricoolConfig();
  const selected = await getSelectedRegionId();
  const regionId = regionFilterId(selected);

  let posts: (typeof schema.contentPosts.$inferSelect)[] = [];
  const regions = await listRegions();
  let loadError: string | null = null;

  try {
    posts = regionId
      ? await db
          .select()
          .from(schema.contentPosts)
          .where(eq(schema.contentPosts.regionId, regionId))
          .orderBy(desc(schema.contentPosts.postedAt))
          .limit(100)
      : await db
          .select()
          .from(schema.contentPosts)
          .orderBy(desc(schema.contentPosts.postedAt))
          .limit(100);
  } catch (err) {
    loadError = databaseErrorMessage(err);
  }

  const regionName = (id: string | null) =>
    regions.find((r) => r.id === id)?.code ?? "—";

  const byHook = rankTags(posts.map((p) => p.hookType));
  const byFormat = rankTags(posts.map((p) => p.formatTag));

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-neutral-500">
            Content Intelligence
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Brand posts &amp; Reels</h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-600">
            Elevate Pay Instagram and Facebook content per region via Meta Graph API, cached in
            Postgres. Metricool remains available as a campaign-level fallback.
          </p>
        </div>
        <ContentSyncButton disabled={!meta.configured} />
      </div>

      {!meta.configured && (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-950">Meta Graph API not configured</h2>
          <p className="mt-1 text-sm text-amber-900">
            Add these environment variables, then set each region&apos;s Meta account IDs (seed or
            SQL). The page stays usable; sync will no-op until credentials exist.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-amber-950">
            {metaSetupBannerVars().map((v) => (
              <li key={v}>
                <code>{v}</code>
              </li>
            ))}
          </ul>
          {metricool.configured ? (
            <p className="mt-3 text-sm text-amber-900">
              Metricool is connected — open a{" "}
              <Link href="/campaigns" className="font-medium underline">
                campaign
              </Link>{" "}
              to pull brand totals as a fallback.
            </p>
          ) : (
            <p className="mt-3 text-sm text-amber-900">
              Metricool fallback also needs <code>METRICOOL_TOKEN</code> and{" "}
              <code>METRICOOL_USER_ID</code>.
            </p>
          )}
        </div>
      )}

      {loadError && (
        <div className="mt-6">
          <DataError message={loadError} />
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <RankCard title="Winning hooks" rows={byHook} />
        <RankCard title="Winning formats" rows={byFormat} />
      </div>

      <section className="mt-6 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-medium">Post</th>
              <th className="px-4 py-3 font-medium">Region</th>
              <th className="px-4 py-3 font-medium">Platform</th>
              <th className="px-4 py-3 text-right font-medium">Views</th>
              <th className="px-4 py-3 text-right font-medium">Reach</th>
              <th className="px-4 py-3 text-right font-medium">Eng. rate</th>
              <th className="px-4 py-3 text-right font-medium">Ad spend</th>
              <th className="px-4 py-3 font-medium">Hook / format</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {posts.length === 0 && !loadError && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-neutral-600">
                  No cached posts yet
                  {meta.configured ? " — run Sync from Meta." : "."}
                </td>
              </tr>
            )}
            {posts.map((post) => (
              <tr key={post.id} className="align-top hover:bg-brand-50/40">
                <td className="max-w-xs px-4 py-3">
                  <div className="line-clamp-2 font-medium">
                    {post.permalink ? (
                      <a href={post.permalink} target="_blank" rel="noreferrer" className="hover:text-brand">
                        {post.caption || post.externalId || "Post"}
                      </a>
                    ) : (
                      post.caption || post.externalId || "Post"
                    )}
                  </div>
                  <div className="mt-1 text-xs text-neutral-500">
                    {post.source} · {post.mediaType ?? "—"}
                    {post.boosted ? " · boosted" : ""}
                  </div>
                </td>
                <td className="px-4 py-3">{regionName(post.regionId)}</td>
                <td className="px-4 py-3">{PLATFORM_LABEL[post.platform] ?? post.platform}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(post.views)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(post.reach)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatPct(post.engagementRate)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatUsd(post.adSpendUsd)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {post.hookType && <Badge className="bg-brand-50 text-brand">{post.hookType}</Badge>}
                    {post.formatTag && (
                      <Badge className="bg-neutral-100 text-neutral-700">{post.formatTag}</Badge>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="mt-4 text-xs text-neutral-500">
        Regions:{" "}
        {regions.map((r) => `${r.code} (${REGION_STATUS_LABEL[r.status]})`).join(" · ")}
      </p>
    </div>
  );
}

function rankTags(values: (string | null)[]) {
  const counts = new Map<string, number>();
  for (const v of values) {
    if (!v) continue;
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, count]) => ({ label, count }));
}

function RankCard({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5">
      <h2 className="font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-600">Not enough tagged posts yet.</p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {rows.map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3">
              <span>{row.label}</span>
              <span className="tabular-nums text-neutral-500">{row.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
