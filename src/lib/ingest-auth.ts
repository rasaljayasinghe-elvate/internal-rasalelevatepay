/**
 * Shared auth for /api/ingest/* routes.
 * Header: Authorization: Bearer $INGEST_API_KEY
 * or x-api-key: $INGEST_API_KEY
 */
export function authorizeIngest(req: Request): boolean {
  const key = process.env.INGEST_API_KEY?.trim();
  if (!key) return false;
  const auth = req.headers.get("authorization");
  if (auth === `Bearer ${key}`) return true;
  return req.headers.get("x-api-key") === key;
}
