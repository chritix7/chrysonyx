import { useSyncExternalStore } from "react";
import { album, CARDS } from "./album";
import { careerStore, onRound } from "./career";
import { today } from "./clock";
import { registerMerge, union } from "./cloudMerge";
import { dailyStore } from "./daily";
import { friends } from "./friends";
import { progressionStore } from "./progression";
import { royal } from "./royal";
import { season, SEASON_TIERS, POINTS_PER_TIER } from "./season";
import { shop, SHOP } from "./shop";
import { statsStore } from "./statsStore";

/**
 * Achievements ("Succès"): badges kept for good, read from what the player
 * has done (lifetime stats, level, collection, duels…). Most come as a track
 * of four tiers — bronze, silver, gold, platinum. No chips: they are for
 * showing. Three can be pinned to the public card.
 */
export type Tier = "bronze" | "silver" | "gold" | "platinum";
export const TIERS: Tier[] = ["bronze", "silver", "gold", "platinum"];
export type Track = { id: string; icon: string; en: string; fr: string; unitEn: string; unitFr: string; goals: number[]; value: () => number };

const st = () => statsStore.get() as unknown as Record<string, number>;
const ownedShop = () => shop.get().owned.filter((id) => SHOP.some((i) => i.id === id && i.price > 0)).length;

export const TRACKS: Track[] = [
  { id: "rounds", icon: "◈", en: "Regular", fr: "Habitué", unitEn: "rounds played", unitFr: "manches jouées", goals: [100, 1_000, 10_000, 50_000], value: () => careerStore.get().allRounds },
  { id: "level", icon: "★", en: "Rising star", fr: "Étoile montante", unitEn: "level", unitFr: "niveau", goals: [5, 15, 30, 50], value: () => progressionStore.get().level },
  { id: "biggest", icon: "💰", en: "Big win", fr: "Gros coup", unitEn: "biggest win", unitFr: "plus gros gain", goals: [10_000, 100_000, 1_000_000, 10_000_000], value: () => careerStore.get().biggest?.amount ?? 0 },
  { id: "bj", icon: "21", en: "Blackjack player", fr: "Joueur de blackjack", unitEn: "hands", unitFr: "mains", goals: [50, 500, 2_500, 10_000], value: () => st().bjHands ?? 0 },
  { id: "natural", icon: "♠", en: "Natural", fr: "Naturel", unitEn: "blackjacks", unitFr: "blackjacks", goals: [5, 25, 100, 500], value: () => st().blackjacks ?? 0 },
  { id: "spins", icon: "7", en: "Slot lover", fr: "Fan de machines", unitEn: "spins", unitFr: "tours", goals: [100, 1_000, 5_000, 25_000], value: () => st().spins ?? 0 },
  { id: "jackpots", icon: "♛", en: "Jackpot hunter", fr: "Chasseur de jackpots", unitEn: "slot jackpots", unitFr: "jackpots de machine", goals: [1, 5, 20, 50], value: () => st().jackpots ?? 0 },
  { id: "roulette", icon: "◎", en: "Wheel watcher", fr: "Œil de la roue", unitEn: "spins", unitFr: "tours", goals: [50, 500, 2_500, 10_000], value: () => st().rouletteSpins ?? 0 },
  { id: "straight", icon: "⊙", en: "Straight up", fr: "Plein", unitEn: "straight ups", unitFr: "pleins", goals: [1, 10, 50, 200], value: () => st().rouletteStraights ?? 0 },
  { id: "poker", icon: "♣", en: "Card shark", fr: "Requin du poker", unitEn: "hands won", unitFr: "mains gagnées", goals: [10, 100, 500, 2_000], value: () => st().pokerWins ?? 0 },
  { id: "craps", icon: "⚅", en: "Dice roller", fr: "Lanceur de dés", unitEn: "rolls", unitFr: "lancers", goals: [50, 500, 2_500, 10_000], value: () => st().crapsRolls ?? 0 },
  { id: "penalty", icon: "⚽", en: "Striker", fr: "Buteur", unitEn: "goals", unitFr: "buts", goals: [10, 100, 500, 2_000], value: () => st().penaltyGoals ?? 0 },
  { id: "sports", icon: "🏆", en: "Pundit", fr: "Pronostiqueur", unitEn: "bets won", unitFr: "paris gagnés", goals: [5, 50, 200, 1_000], value: () => st().betsWon ?? 0 },
  { id: "duels", icon: "⚔", en: "Duellist", fr: "Duelliste", unitEn: "duels won", unitFr: "duels gagnés", goals: [1, 10, 50, 200], value: () => friends.get().myDuels.won },
  { id: "friends", icon: "♥", en: "Sociable", fr: "Sociable", unitEn: "friends", unitFr: "amis", goals: [1, 5, 15, 30], value: () => friends.get().friends.length },
  { id: "collection", icon: "♦", en: "Shopper", fr: "Collectionneur", unitEn: "shop items", unitFr: "articles de la boutique", goals: [5, 15, 30, 50], value: ownedShop },
  { id: "album", icon: "❖", en: "Card album", fr: "Album de cartes", unitEn: "cards", unitFr: "cartes", goals: [5, 20, 35, CARDS.length], value: () => album.owned() },
  { id: "streak", icon: "🔥", en: "Faithful", fr: "Fidèle", unitEn: "days in a row", unitFr: "jours d'affilée", goals: [3, 7, 14, 30], value: () => dailyStore.get().streak },
];
/** One-off badges (a single platinum-style medal). */
export type Single = { id: string; icon: string; en: string; fr: string; descEn: string; descFr: string; done: () => boolean };
export const SINGLES: Single[] = [
  { id: "royal", icon: "♛", en: "Crowned", fr: "Couronné", descEn: "Win the Royal Jackpot", descFr: "Remporter le Jackpot Royal", done: () => royal.myWins() > 0 },
  { id: "limited", icon: "✦", en: "Numbered", fr: "Numéroté", descEn: "Own a limited series item", descFr: "Posséder un objet de série limitée", done: () => Object.keys(shop.get().serials).length > 0 },
  { id: "season", icon: "❄", en: "Season champion", fr: "Champion de saison", descEn: "Reach the last tier of a season pass", descFr: "Atteindre le dernier palier d'un pass de saison", done: () => season.get().points >= SEASON_TIERS * POINTS_PER_TIER },
];
export const TOTAL = TRACKS.length * TIERS.length + SINGLES.length;

