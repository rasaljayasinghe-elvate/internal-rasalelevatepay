import Link from "next/link";
import { and, count, sql } from "drizzle-orm";
import { getSessionUser } from "@/auth";
import { DataError } from "@/components/DataError";
import { Bars, Panel, ReportHeader } from "@/components/Reporting";
import {
  formatCount,
  formatPct,
  formatUsd,
  PLATFORM_LABEL,
} from "@/lib/campaigns";
import { databaseErrorMessage, db, schema } from "@/lib/db";
import { metaConfig } from "@/lib/meta";
import { scopeRegion } from "@/lib/region-overview";
import { getSelectedRegionId, listRegions } from "@/lib/regions";
import ContentSyncButton from "./ContentSyncButton";
import { WeeklyChart } from "./WeeklyChart";

export const dynamic = "force-dynamic";

const p = schema.contentPosts;
const sorts = {
  Latest: p.postedAt,
  Views: p.views,
  Reach: p.reach,
  Engagement: p.engagementRate,
  Spend: p.adSpendUsd,
};
const pageSize = 30;

async function loadContent(
  selected: string,
  days: number,
  sort: keyof typeof sorts,
  page: number,
) {
  const where = and(
    scopeRegion(p.regionId, selected),
    days
      ? sql`${p.postedAt} >= (now() at time zone 'UTC')::date - ${days - 1}::int and ${p.postedAt} <= now() at time zone 'UTC'`
      : undefined,
  );
  const week = sql<string>`to_char(date_trunc('week',${p.postedAt}), 'YYYY-MM-DD')`;
  const format = sql<string>`coalesce(nullif(trim(${p.formatTag}),''), ${p.mediaType}, 'Untagged')`;
  const median = sql<
    number | null
  >`percentile_cont(0.5) within group (order by ${p.views})`;
  const [posts, weeks, formats, total] = await Promise.all([
    db.query.contentPosts.findMany({
      columns: { raw: false },
      where,
      orderBy: [sql`${sorts[sort]} desc nulls last`, p.id],
      limit: pageSize,
      offset: pageSize * (page - 1),
    }),
    db
      .select({ week, posts: count() })
      .from(p)
      .where(and(where, sql`${p.postedAt} is not null`))
      .groupBy(week)
      .orderBy(week),
    db
      .select({
        label: format,
        value: median,
        reported: count(p.views),
        total: count(),
      })
      .from(p)
      .where(where)
      .groupBy(format)
      .orderBy(sql`${median} desc nulls last`),
    db.$count(p, where),
  ]);
  return { posts, weeks, formats, total };
}

