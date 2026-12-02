/**
 * The Royal Jackpot: one pot shared by every player. 1% of every stake
 * played anywhere feeds it; on each heartbeat the server draws whether the
 * stakes sent since the last one win it (the bigger the stakes, the better
 * the odds). Drawn here, not on the device, and taken atomically.
 *
 *   rj:pot   current pot        rj:last / rj:wins   last winner(s)
 *   rjw:{day}:{device}          stakes counted today (capped)
 */
import { pipeline, redis } from "./redis";

export const RJ_SEED = 1_000_000;
const SHARE = 0.01;
/** Stakes for a 100% chance (so ◈ 1,000 staked ≈ 1 in 400,000). */
const ODDS = 400_000_000;
const MAX_PER_BEAT = 5_000_000;
const MAX_PER_DAY = 100_000_000;

export type RoyalWin = { nick: string | null; amount: number; at: number };
export type RoyalState = { pot: number; last: RoyalWin | null; wins: RoyalWin[] };

const parse = (s: unknown): RoyalWin | null => {
  try {
    return typeof s === "string" ? (JSON.parse(s) as RoyalWin) : null;
  } catch {
    return null;
  }
};

export async function royalState(): Promise<RoyalState> {
  const [pot, wins] = (await pipeline([["GET", "rj:pot"], ["LRANGE", "rj:wins", 0, 4]])) as [string | null, string[] | null];
  const list = (wins ?? []).map(parse).filter((w): w is RoyalWin => !!w);
  return { pot: Math.max(RJ_SEED, Number(pot) || RJ_SEED), last: list[0] ?? null, wins: list };
}

/** Feeds the pot with a device's stakes and draws; returns the amount won (0 most of the time). */
export async function royalPlay(device: string, wagered: number, nick: string | null): Promise<number> {
  let w = Math.max(0, Math.min(MAX_PER_BEAT, Math.floor(wagered) || 0));
  if (!w) return 0;
  const day = new Date().toISOString().slice(0, 10);
  const [, , counted] = (await pipeline([
    ["SET", "rj:pot", RJ_SEED, "NX"],
    ["EXPIRE", `rjw:${day}:${device}`, 172800],
    ["INCRBY", `rjw:${day}:${device}`, w],
  ])) as [unknown, unknown, number];
  if (counted > MAX_PER_DAY) w = Math.max(0, w - (counted - MAX_PER_DAY));
  if (!w) return 0;
  await redis(["INCRBY", "rj:pot", Math.max(1, Math.round(w * SHARE))]);
  if (Math.random() >= Math.min(0.05, w / ODDS)) return 0;
  // A winner: take the pot (one at a time) and start again from the seed.
  if ((await redis(["SET", "rj:lock", "1", "NX", "EX", 5])) !== "OK") return 0;
  try {
    const amount = Math.max(RJ_SEED, Number(await redis(["GETSET", "rj:pot", RJ_SEED])) || RJ_SEED);
    const win: RoyalWin = { nick, amount, at: Date.now() };
    await pipeline([
      ["LPUSH", "rj:wins", JSON.stringify(win)],
      ["LTRIM", "rj:wins", 0, 19],
    ]);
    return amount;
  } finally {
    await redis(["DEL", "rj:lock"]).catch(() => {});
  }
}
