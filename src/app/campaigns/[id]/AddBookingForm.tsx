"use client";

import { useActionState, useState } from "react";
import { Field, INPUT_CLASS } from "@/components/fields";
import { addBooking } from "@/lib/campaign-actions";
import Link from "next/link";
import { DECISION_LABEL, formatUsd } from "@/lib/campaigns";

type Option = {
  id: string;
  name: string;
  decision: string;
  region: string;
  currency: string;
  rates: {
    id: string;
    label: string;
    amountLocal: string | null;
    amountUsd: string | null;
    currency: string;
    includes: string | null;
  }[];
};

export default function AddBookingForm({
  campaignId,
  creators,
  initialCreator,
}: {
  campaignId: string;
  creators: Option[];
  initialCreator?: string;
}) {
  const [state, formAction, pending] = useActionState(addBooking, null);
  const [creatorId, setCreatorId] = useState(initialCreator ?? "");
  const [rateId, setRateId] = useState("");
  const creator = creators.find((c) => c.id === creatorId);
  const rates = creator?.rates ?? [];
  const rate = rates.find((r) => r.id === rateId);

  if (creators.length === 0) {
    return (
      <p className="text-sm text-neutral-600">
        No more creators available in this selection.{" "}
        <Link href="/creators" className="text-brand">
          View roster →
        </Link>
      </p>
    );
  }

  return (
    <form action={formAction}>
      <input type="hidden" name="campaignId" value={campaignId} />
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Creator">
          <select
            name="creatorId"
            required
            value={creator?.id ?? ""}
            onChange={(e) => {
              setCreatorId(e.target.value);
              setRateId("");
            }}
            className={INPUT_CLASS}
          >
            <option value="">Choose a creator</option>
            {creators.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.region} ({DECISION_LABEL[c.decision]})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Package" className="sm:col-span-2">
          <select
            name="rateId"
            value={rate?.id ?? ""}
            onChange={(e) => setRateId(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">No package</option>
            {rates.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label} {r.amountLocal != null && `· ${r.currency} ${r.amountLocal}`}{" "}
                {r.amountUsd != null && `· ${formatUsd(r.amountUsd)}`}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Currency">
          <input
            key={`${creatorId}-${rateId}`}
            name="currency"
            required
            readOnly={!!rate}
            defaultValue={rate?.currency ?? creator?.currency ?? "USD"}
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Agreed local">
          <input
            key={`${creatorId}-${rateId}`}
            name="agreedLocal"
            inputMode="decimal"
            className={INPUT_CLASS}
          />
        </Field>
        <Field label="Agreed USD">
          <input
            key={`${creatorId}-${rateId}`}
            name="agreedUsd"
            inputMode="decimal"
            className={INPUT_CLASS}
          />
        </Field>
      </div>
      {creator && (
        <p className="mt-2 text-sm text-neutral-600">
          {rate?.includes}{" "}
          {rate && "Leave both amounts blank to use the package price. Entering either replaces the quote. "}
          <Link href={`/creators/${creator.id}#packages`} className="text-brand">
            Review or add packages →
          </Link>
        </p>
      )}
      <div className="mt-3 flex items-center gap-3">
        <button
          type="submit"
          disabled={pending || !creator}
          className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
        >
          {pending ? "Adding…" : "Add to campaign"}
        </button>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      </div>
    </form>
  );
}
