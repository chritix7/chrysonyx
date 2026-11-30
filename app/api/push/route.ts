/**
 * Push subscriptions (one per device, up to 5 per player).
 *  GET  → { key } the VAPID public key (null when push isn't set up)
 *  POST { op: "sub", sub, lang } | { op: "unsub", endpoint }
 */
import { json, sessionUser } from "../../../lib/server/account";
import { pipeline, redis, redisReady } from "../../../lib/server/redis";
import { pushReady, vapidPublicKey } from "../../../lib/server/webpush";

export async function GET() {
  return json({ key: pushReady() ? vapidPublicKey() : null });
}

export async function POST(req: Request) {
  if (!redisReady() || !pushReady()) return json({ error: "not-available" }, 503);
  try {
    const me = await sessionUser(req);
    if (!me) return json({ error: "signed-out" }, 401);
    const body = (await req.json().catch(() => ({}))) as { op?: string; sub?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }; lang?: string; endpoint?: string };
    const subs = (await redis<string[]>(["SMEMBERS", `push:${me}`])) ?? [];
    if (body.op === "sub") {
      const s = body.sub;
      const ok = s && typeof s.endpoint === "string" && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 && typeof s.keys?.p256dh === "string" && typeof s.keys?.auth === "string";
      if (!ok) return json({ error: "bad-sub" }, 400);
      const clean = JSON.stringify({ endpoint: s!.endpoint, keys: { p256dh: s!.keys!.p256dh, auth: s!.keys!.auth }, lang: body.lang === "fr" ? "fr" : "en" });
      const same = subs.filter((x) => (JSON.parse(x) as { endpoint: string }).endpoint === s!.endpoint);
      const extra = subs.length - same.length >= 5 ? subs.filter((x) => !same.includes(x)).slice(0, 1) : [];
      await pipeline([...[...same, ...extra].map((x) => ["SREM", `push:${me}`, x]), ["SADD", `push:${me}`, clean], ["SADD", "pushusers", me]]);
      return json({ ok: true });
    }
    if (body.op === "unsub") {
      const gone = subs.filter((x) => (JSON.parse(x) as { endpoint: string }).endpoint === body.endpoint);
      if (gone.length) await pipeline(gone.map((x) => ["SREM", `push:${me}`, x]));
      return json({ ok: true });
    }
    return json({ error: "bad-op" }, 400);
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}
