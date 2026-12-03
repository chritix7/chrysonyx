/**
 * "Collect all": every reward waiting to be picked up, gathered in one
 * place (daily bonus, challenges, season tiers, weekly chests, advent
 * doors, album pack and pages, friends' gifts, duel and ranking prizes),
 * and one call that cashes them all.
 */
import { achievementsStore, challengeView, extrasView, milestoneView } from "./achievementsStore";
import { adventReward, adventStatus, advent } from "./advent";
import { album, CARDS, PAGES } from "./album";
import { today } from "./clock";
import { dailyStatus, dailyStore } from "./daily";
import { friends } from "./friends";
import { board } from "./leaderboard";
import { progressionStore } from "./progression";
import { season, seasonOf, seasonReward, tierOf } from "./season";
import { WEEKLY_TIERS, weeklyStore } from "./weekly";

export type PendingId = "daily" | "challenges" | "season" | "weekly" | "advent" | "pack" | "pages" | "gifts" | "duels" | "prize" | "scratch";
export type Pending = { id: PendingId; en: string; fr: string; chips: number; /** Extra line (items, cards). */ en2?: string; fr2?: string; /** Opens a screen instead of being cashed here. */ play?: boolean };

const SCRATCH_KEY = "royalace:scratch-free";

export function pendingRewards(): Pending[] {
  if (typeof window === "undefined") return [];
  const out: Pending[] = [];
  const day = today();

  const d = dailyStatus(dailyStore.get(), day, progressionStore.get().level);
  if (d.canClaim) out.push({ id: "daily", en: "Daily bonus", fr: "Bonus du jour", chips: d.reward, en2: `Day ${d.streakDay}`, fr2: `Jour ${d.streakDay}` });

  const s = achievementsStore.get();
  const ch = challengeView(s).filter((v) => v.done && !v.claimed);
  const ex = extrasView(s).filter((x) => x.done && !x.claimed);
  const ms = milestoneView().filter((m) => m.done && !m.claimed);
  const n = ch.length + ex.length + ms.length;
  if (n) {
    const chips = ch.reduce((t, v) => t + v.def.reward, 0) + ex.reduce((t, x) => t + x.reward, 0) + ms.reduce((t, m) => t + m.def.reward, 0);
    out.push({ id: "challenges", en: "Challenges completed", fr: "Défis terminés", chips, en2: `${n} to claim`, fr2: `${n} à encaisser` });
  }

  const se = season.get();
  const idx = seasonOf().index;
  let sChips = 0;
  let sItems = 0;
  let sTiers = 0;
  for (let t = 1; t <= tierOf(se.points); t++) {
    if (se.claimed.includes(t)) continue;
    const r = seasonReward(t, idx);
    sChips += r.chips;
    if (r.item) sItems++;
    sTiers++;
  }
  if (sTiers) out.push({ id: "season", en: "Season pass tiers", fr: "Paliers de saison", chips: sChips, en2: sItems ? `${sTiers} tiers · ${sItems} item${sItems > 1 ? "s" : ""}` : `${sTiers} tier${sTiers > 1 ? "s" : ""}`, fr2: sItems ? `${sTiers} paliers · ${sItems} objet${sItems > 1 ? "s" : ""}` : `${sTiers} palier${sTiers > 1 ? "s" : ""}` });

  weeklyStore.refresh();
  const w = weeklyStore.get();
  const wt = WEEKLY_TIERS.map((t, i) => ({ ...t, i })).filter((t) => w.points >= t.points && !w.claimed.includes(t.i));
  if (wt.length) out.push({ id: "weekly", en: "Weekly chest", fr: "Coffre de la semaine", chips: wt.reduce((a, t) => a + t.reward, 0), en2: `${wt.length} chest${wt.length > 1 ? "s" : ""}`, fr2: `${wt.length} coffre${wt.length > 1 ? "s" : ""}` });

  const ad = adventStatus();
  if (ad.ready.length) {
    const items = ad.ready.filter((k) => adventReward(k).item).length;
    out.push({ id: "advent", en: "Advent calendar", fr: "Calendrier de l'Avent", chips: ad.ready.reduce((a, k) => a + adventReward(k).chips, 0), en2: `${ad.ready.length} door${ad.ready.length > 1 ? "s" : ""}${items ? ` · ${items} item${items > 1 ? "s" : ""}` : ""}`, fr2: `${ad.ready.length} case${ad.ready.length > 1 ? "s" : ""}${items ? ` · ${items} objet${items > 1 ? "s" : ""}` : ""}` });
  }

  if (album.packReady()) out.push({ id: "pack", en: "Album pack", fr: "Paquet de l'album", chips: 0, en2: "3 cards", fr2: "3 cartes" });
  const pages = PAGES.filter((p) => album.pageDone(p.id) && !album.get().claimed.includes(`page-${p.id}`));
  const full = album.owned() >= CARDS.length && !album.get().claimed.includes("album");
  if (pages.length || full) out.push({ id: "pages", en: "Album pages complete", fr: "Pages d'album complètes", chips: pages.reduce((a, p) => a + p.prize, 0), en2: full ? "+ collector items" : `${pages.length} page${pages.length > 1 ? "s" : ""}`, fr2: full ? "+ objets collector" : `${pages.length} page${pages.length > 1 ? "s" : ""}` });

  const f = friends.get();
  if (f.gifts.length) out.push({ id: "gifts", en: "Gifts from friends", fr: "Cadeaux d'amis", chips: f.gifts.reduce((a, g) => a + g.amount, 0), en2: `${f.gifts.length} gift${f.gifts.length > 1 ? "s" : ""}`, fr2: `${f.gifts.length} cadeau${f.gifts.length > 1 ? "x" : ""}` });
  const dw = f.duels.filter((x) => x.prize > 0);
  if (dw.length) out.push({ id: "duels", en: "Duels won", fr: "Duels gagnés", chips: dw.reduce((a, x) => a + x.prize, 0), en2: `${dw.length} duel${dw.length > 1 ? "s" : ""}`, fr2: `${dw.length} duel${dw.length > 1 ? "s" : ""}` });

  const pz = board.get().me?.prize;
  if (pz && pz.amount > 0) out.push({ id: "prize", en: "Weekly ranking prize", fr: "Prix du classement", chips: pz.amount, en2: `#${pz.place} last week`, fr2: `${pz.place}e la semaine dernière` });

  let scratch = "";
  try {
    scratch = localStorage.getItem(SCRATCH_KEY) ?? "";
  } catch {}
  if (scratch !== day) out.push({ id: "scratch", en: "Free scratch ticket", fr: "Ticket à gratter offert", chips: 0, en2: "Scratch it", fr2: "À gratter", play: true });

  return out;
}

