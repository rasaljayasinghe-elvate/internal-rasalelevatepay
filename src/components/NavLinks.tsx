"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import ShellIcon, { type ShellIconName } from "./ShellIcon";

const groups: { title: string; links: [string, string, ShellIconName][] }[] = [
  { title: "Control Centre", links: [
    ["/", "Overview", "overview"],
    ["/work", "Today’s work", "work"],
  ] },
  { title: "Growth", links: [
    ["/content", "Content performance", "content"],
    ["/attribution", "Acquisition funnel", "funnel"],
  ] },
  { title: "Creators & campaigns", links: [
    ["/discovery", "Discovery", "discovery"],
    ["/creators", "Creator roster", "creators"],
    ["/campaigns", "Campaigns", "campaigns"],
  ] },
  { title: "Customer Insights", links: [
    ["/calls", "Calls", "calls"],
    ["/digest", "Weekly digest", "digest"],
    ["/engineering", "Engineering issues", "engineering"],
    ["/activity", "Customer activity", "activity"],
  ] },
  { title: "Workspace", links: [
    ["/data-health", "Data health", "health"],
  ] },
];

function matches(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

export function Breadcrumb() {
  const path = usePathname();
  const group = groups.find(({ links }) => links.some(([href]) => matches(path, href)));
  const link = group?.links.find(([href]) => matches(path, href));
  if (!link || !group) return <span className="truncate">Control Centre</span>;
  return (
    <div className="flex min-w-0 items-center gap-3 text-sm">
      <span className="hidden shrink-0 text-slate-500 md:inline">{group.title}</span>
      <span aria-hidden className="hidden text-slate-300 md:inline">/</span>
      <Link className="truncate font-semibold" href={link[0]}>{link[1]}</Link>
    </div>
  );
}

export default function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex-1 space-y-5 px-3 py-5">
      {groups.map(({ title, links }) => (
        <section key={title} aria-label={title} className="space-y-1">
          <h2 className="px-3 pb-1 text-[10px] font-semibold tracking-[.14em] text-[#a5aed1] uppercase">{title}</h2>
          {links.map(([href, label, icon]) => (
            <Link
              key={href}
              href={href}
              onNavigate={onNavigate}
              aria-current={matches(path, href) ? "page" : undefined}
              className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium text-[#d7dcf6] transition-colors hover:bg-white/10 hover:text-white aria-[current=page]:bg-brand aria-[current=page]:text-white aria-[current=page]:shadow-sm"
            >
              <ShellIcon name={icon} />
              {label}
            </Link>
          ))}
        </section>
      ))}
    </nav>
  );
}
