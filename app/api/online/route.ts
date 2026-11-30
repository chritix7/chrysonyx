/**
 * Players online: each open app says hello every 90 s with a random device
 * id (no account needed, nothing personal); anyone seen in the last
 * 5 minutes counts. POST { id } → { online }.  GET → { online }.
 */
import { json } from "../../../lib/server/account";
import { pipeline, redis, redisReady } from "../../../lib/server/redis";
import { trackBeat } from "../../../lib/server/stats";

const WINDOW = 5 * 60_000;

export async function GET() {
  if (!redisReady()) return json({ online: 0 });
  try {
    const now = Date.now();
    const [, n] = (await pipeline([["ZREMRANGEBYSCORE", "online", 0, now - WINDOW], ["ZCARD", "online"]])) as number[];
    return json({ online: n });
  } catch {
    return json({ online: 0 });
  }
}

export async function POST(req: Request) {
  if (!redisReady()) return json({ online: 0 });
  try {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown; stats?: unknown };
    const id = typeof body.id === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(body.id) ? body.id : null;
    if (!id) return json({ error: "bad-id" }, 400);
    const now = Date.now();
    const [, , n] = (await pipeline([["ZADD", "online", now, id], ["ZREMRANGEBYSCORE", "online", 0, now - WINDOW], ["ZCARD", "online"]])) as number[];
    if (body.stats !== 0) await trackBeat(id).catch(() => {});
    return json({ online: n });
  } catch {
    return json({ online: 0 });
  }
}
