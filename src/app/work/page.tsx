import Link from "next/link";
import { DataError } from "@/components/DataError";
import { Panel, ReportHeader } from "@/components/Reporting";
import { databaseErrorMessage } from "@/lib/db";
import { loadRegionOverview, overdue } from "@/lib/region-overview";
import { getSelectedRegionId } from "@/lib/regions";

export default async function WorkPage() {
  const selected = await getSelectedRegionId();
  let tasks;
  try {
    tasks = overdue((await loadRegionOverview(selected)).rows);
  } catch (error) {
    return <DataError message={databaseErrorMessage(error)} />;
  }
  return (
    <>
      <ReportHeader
        title="Overdue deliverables"
        note="Planned posts due before today (UTC), oldest first."
        action={
          <Link className="text-sm text-brand" href="/">
            Back to overview
          </Link>
        }
      />
      <Panel title={`${tasks.length} overdue`}>
        <ul className="divide-y divide-neutral-100">
          {tasks.map(({ booking: b, id, due, task }) => (
            <li key={id}>
              <Link
                href={b.href}
                className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm hover:text-brand"
              >
                <div>
                  <strong>{b.creatorName}</strong> · {task}
                  <p className="text-neutral-500">
                    {b.campaignName} · {b.market}
                  </p>
                </div>
                <time dateTime={due} className="text-amber-800">
                  Due {due} →
                </time>
              </Link>
            </li>
          ))}
        </ul>
        {!tasks.length && (
          <p className="text-sm text-neutral-500">
            No outstanding posts past their due date.
          </p>
        )}
      </Panel>
    </>
  );
}
