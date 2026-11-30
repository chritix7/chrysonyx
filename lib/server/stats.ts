/**
 * Owner stats: anonymous counts kept day by day (Paris time), only for the
 * admin panel. Players are the random device ids the app already sends with
 * its "online" heartbeat: nothing personal, no account needed, kept 60 days.
 *
 *   st:dau:{day}   set of devices seen that day
 *   st:new:{day}   set of devices seen for the first time that day
 *   st:sec:{day}   seconds of open, visible app (90 s per heartbeat)
 *   st:sign:{day}  accounts created     st:ref:{day}  referrals that paid
 */
import { pipeline } from "./redis";

const KEEP = 60 * 60 * 24 * 60;
const BEAT = 90;

export const parisDay = (t = Date.now()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date(t));

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** One heartbeat from an open app. Playtime counts once per 80 s per device, whatever the tab does. */
export async function trackBeat(id: string) {
  const day = parisDay();
  const [, , first, fresh] = (await pipeline([
    ["SADD", `st:dau:${day}`, id],
    ["EXPIRE", `st:dau:${day}`, KEEP],
    ["SET", `st:first:${id}`, day, "NX", "EX", KEEP * 2],
    ["SET", `st:beat:${id}`, "1", "NX", "EX", 80],
  ])) as (string | number | null)[];
  const cmds: (string | number)[][] = [];
  if (first === "OK") cmds.push(["SADD", `st:new:${day}`, id], ["EXPIRE", `st:new:${day}`, KEEP]);
  if (fresh === "OK") cmds.push(["INCRBY", `st:sec:${day}`, BEAT], ["EXPIRE", `st:sec:${day}`, KEEP]);
  if (cmds.length) await pipeline(cmds);
}

export async function trackCount(what: "sign" | "ref") {
  const day = parisDay();
  await pipeline([["INCR", `st:${what}:${day}`], ["EXPIRE", `st:${what}:${day}`, KEEP]]);
}

export type DayStats = { day: string; players: number; fresh: number; minutes: number; signups: number; referrals: number; d1: number | null; d7: number | null };

/** The last `n` days, newest last. Return rates are null until the day they look at has passed. */
export async function readStats(n = 14): Promise<{ days: DayStats[]; week: number; prevWeek: number }> {
  const today = parisDay();
  const days = Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
  const cmds: (string | number)[][] = [];
  for (const d of days) {
    cmds.push(
      ["SCARD", `st:dau:${d}`],
      ["SCARD", `st:new:${d}`],
      ["GET", `st:sec:${d}`],
      ["GET", `st:sign:${d}`],
      ["GET", `st:ref:${d}`],
      ["SINTER", `st:new:${d}`, `st:dau:${addDays(d, 1)}`],
      ["SINTER", `st:new:${d}`, `st:dau:${addDays(d, 7)}`],
    );
  }
  const last7 = Array.from({ length: 7 }, (_, i) => `st:dau:${addDays(today, -i)}`);
  const prev7 = Array.from({ length: 7 }, (_, i) => `st:dau:${addDays(today, -7 - i)}`);
  cmds.push(["SUNION", ...last7], ["SUNION", ...prev7]);
  const r = await pipeline(cmds);
  const num = (v: unknown) => Number(v) || 0;
  const len = (v: unknown) => (Array.isArray(v) ? v.length : 0);
  const out = days.map((day, i) => {
    const [dau, fresh, sec, sign, ref, r1, r7] = r.slice(i * 7, i * 7 + 7);
    const f = num(fresh);
    return {
      day,
      players: num(dau),
      fresh: f,
      minutes: Math.round(num(sec) / 60),
      signups: num(sign),
      referrals: num(ref),
      d1: f && addDays(day, 1) <= today ? len(r1) / f : null,
      d7: f && addDays(day, 7) <= today ? len(r7) / f : null,
    };
  });
  return { days: out, week: len(r[r.length - 2]), prevWeek: len(r[r.length - 1]) };
}