export default async function ContentPage({
  searchParams,
}: PageProps<"/content">) {
  const [query, user, selected, regions] = await Promise.all([
    searchParams,
    getSessionUser(),
    getSelectedRegionId(),
    listRegions(),
  ]);
  const sort =
    typeof query.sort === "string" && Object.hasOwn(sorts, query.sort)
      ? (query.sort as keyof typeof sorts)
      : "Latest";
  const days = [7, 30, 90].includes(Number(query.days))
    ? Number(query.days)
    : 0;
  const page = Math.max(
    1,
    Math.min(100000, Math.floor(Number(query.page)) || 1),
  );
  let data;
  try {
    data = await loadContent(selected, days, sort, page);
  } catch (error) {
    return <DataError message={databaseErrorMessage(error)} />;
  }
  const { posts, weeks, formats, total } = data;
  const url = (n: number) =>
    `/content?days=${days}&sort=${sort}&page=${n}#posts`;
  const undated = total - weeks.reduce((sum, w) => sum + w.posts, 0);
  return (
    <>
      <ReportHeader
        title="Content performance"
        note="Brand channels only · Filter by publication date, not when views were earned."
        action={
          user?.role === "operator" && selected !== "unassigned" && metaConfig().configured ? (
            <ContentSyncButton />
          ) : (
            <Link className="text-sm text-brand" href="/data-health">
              Check sources →
            </Link>
          )
        }
      />
      <div className="mb-5 flex flex-wrap gap-2">
        {[0, 7, 30, 90].map((n) => (
          <Link
            key={n}
            aria-current={n === days ? "true" : undefined}
            className={`rounded-lg px-3 py-2 text-sm font-medium ${days === n ? "bg-navy text-white" : "bg-white text-neutral-600"}`}
            href={`/content?sort=${sort}&days=${n}`}
          >
            {n ? `${n} days` : "All posts"}
          </Link>
        ))}
      </div>
      <div className="mb-5 grid gap-5 xl:grid-cols-2">
        <Panel
          title="Posts published by week"
          note={`Recorded weeks only · Mondays, UTC${undated ? ` · ${undated} undated posts omitted` : ""}`}
        >
          <WeeklyChart weeks={weeks} />
        </Panel>
        <Panel
          title="Median views by format"
          note="Cumulative views per post · Sample shows posts with views / all posts"
        >
          <div className="max-h-64 overflow-y-auto">
            <Bars
              rows={formats.map((f) => ({
                ...f,
                detail: `${f.reported}/${f.total} posts`,
              }))}
            />
          </div>
        </Panel>
      </div>
      <div id="posts" className="scroll-mt-24">
        <Panel
          title={`${total.toLocaleString("en-US")} posts`}
          action={
            <form className="flex gap-2 text-sm">
              <input type="hidden" name="days" value={days} />
              <select
                aria-label="Sort posts descending"
                defaultValue={sort}
                name="sort"
                className="rounded-lg border border-neutral-200 px-2 py-1"
              >
                {Object.keys(sorts).map((key) => (
                  <option key={key}>{key}</option>
                ))}
              </select>
              <button className="rounded-lg bg-brand-50 px-3 py-1 font-medium text-brand">
                Sort ↓
              </button>
            </form>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm tabular-nums">
              <thead>
                <tr>
                  {[
                    "Post",
                    "Market",
                    "Views",
                    "Reach",
                    "Engagement",
                    "Ad spend",
                    "Hook / format",
                  ].map((label) => (
                    <th
                      key={label}
                      className="p-3 text-xs whitespace-nowrap text-neutral-500 first:text-left"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {posts.map((post) => {
                  const title = post.caption || post.externalId || "Post";
                  return (
                    <tr key={post.id} className="border-t border-neutral-100">
                      <td className="min-w-60 p-3 text-left">
                        <div className="line-clamp-2 font-medium wrap-anywhere">
                          {post.permalink ? (
                            <a
                              href={post.permalink}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-brand"
                            >
                              {title}
                            </a>
                          ) : (
                            title
                          )}
                        </div>
                        <span className="text-xs text-neutral-500">
                          {post.postedAt?.toISOString().slice(0, 10) ??
                            "Undated"}{" "}
                          · {PLATFORM_LABEL[post.platform]} · {post.source}
                          {post.boosted ? " · boosted" : ""}
                        </span>
                      </td>
                      {[
                        regions.find((r) => r.id === post.regionId)?.code ??
                          "Unassigned",
                        formatCount(post.views),
                        formatCount(post.reach),
                        formatPct(post.engagementRate),
                        formatUsd(post.adSpendUsd),
                        [post.hookType, post.formatTag || post.mediaType]
                          .filter(Boolean)
                          .join(" / ") || "—",
                      ].map((v, i) => (
                        <td key={i} className="p-3">
                          {v}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!posts.length && (
            <p className="py-5 text-sm text-neutral-600">
              No posts on this page.{" "}
              <Link href="/content" className="text-brand">
                Reset filters
              </Link>
            </p>
          )}
          <div className="mt-4 flex justify-between text-sm text-brand">
            {page > 1 && <Link href={url(page - 1)}>← Previous</Link>}
            {page * pageSize < total && (
              <Link className="ml-auto" href={url(page + 1)}>
                Next →
              </Link>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}
