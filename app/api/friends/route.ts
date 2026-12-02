/**
 * Friends (by nickname), the daily house gift, public profiles and presence.
 *  GET              → my friends, requests in and out, gifts waiting
 *  GET ?card=<id>   → a player's public card
 *  POST { op: "add", nick } | "accept"/"decline"/"cancel"/"remove" { id }
 *       | "gift" { id } | "claim-gifts" | "pub" { pub }
 */
import { weekKey } from "../../../lib/board";
import { GIFT_AMOUNT, GIFT_CLAIM_MAX, MAX_FRIENDS } from "../../../lib/duelRules";
import { cleanNick, nickKey } from "../../../lib/nickRules";
import { getUser, json, sessionUser } from "../../../lib/server/account";
import { pipeline, redis, redisReady } from "../../../lib/server/redis";
import { isId, notify, publicCard, utcDay, type Pub } from "../../../lib/server/social";

const nickOf = async (uid: string) => (await getUser(uid))?.nick ?? "Player";

async function listOf(ids: string[], me: string) {
  if (!ids.length) return [];
  const wk = weekKey();
  const cmds: (string | number)[][] = [];
  ids.forEach((id) => cmds.push(["GET", `user:${id}`], ["GET", `pub:${id}`], ["ZSCORE", `lb:${wk}`, id], ["EXISTS", `gift:${me}:${id}:${utcDay()}`], ["SISMEMBER", "founders", id]));
  const r = await pipeline(cmds);
  return ids.map((id, i) => {
    const u = r[i * 5] ? (JSON.parse(String(r[i * 5])) as { nick?: string }) : null;
    const pub = r[i * 5 + 1] ? (JSON.parse(String(r[i * 5 + 1])) as Pub) : {};
    const sc = r[i * 5 + 2];
    return {
      id,
      nick: u?.nick ?? "Player",
      level: pub.level ?? 1,
      vip: pub.vip ?? "",
      avatar: pub.avatar ?? "",
      frame: pub.frame ?? "",
      game: pub.game ?? "",
      online: !!pub.at && Date.now() - pub.at < 5 * 60_000,
      seen: pub.at ?? 0,
      week: sc === null || sc === undefined ? null : Math.round(Number(sc)),
      gifted: r[i * 5 + 3] === 1,
      founder: r[i * 5 + 4] === 1,
    };
  });
}

