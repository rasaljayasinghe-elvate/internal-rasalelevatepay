import Link from "next/link";
import { DataError } from "@/components/DataError";
import { databaseErrorMessage } from "@/lib/db";
import { buildWeeklyDigest, digestToMarkdown } from "@/lib/digest";
import DigestEditor from "./DigestEditor";

export const dynamic = "force-dynamic";


export default async function DigestPage() {
  let digest;
  try {
    digest = await buildWeeklyDigest();
  } catch (err) {
    return <div><h1 className="mb-4 text-2xl font-bold">Weekly digest</h1><DataError message={databaseErrorMessage(err)} /></div>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Weekly digest</h1>
      <p className="mt-1 text-sm text-neutral-600">
        {digest.periodStart} to {digest.periodEnd} UTC ·{" "}
        <Link className="text-brand" href="/calls?queue=published&period=digest#records">
          {digest.callsHeld} published {digest.callsHeld === 1 ? "call" : "calls"}
        </Link> · Approved issues only
      </p>
      <Link href="/engineering" className="text-sm text-brand">All engineering issues</Link>
      {digest.callsHeld
        ? <DigestEditor initialMarkdown={digestToMarkdown(digest)} />
        : <p className="mt-4 text-sm">No published calls in this period. <Link href="/calls" className="text-brand">View all calls</Link></p>}
    </div>
  );
}
