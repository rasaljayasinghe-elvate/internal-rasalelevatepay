const paths = {
  overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  work: "M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6",
  content: "M3 20h18M5 16v-5m7 5V4m7 12V8",
  funnel: "M2 4h20l-8 9v6l-4 2v-8z",
  discovery: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 8l-2.5 5.5L8 16l2.5-5.5z",
  creators: "M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20a6 6 0 0 1 12 0M16 4a4 4 0 0 1 0 8m1 3q5 0 5 5",
  campaigns: "M3 9h5l12-5v16L8 15H3zM8 9v6m-3 0 2 6h4l-2-5",
  calls: "M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q0 2-4 1A19 19 0 0 1 3 7q-1-4 1-4Z",
  digest: "M6 3h15v16q0 2-2 2H5q-2 0-2-2V8h3m0-5v15m4-10h7m-7 4h7m-7 4h4",
  engineering: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7v6m0 4v.1",
  activity: "M3 5h18M3 12h4m10 0h4M3 19h18M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  health: "M2 12h5l3-9 4 18 3-9h5",
  menu: "M3 5h18M3 12h18M3 19h18",
  close: "M5 5l14 14M19 5 5 19",
  exit: "M10 4H4v16h6m0-8h11m-5-5 5 5-5 5",
  globe: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2q-8 10 0 20 8-10 0-20Z",
  down: "M6 9l6 6 6-6",
};

export type ShellIconName = keyof typeof paths;

export default function ShellIcon({ name, className = "size-[18px]" }: {
  name: ShellIconName;
  className?: string;
}) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
