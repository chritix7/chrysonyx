/**
 * The player's inbox: friend requests, gifts, duels, trophies (written by
 * the other routes through notify()). GET → { items }.
 */
import { json, sessionUser } from "../../../lib/server/account";
import { redis, redisReady } from "../../../lib/server/redis";

export async function GET(req: Request) {
  if (!redisReady()) return json({ items: [] });
  try {
    const me = await sessionUser(req);
    if (!me) return json({ items: [] });
    const raw = (await redis<string[]>(["LRANGE", `inbox:${me}`, 0, 49])) ?? [];
    return json({ items: raw.map((x) => JSON.parse(x)) });
  } catch {
    return json({ items: [], error: "unavailable" }, 503);
  }
}