export async function GET(req: Request) {
  if (!redisReady()) return json({ error: "storage-not-configured" }, 503);
  try {
    const me = await sessionUser(req);
    const card = new URL(req.url).searchParams.get("card");
    if (card !== null) {
      if (!isId(card)) return json({ error: "bad-id" }, 400);
      const c = await publicCard(card, me);
      return c ? json({ card: c }) : json({ error: "not-found" }, 404);
    }
    if (!me) return json({ error: "signed-out" }, 401);
    const [friends, incoming, outgoing, gifts] = (await pipeline([
      ["SMEMBERS", `friends:${me}`],
      ["SMEMBERS", `freq:${me}`],
      ["SMEMBERS", `fsent:${me}`],
      ["LRANGE", `gifts:${me}`, 0, 49],
    ])) as [string[], string[], string[], string[]];
    const [fl, inl, outl] = await Promise.all([listOf(friends ?? [], me), listOf(incoming ?? [], me), listOf(outgoing ?? [], me)]);
    // Friends online first, then by this week's score.
    fl.sort((a, b) => Number(b.online) - Number(a.online) || (b.week ?? -1e15) - (a.week ?? -1e15));
    const g = (gifts ?? []).map((x) => JSON.parse(x) as { from: string; amount: number; at: number });
    const ds = (await redis<unknown[]>(["HGETALL", `dstats:${me}`])) ?? [];
    const myDuels: Record<string, number> = { won: 0, lost: 0, tied: 0 };
    for (let i = 0; i + 1 < ds.length; i += 2) myDuels[String(ds[i])] = Number(ds[i + 1]) || 0;
    return json({ nick: (await getUser(me))?.nick ?? null, friends: fl, incoming: inl, outgoing: outl, gifts: g, myDuels });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}

export async function POST(req: Request) {
  if (!redisReady()) return json({ error: "storage-not-configured" }, 503);
  try {
    const me = await sessionUser(req);
    if (!me) return json({ error: "signed-out" }, 401);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const id = body.id;

    switch (body.op) {
      case "add": {
        const user = await getUser(me);
        if (!user?.nick) return json({ error: "no-nick" }, 409);
        const n = cleanNick(body.nick);
        if (!n) return json({ error: "bad-nick" }, 400);
        const other = await redis<string | null>(["GET", `nick:${nickKey(n)}`]);
        if (!other) return json({ error: "not-found" }, 404);
        if (other === me) return json({ error: "self" }, 400);
        // At most 30 requests a day.
        const [sent] = (await pipeline([["INCR", `freqrl:${me}:${utcDay()}`], ["EXPIRE", `freqrl:${me}:${utcDay()}`, 90000]])) as number[];
        if (sent > 30) return json({ error: "slow-down" }, 429);
        const [already, theyAsked, count] = (await pipeline([["SISMEMBER", `friends:${me}`, other], ["SISMEMBER", `freq:${me}`, other], ["SCARD", `friends:${me}`]])) as number[];
        if (already) return json({ ok: true, state: "friends" });
        if (count >= MAX_FRIENDS) return json({ error: "too-many" }, 409);
        if (theyAsked) {
          await pipeline([["SADD", `friends:${me}`, other], ["SADD", `friends:${other}`, me], ["SREM", `freq:${me}`, other], ["SREM", `fsent:${other}`, me]]);
          await notify(other, { kind: "friend", text: `${user.nick}`, at: Date.now() });
          return json({ ok: true, state: "friends" });
        }
        await pipeline([["SADD", `freq:${other}`, me], ["SADD", `fsent:${me}`, other]]);
        await notify(other, { kind: "request", text: `${user.nick}`, at: Date.now() });
        return json({ ok: true, state: "sent", nick: await nickOf(other) });
      }
      case "accept": {
        if (!isId(id)) return json({ error: "bad-id" }, 400);
        const asked = await redis<number>(["SISMEMBER", `freq:${me}`, id]);
        if (!asked) return json({ error: "no-request" }, 404);
        if ((await redis<number>(["SCARD", `friends:${me}`])) >= MAX_FRIENDS) return json({ error: "too-many" }, 409);
        await pipeline([["SADD", `friends:${me}`, id], ["SADD", `friends:${id}`, me], ["SREM", `freq:${me}`, id], ["SREM", `fsent:${id}`, me]]);
        await notify(id, { kind: "friend", text: await nickOf(me), at: Date.now() });
        return json({ ok: true });
      }
      case "decline":
        if (!isId(id)) return json({ error: "bad-id" }, 400);
        await pipeline([["SREM", `freq:${me}`, id], ["SREM", `fsent:${id}`, me]]);
        return json({ ok: true });
      case "cancel":
        if (!isId(id)) return json({ error: "bad-id" }, 400);
        await pipeline([["SREM", `fsent:${me}`, id], ["SREM", `freq:${id}`, me]]);
        return json({ ok: true });
      case "remove":
        if (!isId(id)) return json({ error: "bad-id" }, 400);
        await pipeline([["SREM", `friends:${me}`, id], ["SREM", `friends:${id}`, me]]);
        return json({ ok: true });
      case "gift": {
        if (!isId(id)) return json({ error: "bad-id" }, 400);
        if (!(await redis<number>(["SISMEMBER", `friends:${me}`, id]))) return json({ error: "not-friend" }, 403);
        const ok = await redis<string | null>(["SET", `gift:${me}:${id}:${utcDay()}`, "1", "NX", "EX", 172800]);
        if (ok !== "OK") return json({ error: "already" }, 409);
        const from = await nickOf(me);
        await pipeline([["LPUSH", `gifts:${id}`, JSON.stringify({ from, amount: GIFT_AMOUNT, at: Date.now() })], ["LTRIM", `gifts:${id}`, 0, 49], ["EXPIRE", `gifts:${id}`, 60 * 60 * 24 * 14]]);
        await notify(id, { kind: "gift", text: from, at: Date.now() });
        return json({ ok: true });
      }
      case "claim-gifts": {
        const day = utcDay();
        const [list, , taken] = (await pipeline([["LRANGE", `gifts:${me}`, 0, 49], ["DEL", `gifts:${me}`], ["GET", `giftclaimed:${me}:${day}`]])) as [string[], number, string | null];
        const room = Math.max(0, GIFT_CLAIM_MAX - (Number(taken) || 0));
        const items = (list ?? []).slice(0, room).map((x) => JSON.parse(x) as { amount: number });
        const total = items.reduce((t, x) => t + (Number(x.amount) || 0), 0);
        if (items.length) await pipeline([["INCRBY", `giftclaimed:${me}:${day}`, items.length], ["EXPIRE", `giftclaimed:${me}:${day}`, 90000]]);
        return json({ ok: true, amount: total, count: items.length });
      }
      case "pub": {
        // The few things shown on a public card, sent by the player's own app.
        const p = (body.pub ?? {}) as Pub;
        const str = (v: unknown, n = 40) => (typeof v === "string" ? v.slice(0, n) : undefined);
        const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : undefined);
        const clean: Pub = { level: int(p.level), vip: str(p.vip, 20), avatar: str(p.avatar), frame: str(p.frame), title: str(p.title), card: str(p.card), since: str(p.since, 10), rounds: int(p.rounds), biggest: int(p.biggest), game: str(p.game, 24), badges: Array.isArray(p.badges) ? p.badges.filter((b: unknown): b is string => typeof b === "string" && /^[a-z]{2,12}(:[a-z]{4,8})?$/.test(b)).slice(0, 3) : [], at: Date.now() };
        await redis(["SET", `pub:${me}`, JSON.stringify(clean), "EX", 60 * 60 * 24 * 60]);
        return json({ ok: true });
      }
      default:
        return json({ error: "bad-op" }, 400);
    }
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}
