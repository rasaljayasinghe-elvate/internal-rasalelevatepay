import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { getSessionUser } from "@/auth";
import { signOutAction } from "@/lib/auth-actions";
import { Logo } from "@/components/Logo";
import NavLinks from "@/components/NavLinks";
import RegionSwitcher from "@/components/RegionSwitcher";
import { getSelectedRegionId, listRegions } from "@/lib/regions";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Elevate Pay · Content & Creator Control Centre",
  description:
    "Multi-region creator discovery, content intelligence, attribution, and voice-of-customer insights for Elevate Pay.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getSessionUser();
  const regions = user ? await listRegions() : [];
  const selectedRegion = user ? await getSelectedRegionId() : "all";

  return (
    <html lang="en" className={`${inter.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-canvas text-navy">
        {user && (
          <nav className="sticky top-0 z-10 border-b border-neutral-200 bg-white/90 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
              <Link href="/" className="flex shrink-0 items-center gap-3">
                <Logo />
                <span className="hidden border-l border-neutral-200 pl-3 text-sm text-neutral-500 sm:inline">
                  Control Centre
                </span>
              </Link>
              <NavLinks isOperator={user.role === "operator"} />
              <div className="ml-auto flex shrink-0 items-center gap-3">
                <RegionSwitcher
                  selected={selectedRegion}
                  regions={regions.map((r) => ({
                    id: r.id,
                    code: r.code,
                    name: r.name,
                    status: r.status,
                  }))}
                />
                <form action={signOutAction} className="flex items-center gap-3">
                  <span className="hidden text-right text-xs leading-tight text-neutral-500 md:block">
                    {user.email}
                    <span className="block font-medium capitalize text-navy">{user.role}</span>
                  </span>
                  <button type="submit" className="text-sm text-neutral-600 hover:text-navy">
                    Sign out
                  </button>
                </form>
              </div>
            </div>
          </nav>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
