/**
 * Quick games: Baccarat (punto banco), Video poker (Jacks or Better 9/6),
 * Hi-Lo and scratch tickets. Pure rules here (no React), shared by the
 * screens and the tests. Every payout is "back" money: the stake included.
 */
export type Suit = "s" | "h" | "d" | "c";
export type Card = { r: number; s: Suit }; // r: 1 (ace) … 13 (king)
export const SUITS: Suit[] = ["s", "h", "d", "c"];
export const RANK_LABEL = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const SUIT_GLYPH: Record<Suit, string> = { s: "♠", h: "♥", d: "♦", c: "♣" };
export const isRed = (c: Card) => c.s === "h" || c.s === "d";

export type Rng = () => number;
export const randCard = (rng: Rng = Math.random): Card => ({ r: 1 + Math.floor(rng() * 13), s: SUITS[Math.floor(rng() * 4)] });
/** A shuffled deck of `n` packs. */
export function shuffled(n = 1, rng: Rng = Math.random): Card[] {
  const d: Card[] = [];
  for (let k = 0; k < n; k++) for (const s of SUITS) for (let r = 1; r <= 13; r++) d.push({ r, s });
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

/* ───────── Baccarat ───────── */
export type BacBet = "player" | "banker" | "tie" | "ppair" | "bpair";
export const BAC_PAYS: Record<BacBet, number> = { player: 2, banker: 1.95, tie: 9, ppair: 12, bpair: 12 };
export const bacValue = (cards: Card[]) => cards.reduce((t, c) => t + (c.r >= 10 ? 0 : c.r), 0) % 10;
export type BacRound = { player: Card[]; banker: Card[]; pv: number; bv: number; winner: "player" | "banker" | "tie"; ppair: boolean; bpair: boolean };

/** Deals a full coup with the standard tableau (8 decks). */
export function bacDeal(rng: Rng = Math.random): BacRound {
  const shoe = shuffled(8, rng);
  const p = [shoe.pop()!, shoe.pop()!];
  const b = [shoe.pop()!, shoe.pop()!];
  let pv = bacValue(p);
  let bv = bacValue(b);
  if (pv < 8 && bv < 8) {
    let third: Card | null = null;
    if (pv <= 5) {
      third = shoe.pop()!;
      p.push(third);
      pv = bacValue(p);
    }
    const t = third ? (third.r >= 10 ? 0 : third.r) : -1;
    const bankerDraws =
      t < 0 ? bv <= 5 : bv <= 2 || (bv === 3 && t !== 8) || (bv === 4 && t >= 2 && t <= 7) || (bv === 5 && t >= 4 && t <= 7) || (bv === 6 && (t === 6 || t === 7));
    if (bankerDraws) {
      b.push(shoe.pop()!);
      bv = bacValue(b);
    }
  }
  return { player: p, banker: b, pv, bv, winner: pv > bv ? "player" : bv > pv ? "banker" : "tie", ppair: p[0].r === p[1].r, bpair: b[0].r === b[1].r };
}
/** What a set of bets returns on a coup (a tie gives player/banker bets back). */
export function bacPayout(bets: Partial<Record<BacBet, number>>, r: BacRound) {
  let back = 0;
  const get = (k: BacBet) => bets[k] ?? 0;
  if (r.winner === "tie") back += get("player") + get("banker") + get("tie") * BAC_PAYS.tie;
  else if (r.winner === "player") back += get("player") * BAC_PAYS.player;
  else back += get("banker") * BAC_PAYS.banker;
  if (r.ppair) back += get("ppair") * BAC_PAYS.ppair;
  if (r.bpair) back += get("bpair") * BAC_PAYS.bpair;
  return Math.floor(back);
}

/* ───────── Video poker: Jacks or Better 9/6 ───────── */
export type VpHand = "royal" | "sflush" | "four" | "full" | "flush" | "straight" | "three" | "twopair" | "jacks" | "none";
export const VP_PAYS: Record<VpHand, number> = { royal: 800, sflush: 50, four: 25, full: 9, flush: 6, straight: 4, three: 3, twopair: 2, jacks: 1, none: 0 };
export const VP_ORDER: VpHand[] = ["royal", "sflush", "four", "full", "flush", "straight", "three", "twopair", "jacks"];
export function vpEval(h: Card[]): VpHand {
  const counts = new Map<number, number>();
  h.forEach((c) => counts.set(c.r, (counts.get(c.r) ?? 0) + 1));
  const groups = [...counts.values()].sort((a, b) => b - a);
  const flush = h.every((c) => c.s === h[0].s);
  const ranks = [...counts.keys()].sort((a, b) => a - b);
  const wheelHigh = ranks.length === 5 && ranks[0] === 1 && ranks[1] === 10 && ranks[4] === 13; // 10-J-Q-K-A
  const straight = ranks.length === 5 && (ranks[4] - ranks[0] === 4 || wheelHigh);
  if (straight && flush) return wheelHigh ? "royal" : "sflush";
  if (groups[0] === 4) return "four";
  if (groups[0] === 3 && groups[1] === 2) return "full";
  if (flush) return "flush";
  if (straight) return "straight";
  if (groups[0] === 3) return "three";
  if (groups[0] === 2 && groups[1] === 2) return "twopair";
  if (groups[0] === 2) {
    const pair = [...counts.entries()].find(([, n]) => n === 2)![0];
    if (pair === 1 || pair >= 11) return "jacks";
  }
  return "none";
}

/**
 * A simple, close-to-optimal hold (for the "Hint" button and the tests):
 * keep made hands, 4 to a royal/flush/straight, high pairs, any pair,
 * 3 to a royal, then high cards.
 */
export function vpHint(h: Card[]): boolean[] {
  const made = vpEval(h);
  const all = [true, true, true, true, true];
  if (made === "royal" || made === "sflush" || made === "full" || made === "flush" || made === "straight") return all;
  const counts = new Map<number, number[]>();
  h.forEach((c, i) => counts.set(c.r, [...(counts.get(c.r) ?? []), i]));
  const keep = (idx: number[]) => h.map((_, i) => idx.includes(i));
  if (made === "four" || made === "three" || made === "twopair") return keep([...counts.values()].filter((v) => v.length >= 2).flat());
  const high = (r: number) => r === 1 || r >= 11;
  const royalRank = (r: number) => r === 1 || r >= 10;
  // 4 to a royal flush
  for (const s of SUITS) {
    const idx = h.map((c, i) => (c.s === s && royalRank(c.r) ? i : -1)).filter((i) => i >= 0);
    if (idx.length >= 4) return keep(idx);
  }
  if (made === "jacks") return keep([...counts.values()].filter((v) => v.length === 2).flat());
  // 4 to a flush
  for (const s of SUITS) {
    const idx = h.map((c, i) => (c.s === s ? i : -1)).filter((i) => i >= 0);
    if (idx.length === 4) return keep(idx);
  }
  // 3 to a royal flush
  for (const s of SUITS) {
    const idx = h.map((c, i) => (c.s === s && royalRank(c.r) ? i : -1)).filter((i) => i >= 0);
    if (idx.length === 3) return keep(idx);
  }
  // 4 to an open straight
  const uniq = [...new Set(h.map((c) => c.r))].sort((a, b) => a - b);
  for (let lo = 1; lo <= 10; lo++) {
    const want = [0, 1, 2, 3].map((k) => (lo + k === 14 ? 1 : lo + k));
    if (want.every((r) => uniq.includes(r)) && lo >= 2 && lo <= 9) return keep(want.map((r) => h.findIndex((c) => c.r === r)));
  }
  // low pair
  const pair = [...counts.values()].find((v) => v.length === 2);
  if (pair) return keep(pair);
  // high cards (two at most, suited first)
  const hi = h.map((c, i) => (high(c.r) ? i : -1)).filter((i) => i >= 0);
  return keep(hi.slice(0, 2));
}

/* ───────── Hi-Lo ───────── */
export const HILO_RTP = 0.97;
export const HILO_MAX = 1000;
/** Chance the next card is higher-or-same / lower-or-same than `r` (A low, K high; each rank equally likely). */
export const hiloChance = (r: number, dir: "hi" | "lo") => (dir === "hi" ? (14 - r) / 13 : r / 13);
export const hiloMult = (r: number, dir: "hi" | "lo") => Math.floor((HILO_RTP / hiloChance(r, dir)) * 100) / 100;
export const hiloWins = (from: number, to: number, dir: "hi" | "lo") => (dir === "hi" ? to >= from : to <= from);

/* ───────── Scratch tickets ───────── */
export const SCRATCH_SYMBOLS = ["◈", "♛", "7", "♦", "♣", "♥", "★", "🍒"];
/** Multipliers of the ticket price and their odds (RTP ≈ 95%). */
export const SCRATCH_PRIZES: { mult: number; p: number; sym: string }[] = [
  { mult: 1000, p: 1 / 50_000, sym: "◈" },
  { mult: 100, p: 1 / 2_000, sym: "♛" },
  { mult: 20, p: 1 / 200, sym: "7" },
  { mult: 5, p: 1 / 40, sym: "♦" },
  { mult: 2, p: 1 / 10, sym: "♣" },
  { mult: 1, p: 0.455, sym: "♥" },
];
export const scratchRtp = () => SCRATCH_PRIZES.reduce((t, x) => t + x.mult * x.p, 0);
export type ScratchTicket = { cells: string[]; mult: number; sym: string | null };
/** A ticket of 9 cells: three of the prize's symbol when it wins, never three of anything otherwise. */
export function scratchTicket(rng: Rng = Math.random): ScratchTicket {
  let r = rng();
  let prize: (typeof SCRATCH_PRIZES)[number] | null = null;
  for (const x of SCRATCH_PRIZES) {
    if (r < x.p) {
      prize = x;
      break;
    }
    r -= x.p;
  }
  const cells: string[] = [];
  const count = new Map<string, number>();
  if (prize) {
    for (let i = 0; i < 3; i++) cells.push(prize.sym);
    count.set(prize.sym, 3);
  }
  const filler = SCRATCH_SYMBOLS.filter((s) => s !== prize?.sym);
  while (cells.length < 9) {
    const s = filler[Math.floor(rng() * filler.length)];
    if ((count.get(s) ?? 0) >= 2) continue;
    count.set(s, (count.get(s) ?? 0) + 1);
    cells.push(s);
  }
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return { cells, mult: prize?.mult ?? 0, sym: prize?.sym ?? null };
}

/* ───────── Shared ───────── */
export type QuickId = "baccarat" | "videopoker" | "hilo" | "scratch";
/** Bets in the main room and in the VIP salon. */
export const MAIN_BETS = [10, 50, 100, 500, 1_000, 5_000, 10_000, 50_000, 100_000];
export const VIP_BETS = [10_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000];
/** The VIP salon opens at VIP Gold (level 10). */
export const VIP_LEVEL = 10;
/** Fair-play limit used by the ranking (highest return per stake). */
export const MAX_RETURN_QUICK: Record<QuickId, number> = { baccarat: 25, videopoker: 801, hilo: HILO_MAX + 1, scratch: 1001 };