/** Cashes everything that can be cashed here. Returns the chips received. */
export async function collectAll(): Promise<{ chips: number; cards: number; items: number }> {
  let chips = 0;
  let cards = 0;
  let items = 0;
  const daily = dailyStore.claim();
  chips += daily;
  if (daily && dailyStore.lastChest()) items++;

  // Twice: the bonus chest unlocks once every daily challenge is claimed.
  for (let i = 0; i < 2; i++) {
    for (const v of challengeView(achievementsStore.get())) if (v.done && !v.claimed) chips += achievementsStore.claim(v.def.id) || 0;
    for (const x of extrasView(achievementsStore.get())) if (x.done && !x.claimed) chips += achievementsStore.claim(x.id) || 0;
  }
  for (const m of milestoneView()) if (m.done && !m.claimed) chips += achievementsStore.claimMilestone(m.def.id) || 0;

  const se = season.claimAll();
  chips += se.chips;
  items += se.items.length;

  WEEKLY_TIERS.forEach((_t, i) => (chips += weeklyStore.claim(i)));

  for (const k of adventStatus().ready) {
    const r = advent.open(k);
    if (r) {
      chips += r.chips;
      if (r.item) items++;
    }
  }

  const pack = album.openPack();
  if (pack) cards += pack.length;
  for (const p of PAGES) chips += album.claimPage(p.id);
  if (album.claimAlbum()) items += 2;

  // Server-side rewards: each one on its own, a failure doesn't stop the rest.
  const f = friends.get();
  const jobs: Promise<number>[] = [];
  if (f.gifts.length) jobs.push(friends.claimGifts().then((r) => r.amount));
  for (const d of f.duels) if (d.prize > 0) jobs.push(friends.claimDuel(d.id));
  if (board.get().me?.prize?.amount) jobs.push(board.claimPrize());
  for (const r of await Promise.allSettled(jobs)) if (r.status === "fulfilled") chips += Number(r.value) || 0;

  return { chips, cards, items };
}
