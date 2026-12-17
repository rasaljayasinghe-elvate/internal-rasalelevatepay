/**
 * Authorize scheduled / ops cron callers.
 * Accepts Authorization: Bearer <CRON_SECRET> or x-cron-secret: <CRON_SECRET>.
 * Query-string secrets are rejected — they leak via logs and Referer headers.
 */
export function authorizeCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const header = req.headers.get("authorization");
  if (header === `Bearer ${secret}`) return true;

  const custom = req.headers.get("x-cron-secret")?.trim();
  return custom === secret;
}
