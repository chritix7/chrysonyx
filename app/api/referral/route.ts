/**
 * Referrals: a friend who joins with your link and plays 20 rounds earns
 * you both REF_PRIZE chips (paid by the house, at most REF_MAX friends).
 *  GET                           → { code, count, prize }
 *  POST { op: "apply", code }    → the newcomer's side (once, new accounts only)
 *  POST { op: "claim" }          → { amount }
 */
import { randomInt } from "node:crypto";
import { getUser, json, sessionUser } from "../../../lib/server/account";
import { pipeline, redis, redisReady } from "../../../lib/server/redis";
import { trackCount } from "../../../lib/server/stats";
import { notify } from "../../../lib/server/social";

const REF_PRIZE = 50_000;
const REF_MAX = 20;
const NEW_FOR = 14 * 86400_000;
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

async function codeFor(uid: string) {
  const u = await getUser(uid);
  if (!u) return null;
  const cur = u.refCode;
  if (cur) return cur;
  for (let i = 0; i < 6; i++) {
    const code = Array.from({ length: 6 }, () => ABC[randomInt(ABC.length)]).join("");
    if ((await redis<string | null>(["SET", `refcode:${code}`, uid, "NX"])) === "OK") {
      await redis(["SET", `user:${uid}`, JSON.stringify({ ...u, refCode: code })]);
      return code;
    }
  }
  return null;
}

export async function GET(req: Request) {
  if (!redisReady()) return json({ error: "storage-not-configured" }, 503);
  try {
    const me = await sessionUser(req);
    if (!me) return json({ error: "signed-out" }, 401);
    const code = await codeFor(me);
    const [count, prize] = (await pipeline([["SCARD", `refs:${me}`], ["GET", `refprize:${me}`]])) as [number, string | null];
    return json({ code, count, prize: Number(prize) || 0, reward: REF_PRIZE });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}

export async function POST(req: Request) {
  if (!redisReady()) return json({ error: "storage-not-configured" }, 503);
  try {
    const me = await sessionUser(req);
    if (!me) return json({ error: "signed-out" }, 401);
    const body = (await req.json().catch(() => ({}))) as { op?: string; code?: string };
    if (body.op === "claim") {
      const amount = await redis<string | null>(["GETDEL", `refprize:${me}`]);
      return json({ ok: true, amount: Number(amount) || 0 });
    }
    if (body.op === "apply") {
      const code = String(body.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
      const ref = code ? await redis<string | null>(["GET", `refcode:${code}`]) : null;
      if (!ref) return json({ error: "bad-code" }, 404);
      if (ref === me) return json({ error: "self" }, 400);
      const u = await getUser(me);
      if (!u) return json({ error: "signed-out" }, 401);
      if (u.referredBy) return json({ error: "already" }, 409);
      if (Date.now() - (u.created ?? 0) > NEW_FOR) return json({ error: "not-new" }, 409);
      // One referral per account, ever (SETNX), and at most REF_MAX per referrer.
      if ((await redis<string | null>(["SET", `referred:${me}`, ref, "NX"])) !== "OK") return json({ error: "already" }, 409);
      const count = await redis<number>(["SCARD", `refs:${ref}`]);
      await redis(["SET", `user:${me}`, JSON.stringify({ ...u, referredBy: ref })]);
      if (count >= REF_MAX) return json({ ok: true, rewarded: false });
      await pipeline([["SADD", `refs:${ref}`, me], ["INCRBY", `refprize:${me}`, REF_PRIZE], ["INCRBY", `refprize:${ref}`, REF_PRIZE]]);
      await trackCount("ref").catch(() => {});
      await notify(ref, { kind: "referral", text: u.nick ?? "Player", at: Date.now() });
      return json({ ok: true, rewarded: true });
    }
    return json({ error: "bad-op" }, 400);
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}
