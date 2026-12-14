import type { Metadata } from "next";
import { getSessionUser } from "@/auth";
import WorkspaceShell from "@/components/WorkspaceShell";
import RegionSwitcher from "@/components/RegionSwitcher";
import { getSelectedRegionId, listRegions } from "@/lib/regions";
import "./globals.css";

export const metadata: Metadata = {
  title: "Elevate Pay · Control Centre",
  description:
    "Multi-region creator discovery, content intelligence, attribution, and voice-of-customer insights for Elevate Pay.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getSessionUser();
  const [regions, selected] = user
    ? await Promise.all([listRegions(), getSelectedRegionId()])
    : [[], "all"] as const;

  return (
    <html lang="en" className="antialiased">
      <body className="min-h-dvh bg-canvas text-navy">
        {user ? (
          <WorkspaceShell
            account={{ email: user.email, role: user.role }}
            filter={
              <RegionSwitcher
                selected={selected}
                regions={regions.map(({ id, name }) => ({ id, name }))}
              />
            }
          >
            {children}
          </WorkspaceShell>
        ) : (
          <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        )}
      </body>
    </html>
  );
}
