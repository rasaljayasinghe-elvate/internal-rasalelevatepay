import { cookies } from "next/headers";
import { cache } from "react";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export const REGION_COOKIE = "ep_region";
export const ALL_REGIONS = "all";
export const UNASSIGNED_REGION = "unassigned";
export const DEFAULT_REGION_ID = "reg_sl";
export const DEFAULT_REGION_CODE = "SL";

export type RegionRow = typeof schema.regions.$inferSelect;

export const REGION_STATUS_LABEL: Record<string, string> = {
  live: "Live",
  pilot: "Pilot",
  planned: "Planned",
};

export const REGION_STATUS_STYLE: Record<string, string> = {
  live: "bg-green-100 text-green-800",
  pilot: "bg-amber-100 text-amber-800",
  planned: "bg-neutral-100 text-neutral-600",
};

/** Canonical region catalogue used by seed + fallback UI. */
export const REGION_CATALOGUE: Omit<RegionRow, "createdAt">[] = [
  {
    id: "reg_sl",
    code: "SL",
    name: "Sri Lanka",
    currency: "LKR",
    fxRateToUsd: "0.00303",
    language: "en,si",
    timezone: "Asia/Colombo",
    status: "live",
    metaIgAccountId: null,
    metaFbPageId: null,
    metaAdAccountId: null,
  },
  {
    id: "reg_ph",
    code: "PH",
    name: "Philippines",
    currency: "PHP",
    fxRateToUsd: "0.0175",
    language: "en,fil",
    timezone: "Asia/Manila",
    status: "live",
    metaIgAccountId: null,
    metaFbPageId: null,
    metaAdAccountId: null,
  },
  {
    id: "reg_pk",
    code: "PK",
    name: "Pakistan",
    currency: "PKR",
    fxRateToUsd: "0.0036",
    language: "en,ur",
    timezone: "Asia/Karachi",
    status: "live",
    metaIgAccountId: null,
    metaFbPageId: null,
    metaAdAccountId: null,
  },
  {
    id: "reg_bd",
    code: "BD",
    name: "Bangladesh",
    currency: "BDT",
    fxRateToUsd: "0.0082",
    language: "en,bn",
    timezone: "Asia/Dhaka",
    status: "live",
    metaIgAccountId: null,
    metaFbPageId: null,
    metaAdAccountId: null,
  },
  {
    id: "reg_eg",
    code: "EG",
    name: "Egypt",
    currency: "EGP",
    fxRateToUsd: "0.021",
    language: "en,ar",
    timezone: "Africa/Cairo",
    status: "planned",
    metaIgAccountId: null,
    metaFbPageId: null,
    metaAdAccountId: null,
  },
  {
    id: "reg_latam_co",
    code: "LATAM-CO",
    name: "Colombia",
    currency: "COP",
    fxRateToUsd: "0.00025",
    language: "es",
    timezone: "America/Bogota",
    status: "pilot",
    metaIgAccountId: null,
    metaFbPageId: null,
    metaAdAccountId: null,
  },
  {
    id: "reg_latam_mx",
    code: "LATAM-MX",
    name: "Mexico",
    currency: "MXN",
    fxRateToUsd: "0.055",
    language: "es",
    timezone: "America/Mexico_City",
    status: "pilot",
    metaIgAccountId: null,
    metaFbPageId: null,
    metaAdAccountId: null,
  },
  {
    id: "reg_latam_ar",
    code: "LATAM-AR",
    name: "Argentina",
    currency: "ARS",
    fxRateToUsd: "0.001",
    language: "es",
    timezone: "America/Argentina/Buenos_Aires",
    status: "planned",
    metaIgAccountId: null,
    metaFbPageId: null,
    metaAdAccountId: null,
  },
];

export const listRegions = cache(async function listRegions(): Promise<RegionRow[]> {
  try {
    const rows = await db.select().from(schema.regions).orderBy(asc(schema.regions.name));
    if (rows.length > 0) return rows;
  } catch (err) {
    console.error("listRegions failed:", err);
  }
  return REGION_CATALOGUE.map((r) => ({ ...r, createdAt: new Date(0) }));
});

export async function isRegionSelection(id: string): Promise<boolean> {
  return id === ALL_REGIONS || id === UNASSIGNED_REGION ||
    (await listRegions()).some((region) => region.id === id);
}

export async function getSelectedRegionId(): Promise<string> {
  const jar = await cookies();
  const selected = jar.get(REGION_COOKIE)?.value;
  return selected && await isRegionSelection(selected) ? selected : ALL_REGIONS;
}

/** Null means no filter. The unassigned sentinel selects records without a region. */
export function regionFilterId(selected: string): string | null {
  if (!selected || selected === ALL_REGIONS) return null;
  return selected;
}

export async function getRegionById(id: string): Promise<RegionRow | null> {
  try {
    const row = await db.query.regions.findFirst({ where: eq(schema.regions.id, id) });
    if (row) return row;
  } catch (err) {
    console.error("getRegionById failed:", err);
  }
  return REGION_CATALOGUE.find((r) => r.id === id)
    ? { ...REGION_CATALOGUE.find((r) => r.id === id)!, createdAt: new Date(0) }
    : null;
}

export function localToUsd(amountLocal: number | null | undefined, fxRateToUsd: string | number | null): number | null {
  if (amountLocal == null || !Number.isFinite(amountLocal)) return null;
  const fx = Number(fxRateToUsd);
  if (!Number.isFinite(fx) || fx <= 0) return null;
  return amountLocal * fx;
}

export function formatMoney(
  value: string | number | null | undefined,
  currency = "USD",
  digits = 0,
): string {
  if (value == null || value === "") return "—";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "—";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    }).format(n);
  } catch {
    return `${n.toLocaleString("en-US")} ${currency}`;
  }
}
