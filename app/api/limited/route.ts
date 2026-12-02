/**
 * Limited series numbers. GET → how many of each are taken, and yours.
 * POST { id } → your number for that item (the same one if you already have
 * it), or { error: "sold-out" }. Needs a signed-in account: the number is
 * kept against it, so it shows on your public card and can't be faked.
 * The chips are paid on the device, like every other purchase.
 */
import { json, sessionUser } from "../../../lib/server/account";
import { pipeline, redis, redisReady } from "../../../lib/server/redis";
import { LIMITED_CAP, LIMITED_IDS, isLimited } from "../../../lib/limited";

export async function GET(req: Request) {
  if (!redisReady()) return json({ sold: {}, mine: {} });
  const uid = await sessionUser(req);
  const cmds: (string | number)[][] = LIMITED_IDS.map((id) => ["GET", `limsold:${id}`]);
  if (uid) LIMITED_IDS.forEach((id) => cmds.push(["HGET", `limown:${id}`, uid]));
  const r = (await pipeline(cmds)) as (string | null)[];
  const sold = Object.fromEntries(LIMITED_IDS.map((id, i) => [id, Math.min(LIMITED_CAP, Number(r[i]) || 0)]));
  const mine: Record<string, number> = {};
  if (uid) LIMITED_IDS.forEach((id, i) => r[LIMITED_IDS.length + i] && (mine[id] = Number(r[LIMITED_IDS.length + i])));
  return json({ sold, mine, cap: LIMITED_CAP, signedIn: !!uid });
}

export async function POST(req: Request) {
  if (!redisReady()) return json({ error: "offline" }, 503);
  const uid = await sessionUser(req);
  if (!uid) return json({ error: "signed-out" }, 401);
  const body = (await req.json().catch(() => ({}))) as { id?: unknown };
  const id = typeof body.id === "string" ? body.id : "";
  if (!isLimited(id)) return json({ error: "bad-item" }, 400);
  // One request at a time per player and item (double taps).
  if ((await redis(["SET", `limlock:${id}:${uid}`, "1", "NX", "EX", 10])) !== "OK") return json({ error: "busy" }, 429);
  try {
    const had = await redis<string | null>(["HGET", `limown:${id}`, uid]);
    if (had) return json({ ok: true, serial: Number(had), again: true });
    const n = Number(await redis(["INCR", `limsold:${id}`]));
    if (n > LIMITED_CAP) {
      await redis(["DECR", `limsold:${id}`]);
      return json({ error: "sold-out" }, 409);
    }
    await redis(["HSET", `limown:${id}`, uid, n]);
    return json({ ok: true, serial: n });
  } finally {
    await redis(["DEL", `limlock:${id}:${uid}`]).catch(() => {});
  }
}
