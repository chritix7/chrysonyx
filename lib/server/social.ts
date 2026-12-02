/**
 * Shared server helpers for friends, duels and public profiles. Server only.
 */
import { weekKey } from "../board";
import { getUser } from "./account";
import { pipeline, redis } from "./redis";
import { pushReady, sendPush, type PushSub } from "./webpush";

import { LIMITED_IDS } from "../limited";
export type Pub = { badges?: string[]; level?: number; vip?: string; avatar?: string; frame?: string; title?: string; card?: string; since?: string; rounds?: number; biggest?: number; game?: string; at?: number };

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
  const lim = (await pipeline(LIMITED_IDS.map((id) => ["HGET", `limown:${id}`, uid]))) as (string | null)[];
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
    limited: Object.fromEntries(LIMITED_IDS.flatMap((id, i) => (lim[i] ? [[id, Number(lim[i])]] : []))) as Record<string, number>,
    pub,
    online: !!pub.at && Date.now() - pub.at < 5 * 60_000,
  };
}

/** Today in UTC ("2026-11-28"), for once-a-day limits. */
export const utcDay = () => new Date().toISOString().slice(0, 10);

export const isId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(v);

/** A line in the player's inbox (the notification centre reads it), and a push if they turned them on. */
export async function notify(uid: string, n: { kind: string; text: string; at: number; ref?: string }) {
  await pipeline([["LPUSH", `inbox:${uid}`, JSON.stringify(n)], ["LTRIM", `inbox:${uid}`, 0, 49], ["EXPIRE", `inbox:${uid}`, 60 * 60 * 24 * 30]]);
  await pushTo(uid, (fr) => pushText(n.kind, n.text, fr)).catch(() => {});
}

/** The push wording, in the language the phone asked for. */
export function pushText(kind: string, text: string, fr: boolean): { title: string; body: string; url: string } {
  const L: Record<string, [string, string, string, string, string]> = {
    request: ["New friend request", `${text} wants to be your friend`, "Nouvelle demande d'ami", `${text} veut devenir ton ami`, "/#friends"],
    friend: ["New friend 🤝", `${text} is now your friend`, "Nouvel ami 🤝", `${text} est maintenant ton ami`, "/#friends"],
    gift: ["A gift for you 🎁", `${text} sent you chips`, "Un cadeau pour toi 🎁", `${text} t'a envoyé des jetons`, "/#friends"],
    duel: ["Duel! ⚔️", `${text} challenges you`, "Duel ! ⚔️", `${text} te défie`, "/#friends"],
    "duel-done": ["Duel over 🏁", `See who won against ${text}`, "Duel terminé 🏁", `Regarde qui a gagné contre ${text}`, "/#friends"],
    trophy: ["New trophy 🏆", `Top ${text} last week: claim your prize`, "Nouveau trophée 🏆", `Top ${text} la semaine dernière : récupère ta prime`, "/#rank"],
    referral: ["Referral bonus 🎉", `${text} joined with your link: ◈ 50,000 for you`, "Parrainage 🎉", `${text} a rejoint avec ton lien : ◈ 50 000 pour toi`, "/#friends"],
    bonus: ["Your bonus is ready 💰", "Your daily chips are waiting at Chrysonyx", "Ton bonus est prêt 💰", "Tes jetons du jour t'attendent sur Chrysonyx", "/"],
  };
  const t = L[kind] ?? ["Chrysonyx", text, "Chrysonyx", text, "/"];
  return fr ? { title: t[2], body: t[3], url: t[4] } : { title: t[0], body: t[1], url: t[4] };
}

/** Pushes to every device of a player (removing the ones that are gone). */
export async function pushTo(uid: string, make: (fr: boolean) => { title: string; body: string; url: string }) {
  if (!pushReady()) return;
  const subs = (await redis<string[]>(["SMEMBERS", `push:${uid}`])) ?? [];
  await Promise.all(
    subs.map(async (raw) => {
      const s = JSON.parse(raw) as PushSub & { lang?: string };
      const r = await sendPush(s, make(s.lang === "fr"));
      if (r === "gone") await redis(["SREM", `push:${uid}`, raw]);
    }),
  );
}
