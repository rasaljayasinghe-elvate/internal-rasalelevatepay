import { formatUsd } from "@/lib/campaigns";
import type { MetaAdsTotals } from "@/lib/meta-ads";
import { Panel } from "./Reporting";

export function MetaAdsMetrics({
  ads,
  creatorSpend,
}: {
  ads: MetaAdsTotals;
  creatorSpend: number | null;
}) {
  const combined =
    ads.spend > 0 || creatorSpend != null
      ? (creatorSpend ?? 0) + ads.spend
      : null;

  return (
    <Panel
      title="Spend split"
      note={
        ads.error
          ? ads.error
          : ads.configured
            ? `Meta Ads · bloom account · ${ads.campaigns} campaigns · ${ads.days} days with delivery`
            : "Set META_ADS_ACCESS_TOKEN (or META_ACCESS_TOKEN) to load paid spend"
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Creator spend" value={formatUsd(creatorSpend)} />
        <Stat
          label="Meta Ads spend"
          value={ads.configured ? formatUsd(ads.spend || null) : "—"}
        />
        <Stat label="Combined spend" value={formatUsd(combined)} />
        <Stat
          label="Meta Ads results"
          value={
            ads.configured
              ? ads.results || ads.leads
                ? (ads.results || ads.leads).toLocaleString("en-US")
                : "0"
              : "—"
          }
        />
      </div>
      {ads.configured && (
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-neutral-600 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-neutral-500">Impressions</dt>
            <dd className="font-medium tabular-nums">
              {ads.impressions.toLocaleString("en-US")}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-500">Reach</dt>
            <dd className="font-medium tabular-nums">
              {ads.reach.toLocaleString("en-US")}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-500">Clicks</dt>
            <dd className="font-medium tabular-nums">
              {ads.clicks.toLocaleString("en-US")}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-500">Leads</dt>
            <dd className="font-medium tabular-nums">
              {ads.leads.toLocaleString("en-US")}
            </dd>
          </div>
        </dl>
      )}
    </Panel>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-canvas px-3 py-3">
      <div className="text-xs font-medium text-neutral-500">{label}</div>
      <div className="mt-1 text-xl font-semibold tracking-tight tabular-nums text-neutral-950">
        {value}
      </div>
    </div>
  );
}
