import ActionForm from "@/components/ActionForm";
import { createCampaign } from "@/lib/campaign-actions";
import { getSessionUser } from "@/auth";
import { redirect } from "next/navigation";
import { getSelectedRegionId, listRegions } from "@/lib/regions";
import { CampaignFields } from "../CampaignFields";

export const dynamic = "force-dynamic";

export default async function NewCampaignPage({
  searchParams,
}: {
  searchParams: Promise<{ creator?: string }>;
}) {
  if ((await getSessionUser())?.role !== "operator") redirect("/campaigns");
  const [regions, selected] = await Promise.all([listRegions(), getSelectedRegionId()]);
  const { creator } = await searchParams;
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">New campaign</h1>
      <p className="mt-1 text-sm text-neutral-600">
        Creators, agreed rates and posts are added on the campaign page.
      </p>
      <ActionForm
        action={createCampaign}
        submitLabel="Create campaign"
        className="mt-6 rounded-xl border border-neutral-200 bg-white p-4"
      >
        {creator && <input name="creator" type="hidden" value={creator} />}
        <CampaignFields regions={regions} defaultRegion={regions.find((r) => r.id === selected)?.id} />
      </ActionForm>
    </div>
  );
}