/** "bj:gold" for a track tier, "royal" for a single. */
export type BadgeId = string;
export const tierReached = (t: Track) => t.goals.filter((g) => t.value() >= g).length;

type State = { unlocked: Record<string, string>; pinned: string[] };
const KEY = "royalace:trophies";
const EMPTY: State = { unlocked: {}, pinned: [] };
let state: State = EMPTY;
let loaded = false;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<State> | null;
    if (s) state = { unlocked: s.unlocked && typeof s.unlocked === "object" ? s.unlocked : {}, pinned: union(s.pinned, []).slice(0, 3) };
  } catch {}
}
function save(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
  emit();
}
registerMerge(KEY, (a, b) => {
  const x = (a ?? {}) as Partial<State>;
  const y = (b ?? {}) as Partial<State>;
  return { unlocked: { ...(y.unlocked ?? {}), ...(x.unlocked ?? {}) }, pinned: union(x.pinned, []).slice(0, 3) };
});

/** Every badge reached right now. */
function reachedNow(): string[] {
  const out: string[] = [];
  for (const t of TRACKS) {
    const n = tierReached(t);
    for (let i = 0; i < n; i++) out.push(`${t.id}:${TIERS[i]}`);
  }
  for (const s of SINGLES) if (s.done()) out.push(s.id);
  return out;
}

export const trophies = {
  get: () => {
    load();
    return state;
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** Looks for new badges; announces each (silently on the first look). */
  check(announce = true) {
    load();
    const day = today();
    const fresh = reachedNow().filter((id) => !state.unlocked[id]);
    if (!fresh.length) return;
    const first = Object.keys(state.unlocked).length === 0;
    const unlocked = { ...state.unlocked };
    fresh.forEach((id) => (unlocked[id] = day));
    save({ ...state, unlocked });
    if (announce && !first) fresh.slice(-2).forEach((id) => window.dispatchEvent(new CustomEvent("royal-ace:trophy", { detail: { id } })));
  },
  /** Once, in the browser: checked after rounds and now and then. */
  start() {
    if (started || typeof window === "undefined") return;
    started = true;
    window.setTimeout(() => trophies.check(false), 4000);
    let t = 0;
    onRound(() => {
      window.clearTimeout(t);
      t = window.setTimeout(() => trophies.check(), 1200);
    });
    window.setInterval(() => trophies.check(), 60_000);
  },
  pin(id: string) {
    load();
    if (!state.unlocked[id]) return;
    const pinned = state.pinned.includes(id) ? state.pinned.filter((x) => x !== id) : [...state.pinned, id].slice(-3);
    save({ ...state, pinned });
  },
  count: () => Object.keys(trophies.get().unlocked).length,
};
export const useTrophies = () => useSyncExternalStore(trophies.subscribe, trophies.get, () => EMPTY);

/** Name, icon and tier of a badge id, for chips and toasts. */
export function badgeInfo(id: string, fr: boolean): { icon: string; name: string; tier: Tier | "single" } | null {
  const [tid, tier] = id.split(":");
  const t = TRACKS.find((x) => x.id === tid);
  if (t && tier && TIERS.includes(tier as Tier)) return { icon: t.icon, name: fr ? t.fr : t.en, tier: tier as Tier };
  const s = SINGLES.find((x) => x.id === id);
  return s ? { icon: s.icon, name: fr ? s.fr : s.en, tier: "single" } : null;
}
export const TIER_NAME: Record<Tier | "single", [string, string]> = { bronze: ["Bronze", "Bronze"], silver: ["Silver", "Argent"], gold: ["Gold", "Or"], platinum: ["Platinum", "Platine"], single: ["Special", "Spécial"] };
