/** Owner stats for the admin panel. GET → { days, week, prevWeek } (admins only). */
import { getUser, json, sessionUser } from "../../../lib/server/account";
import { isAdminUser } from "../../../lib/server/admin";
import { redisReady } from "../../../lib/server/redis";
import { readStats } from "../../../lib/server/stats";

export async function GET(req: Request) {
  if (!redisReady()) return json({ error: "offline" }, 503);
  const uid = await sessionUser(req);
  if (!uid || !isAdminUser(await getUser(uid))) return json({ error: "forbidden" }, 403);
  try {
    return json(await readStats(14));
  } catch {
    return json({ error: "failed" }, 500);
  }
}
