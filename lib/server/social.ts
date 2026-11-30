/**
 * Shared server helpers for friends, duels and public profiles. Server only.
 */
import { weekKey } from "../board";
import { getUser } from "./account";
import { pipeline, redis } from "./redis";

export type Pub = { level?: number; vip?: string; avatar?: string; title?: string; card?: string; since?: string; rounds?: number; biggest?: number; game?: string; at?: number };

/** The public face of a player, as others may see it. */
export async function publicCard(uid: string, me: string | null) {
  const wk = weekKey();
  const [user, pubRaw, score, rank, cups, tro, dstats] = await Promise.all([
    getUser(uid),
    redis<string | null>(["GET", `pub:${uid}`]),
    redis<string | null>(["ZSCORE", `lb:${wk}`, uid]),
    redis<number | null>(["ZREVRANK", `lb:${wk}`, uid]),
    redis<string | null>(["HGET", "tcount", uid]),
    redis<string[]>(["LRANGE", `trophies:${uid}`, 0, 11]),
    redis<unknown>(["HGETALL", `dstats:${uid}`]),
  ]);
  if (!user) return null;
  const pub = pubRaw ? (JSON.parse(pubRaw) as Pub) : {};
  const ds = Array.isArray(dstats) ? Object.fromEntries(Array.from({ length: dstats.length / 2 }, (_, i) => [String(dstats[2 * i]), Number(dstats[2 * i + 1])])) : {};
  const [founder, friend] = me
    ? ((await pipeline([["SISMEMBER", "founders", uid], ["SISMEMBER", `friends:${me}`, uid]])) as number[])
    : [await redis<number>(["SISMEMBER", "founders", uid]), 0];
  return {
    id: uid,
    nick: user.nick ?? "Player",
    founder: founder === 1,
    friend: friend === 1,
    you: uid === me,
    week: { score: score === null ? null : Math.round(Number(score)), rank: rank === null ? 0 : rank + 1 },
    cups: Number(cups) || 0,
    trophies: (tro ?? []).map((t) => JSON.parse(t)),
    duels: { won: ds.won ?? 0, lost: ds.lost ?? 0 },
    pub,
    online: !!pub.at && Date.now() - pub.at < 5 * 60_000,
  };
}

/** Today in UTC ("2026-11-28"), for once-a-day limits. */
export const utcDay = () => new Date().toISOString().slice(0, 10);

export const isId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(v);

/** A line in the player's inbox (the notification centre reads it). */
export async function notify(uid: string, n: { kind: string; text: string; at: number; ref?: string }) {
  await pipeline([["LPUSH", `inbox:${uid}`, JSON.stringify(n)], ["LTRIM", `inbox:${uid}`, 0, 49], ["EXPIRE", `inbox:${uid}`, 60 * 60 * 24 * 30]]);
}
