/**
 * Duels between friends: same machine, same bet, same draws (one seed),
 * DUEL_SPINS paid spins each. The best total wins a house prize.
 *  GET                                   → my duels (latest 20)
 *  POST { op: "create", id, machine, bet } → challenge a friend
 *  POST { op: "start", duel }              → the seed, to play it
 *  POST { op: "result", duel, total }      → my total (once)
 *  POST { op: "decline", duel } | { op: "claim", duel }
 */
import { randomInt } from "node:crypto";
import { DUEL_BETS, DUEL_MACHINES, DUEL_PRIZE_MULT, DUEL_SPINS, maxDuelTotal } from "../../../lib/duelRules";
import { getUser, json, sessionUser } from "../../../lib/server/account";
import { pipeline, redis, redisReady } from "../../../lib/server/redis";
import { isId, notify } from "../../../lib/server/social";
import { randomId } from "../../../lib/server/webauthn";

type Duel = {
  id: string;
  a: string;
  b: string;
  an: string;
  bn: string;
  machine: string;
  bet: number;
  spins: number;
  seed: number;
  at: number;
  state: "open" | "declined" | "done";
  res: Record<string, number | null>;
  winner?: string | null;
};
const TTL = 60 * 60 * 24 * 7;

/** Results live in their own hash (HSETNX: each player's total is written once, never overwritten). */
const withResults = async (d: Duel) => {
  const r = (await redis<unknown[]>(["HGETALL", `duelres:${d.id}`])) ?? [];
  for (let i = 0; i + 1 < r.length; i += 2) d.res[String(r[i])] = Number(r[i + 1]);
  return d;
};
const load = async (id: string) => {
  const raw = await redis<string | null>(["GET", `duel:${id}`]);
  return raw ? withResults(JSON.parse(raw) as Duel) : null;
};
const save = (d: Duel) => redis(["SET", `duel:${d.id}`, JSON.stringify(d), "EX", TTL]);
const view = (d: Duel, me: string) => {
  const mine = d.a === me;
  const opp = mine ? d.b : d.a;
  return {
    id: d.id,
    mine,
    opp: mine ? d.bn : d.an,
    oppId: opp,
    machine: d.machine,
    bet: d.bet,
    spins: d.spins,
    at: d.at,
    state: d.state,
    me: d.res[me] ?? null,
    them: d.state === "done" ? d.res[opp] ?? null : d.res[opp] === null || d.res[opp] === undefined ? null : -1, // their score stays hidden until both have played
    winner: d.state === "done" ? (d.winner === me ? "me" : d.winner ? "them" : "tie") : null,
  };
};

/** Both totals are in: the duel is settled once (whoever comes last, or a later read). */
async function finish(d: Duel, by: string) {
  const [x, y] = [d.a, d.b];
  if (d.state !== "open" || d.res[x] === null || d.res[x] === undefined || d.res[y] === null || d.res[y] === undefined) return d;
  const lock = await redis<string | null>(["SET", `dueldone:${d.id}`, "1", "NX", "EX", TTL]);
  if (lock !== "OK") return d;
  d.state = "done";
  const ax = d.res[x]!, by_ = d.res[y]!;
  d.winner = ax > by_ ? x : by_ > ax ? y : null;
  const cmds: (string | number)[][] = [["SET", `duel:${d.id}`, JSON.stringify(d), "EX", TTL]];
  if (d.winner) {
    const loser = d.winner === x ? y : x;
    cmds.push(["SET", `dprize:${d.winner}:${d.id}`, d.bet * DUEL_PRIZE_MULT, "EX", TTL], ["HINCRBY", `dstats:${d.winner}`, "won", 1], ["HINCRBY", `dstats:${loser}`, "lost", 1]);
  } else cmds.push(["HINCRBY", `dstats:${x}`, "tied", 1], ["HINCRBY", `dstats:${y}`, "tied", 1]);
  await pipeline(cmds);
  const other = by === x ? y : x;
  await notify(other, { kind: "duel-done", text: by === d.a ? d.an : d.bn, at: Date.now(), ref: d.id });
  return d;
}

