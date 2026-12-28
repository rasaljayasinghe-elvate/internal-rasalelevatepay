"use client";

import { guestInitials } from "@/lib/checkin/photo";

const PALETTE = [
  "bg-[#3536FD]",
  "bg-emerald-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-cyan-700",
  "bg-violet-600",
];

function colorFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length]!;
}

export default function GuestAvatar({
  name,
  photoUrl,
  size = "md",
  ring = false,
  className = "",
}: {
  name: string;
  photoUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  ring?: boolean;
  className?: string;
}) {
  const dims =
    size === "sm"
      ? "size-10 text-sm"
      : size === "lg"
        ? "size-24 text-3xl"
        : size === "xl"
          ? "size-36 text-4xl sm:size-40"
          : "size-16 text-xl";

  const ringCls = ring
    ? "ring-4 ring-emerald-400/90 ring-offset-2 ring-offset-[#0a0a1f]"
    : "";

  if (photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- data URIs + arbitrary https guest thumbs
      <img
        src={photoUrl}
        alt=""
        className={`${dims} shrink-0 rounded-2xl object-cover ${ringCls} ${className}`}
      />
    );
  }

  return (
    <div
      aria-hidden
      className={`${dims} ${colorFor(name)} flex shrink-0 items-center justify-center rounded-2xl font-bold tracking-wide text-white ${ringCls} ${className}`}
    >
      {guestInitials(name)}
    </div>
  );
}
