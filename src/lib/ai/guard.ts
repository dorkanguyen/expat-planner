/** Small protections for the public AI routes. */

const hits = new Map<string, number[]>();

/** Best-effort limit per client address (per server instance): `max` calls a minute. */
export function rateLimited(req: Request, max = 12): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > max;
}

export const tooMany = () => Response.json({ error: "Too many requests, try again in a minute." }, { status: 429 });

/** The request body as JSON, or null when it is not valid JSON. */
export async function readJson(req: Request): Promise<unknown> {
  try { return await req.json(); } catch { return null; }
}