export async function GET(req: Request) {
  if (!redisReady()) return json({ duels: [] });
  try {
    const me = await sessionUser(req);
    if (!me) return json({ error: "signed-out" }, 401);
    const ids = (await redis<string[]>(["LRANGE", `duels:${me}`, 0, 19])) ?? [];
    const raws = ids.length ? ((await redis<(string | null)[]>(["MGET", ...ids.map((i) => `duel:${i}`)])) ?? []) : [];
    const all = await Promise.all(raws.filter(Boolean).map(async (r) => finish(await withResults(JSON.parse(String(r)) as Duel), me)));
    const duels = all.map((d) => view(d, me));
    const prizes = ids.length ? ((await redis<(string | null)[]>(["MGET", ...ids.map((i) => `dprize:${me}:${i}`)])) ?? []) : [];
    return json({ duels: duels.map((d) => ({ ...d, prize: Number(prizes[ids.indexOf(d.id)]) || 0 })) });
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

    if (body.op === "create") {
      const other = body.id;
      const machine = String(body.machine ?? "");
      const bet = Number(body.bet);
      if (!isId(other) || other === me) return json({ error: "bad-id" }, 400);
      if (!(DUEL_MACHINES as readonly string[]).includes(machine) || !(DUEL_BETS as readonly number[]).includes(bet)) return json({ error: "bad-duel" }, 400);
      if (!(await redis<number>(["SISMEMBER", `friends:${me}`, other]))) return json({ error: "not-friend" }, 403);
      const [n] = (await pipeline([["INCR", `duelrl:${me}:${new Date().toISOString().slice(0, 10)}`], ["EXPIRE", `duelrl:${me}:${new Date().toISOString().slice(0, 10)}`, 90000]])) as number[];
      if (n > 20) return json({ error: "slow-down" }, 429);
      const [ua, ub] = await Promise.all([getUser(me), getUser(other)]);
      const d: Duel = { id: randomId(9), a: me, b: other, an: ua?.nick ?? "Player", bn: ub?.nick ?? "Player", machine, bet, spins: DUEL_SPINS, seed: randomInt(1, 2 ** 31 - 1), at: Date.now(), state: "open", res: { [me]: null, [other]: null } };
      await save(d);
      await pipeline([
        ["LPUSH", `duels:${me}`, d.id], ["LTRIM", `duels:${me}`, 0, 19], ["EXPIRE", `duels:${me}`, TTL],
        ["LPUSH", `duels:${other}`, d.id], ["LTRIM", `duels:${other}`, 0, 19], ["EXPIRE", `duels:${other}`, TTL],
      ]);
      await notify(other, { kind: "duel", text: d.an, at: Date.now(), ref: d.id });
      return json({ ok: true, duel: { ...view(d, me), seed: d.seed } });
    }

    const id = String(body.duel ?? "");
    if (!isId(id)) return json({ error: "bad-id" }, 400);
    const d = await load(id);
    if (!d || (d.a !== me && d.b !== me)) return json({ error: "not-found" }, 404);
    const opp = d.a === me ? d.b : d.a;

    switch (body.op) {
      case "start":
        if (d.state !== "open" || d.res[me] !== null) return json({ error: "closed" }, 409);
        return json({ ok: true, duel: { ...view(d, me), seed: d.seed } });
      case "result": {
        if (d.state !== "open" || d.res[me] !== null) return json({ error: "closed" }, 409);
        const total = Math.floor(Number(body.total));
        if (!Number.isFinite(total) || total < 0 || total > maxDuelTotal(d.bet, d.spins)) return json({ error: "bad-total" }, 400);
        const [put] = (await pipeline([["HSETNX", `duelres:${d.id}`, me, total], ["EXPIRE", `duelres:${d.id}`, TTL]])) as number[];
        if (!put) return json({ error: "closed" }, 409);
        await withResults(d);
        await finish(d, me);
        return json({ ok: true, duel: view(d, me) });
      }
      case "decline":
        if (d.state !== "open" || d.res[me] !== null) return json({ error: "closed" }, 409);
        d.state = "declined";
        await save(d);
        return json({ ok: true });
      case "claim": {
        const amount = await redis<string | null>(["GETDEL", `dprize:${me}:${d.id}`]);
        if (!amount) return json({ error: "nothing" }, 404);
        return json({ ok: true, amount: Number(amount) });
      }
      default:
        return json({ error: "bad-op" }, 400);
    }
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}
