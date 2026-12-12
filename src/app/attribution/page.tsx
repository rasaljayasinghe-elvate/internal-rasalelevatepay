import { DataError } from "@/components/DataError";
import { formatCount, formatUsd } from "@/lib/campaigns";
import { databaseErrorMessage } from "@/lib/db";
import { dubConfig, dubSetupBannerVars, loadAttributionFunnel } from "@/lib/dub";
import { getSelectedRegionId, regionFilterId } from "@/lib/regions";
import AttributionSyncButton from "./AttributionSyncButton";

export const dynamic = "force-dynamic";

export default async function AttributionPage() {
  const dub = dubConfig();
  const selected = await getSelectedRegionId();
  const regionId = regionFilterId(selected);

  let rows: Awaited<ReturnType<typeof loadAttributionFunnel>> = [];
  let loadError: string | null = null;
  try {
    rows = await loadAttributionFunnel(regionId);
  } catch (err) {
    loadError = databaseErrorMessage(err);
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-neutral-500">
            Attribution &amp; Funnel
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Creator performance</h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-600">
            Clicks from Dub joined to campaign spend and Activity Sheet outcomes. Upload activity
            with creator codes / UTM to link signups, or POST to{" "}
            <code className="rounded bg-neutral-100 px-1">/api/ingest/signups</code>.
          </p>
        </div>
        <AttributionSyncButton disabled={!dub.configured} />
      </div>

      {!dub.configured && (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-950">Dub API not configured</h2>
          <p className="mt-1 text-sm text-amber-900">
            Funnel still shows manually entered clicks/signups. To sync Dub automatically, set:
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-amber-950">
            {dubSetupBannerVars().map((v) => (
              <li key={v}>
                <code>{v}</code>
              </li>
            ))}
          </ul>
        </div>
      )}

      {loadError && (
        <div className="mt-6">
          <DataError message={loadError} />
        </div>
      )}

      <section className="mt-6 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-medium">Creator</th>
              <th className="px-4 py-3 font-medium">Campaign</th>
              <th className="px-4 py-3 text-right font-medium">Spend USD</th>
              <th className="px-4 py-3 text-right font-medium">Clicks</th>
              <th className="px-4 py-3 text-right font-medium">Signups</th>
              <th className="px-4 py-3 text-right font-medium">KYC</th>
              <th className="px-4 py-3 text-right font-medium">1st deposit</th>
              <th className="px-4 py-3 text-right font-medium">CPA</th>
              <th className="px-4 py-3 text-right font-medium">Cost / funded</th>
              <th className="px-4 py-3 text-right font-medium">ROI</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.length === 0 && !loadError && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-neutral-600">
                  No campaign bookings yet. Add creators to a campaign to build the funnel table.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.bookingId} className="hover:bg-brand-50/40">
                <td className="px-4 py-3">
                  <div className="font-medium">{row.creatorName}</div>
                  <div className="text-xs text-neutral-500">{row.regionCode ?? "—"}</div>
                </td>
                <td className="px-4 py-3">{row.campaignName}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatUsd(row.spendUsd)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(row.clicks)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(row.signups)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(row.kycCompletions)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(row.firstDeposits)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatUsd(row.cpaUsd)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatUsd(row.costPerFundedUsd)}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {row.roi == null ? "—" : `${(row.roi * 100).toFixed(0)}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
