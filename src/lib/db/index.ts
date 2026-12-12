import { getConnectionString } from "@netlify/database";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

function resolveConnectionString(): string {
  try {
    return getConnectionString();
  } catch {
    // Outside Netlify (local build / next build) NETLIFY_DB_URL may be unset.
  }
  const fallback = process.env.NETLIFY_DB_URL || process.env.DATABASE_URL;
  if (!fallback) {
    throw new Error(
      "NETLIFY_DB_URL (or DATABASE_URL) is not set — Netlify Database injects NETLIFY_DB_URL on deploy; use DATABASE_URL for local Postgres.",
    );
  }
  return fallback;
}

function createDb() {
  const connectionString = resolveConnectionString();
  // prepare: false keeps pooled / PgBouncer-style connections happy.
  return drizzle(postgres(connectionString, { max: 1, prepare: false }), { schema });
}

/** Turn a failed query into a short message safe to show in the UI. */
export function databaseErrorMessage(err: unknown): string {
  console.error(err);
  const text = collectErrorText(err);
  if (
    text.includes("NETLIFY_DB_URL (or DATABASE_URL) is not set") ||
    text.includes("DATABASE_URL is not set") ||
    text.includes("has not been configured to use Netlify Database")
  ) {
    return "NETLIFY_DB_URL (or DATABASE_URL) is not set, so this page cannot read the database.";
  }
  if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Connection terminated|could not connect|connect E/i.test(text)) {
    return "The database is not reachable. Check that Postgres is running and NETLIFY_DB_URL / DATABASE_URL is correct.";
  }
  return "This page could not load data from the database.";
}

function collectErrorText(err: unknown): string {
  if (!err) return "";
  if (typeof err === "string") return err;
  if (err instanceof Error) {
    const extra =
      err instanceof AggregateError
        ? err.errors.map(collectErrorText).join(" ")
        : collectErrorText((err as { cause?: unknown }).cause);
    return `${err.message} ${err.name} ${extra}`;
  }
  if (typeof err === "object" && "code" in err) {
    return String((err as { code?: unknown }).code ?? "");
  }
  return String(err);
}

type Db = ReturnType<typeof createDb>;
let instance: Db | undefined;

// Connected on first use so `next build` can load route modules without a database.
export const db = new Proxy({} as Db, {
  get(_, prop) {
    instance ??= createDb();
    return Reflect.get(instance, prop, instance);
  },
});

export { schema };
