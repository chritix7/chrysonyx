/**
 * Daily (Vercel cron, see vercel.json): a reminder to the players with
 * pushes on who haven't opened the app today. Protected by CRON_SECRET.
 */
import { json } from "../../../../lib/server/account";
import { redis, redisReady } from "../../../../lib/server/redis";
import { pushText, pushTo } from "../../../../lib/server/social";
import { pushReady } from "../../../../lib/server/webpush";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "not-allowed" }, 401);
  if (!redisReady() || !pushReady()) return json({ sent: 0 });
  const users = (await redis<string[]>(["SMEMBERS", "pushusers"])) ?? [];
  let sent = 0;
  for (const uid of users.slice(0, 500)) {
    const pub = await redis<string | null>(["GET", `pub:${uid}`]);
    const at = pub ? (JSON.parse(pub) as { at?: number }).at ?? 0 : 0;
    if (Date.now() - at < 20 * 3600_000) continue; // played today: no reminder
    const subs = await redis<number>(["SCARD", `push:${uid}`]);
    if (!subs) {
      await redis(["SREM", "pushusers", uid]);
      continue;
    }
    await pushTo(uid, (fr) => pushText("bonus", "", fr));
    sent++;
  }
  return json({ sent });
}
