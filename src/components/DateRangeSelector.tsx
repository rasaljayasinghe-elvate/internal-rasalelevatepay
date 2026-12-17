import Link from "next/link";
import { DATE_RANGE_OPTIONS, type DateRangeKey } from "@/lib/date-range";

export function DateRangeSelector({
  selected,
  rank,
}: {
  selected: DateRangeKey;
  rank?: string;
}) {
  return (
    <div className="flex rounded-lg bg-canvas p-1 text-xs font-medium">
      {DATE_RANGE_OPTIONS.map((option) => {
        const params = new URLSearchParams();
        if (option.key !== "30d") params.set("range", option.key);
        if (rank === "funded") params.set("rank", "funded");
        const href = params.size ? `/?${params}` : "/";
        return (
          <Link
            key={option.key}
            scroll={false}
            aria-current={option.key === selected ? "true" : undefined}
            className={`rounded-md px-3 py-2 ${
              option.key === selected ? "bg-white text-brand shadow-xs" : "text-neutral-600"
            }`}
            href={href}
          >
            {option.label}
          </Link>
        );
      })}
    </div>
  );
}
