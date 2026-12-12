"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview", operatorOnly: false, exact: true },
  { href: "/content", label: "Content", operatorOnly: false },
  { href: "/attribution", label: "Attribution", operatorOnly: false },
  { href: "/discovery", label: "Discovery", operatorOnly: false },
  { href: "/creators", label: "Creators", operatorOnly: false },
  { href: "/campaigns", label: "Campaigns", operatorOnly: false },
  { href: "/calls", label: "Call Insights", operatorOnly: false },
  { href: "/calls/new", label: "New call", operatorOnly: true },
  { href: "/digest", label: "Digest", operatorOnly: false },
  { href: "/engineering", label: "Engineering", operatorOnly: false },
  { href: "/activity", label: "Activity", operatorOnly: false },
];

export default function NavLinks({ isOperator }: { isOperator: boolean }) {
  const pathname = usePathname();
  const links = LINKS.filter((l) => isOperator || !l.operatorOnly);

  const active = links
    .filter((l) =>
      l.exact ? pathname === l.href : pathname === l.href || pathname.startsWith(`${l.href}/`),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <div className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={
            "whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm transition-colors " +
            (l.href === active
              ? "bg-brand-50 font-medium text-brand"
              : "text-neutral-600 hover:bg-neutral-100 hover:text-navy")
          }
        >
          {l.label}
        </Link>
      ))}
    </div>
  );
}
