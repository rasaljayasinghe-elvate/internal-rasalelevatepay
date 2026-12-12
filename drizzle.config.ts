import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  // Netlify only auto-applies migrations under this directory on deploy.
  out: "netlify/database/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.NETLIFY_DB_URL || process.env.DATABASE_URL!,
  },
});
