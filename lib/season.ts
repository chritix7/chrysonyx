import { useSyncExternalStore } from "react";
import { onRound } from "./career";
import { today } from "./clock";
import { shop } from "./shop";
import { wallet } from "./wallet";

/**
 * The free season pass: a new season every two months (the first one,
 * Winter, starts on 1 December 2026). Every round played earns a point,
 * the daily bonus a few more; tiers unlock chips and, every ten tiers,
 * an exclusive item. Kept with the rest of the progress (cloud-synced).
 */
export const SEASON_TIERS = 30;
export const POINTS_PER_TIER = 50;
export const DAILY_POINTS = 15;

const NAMES: [string, string][] = [
  ["Winter", "Hiver"],
  ["Renewal", "Renouveau"],
  ["Spring", "Printemps"],
  ["Summer", "Été"],
  ["Sunset", "Soleil couchant"],
  ["Autumn", "Automne"],
];

/** The season a day falls in: id ("2026-12"), names, first and last day. */
export function seasonOf(key = today()) {
  const [y, m] = key.split("-").map(Number);
  const months = y * 12 + (m - 1) - (2026 * 12 + 11); // months since December 2026
  const idx = Math.floor(Math.max(0, months) / 2);
  const startM = 2026 * 12 + 11 + idx * 2;
  const sy = Math.floor(startM / 12);
  const sm = (startM % 12) + 1;
  const end = new Date(Date.UTC(sy, sm - 1 + 2, 1)); // first day after the season
  const [en, fr] = NAMES[idx % NAMES.length];
  return { id: `${sy}-${String(sm).padStart(2, "0")}`, index: idx, en, fr, ends: end.getTime() };
}

export type SeasonReward = { chips: number; item?: string; label?: [string, string] };

/** What a tier gives (exclusive items for Winter; chips otherwise). */
export function seasonReward(tier: number, seasonIndex = 0): SeasonReward {
  const winter = seasonIndex % NAMES.length === 0;
  if (tier === SEASON_TIERS) return { chips: 250_000, ...(winter ? { item: "title:wchamp", label: ["Winter Champion title", "Titre Champion d'Hiver"] as [string, string] } : {}) };
  if (tier === 20 && winter) return { chips: 60_000, item: "title:frost", label: ["Frost Royal title", "Titre Frost Royal"] };
  if (tier === 10 && winter) return { chips: 30_000, item: "av:snowflake", label: ["Snowflake avatar", "Avatar Flocon"] };
  if (tier % 5 === 0) return { chips: 20_000 * (tier / 5) };
  return { chips: 2_000 + tier * 400 };
}

const KEY = "royalace:season";
type State = { id: string; points: number; claimed: number[] };
let state: State = { id: "", points: 0, claimed: [] };
let hydrated = false;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "null") as State | null;
    if (d && typeof d.id === "string") state = { id: d.id, points: Number(d.points) || 0, claimed: Array.isArray(d.claimed) ? d.claimed.filter(Number.isInteger) : [] };
  } catch {}
  roll();
}
function roll() {
  const id = seasonOf().id;
  if (state.id !== id) {
    state = { id, points: 0, claimed: [] };
    persist();
  }
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
}

export const tierOf = (points: number) => Math.min(SEASON_TIERS, Math.floor(points / POINTS_PER_TIER));

export const season = {
  get: () => {
    hydrate();
    return state;
  },
  subscribe(l: () => void) {
    hydrate();
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** Once, in the browser: every settled round is a point. */
  start() {
    if (started || typeof window === "undefined") return;
    started = true;
    hydrate();
    onRound((_g, wagered, net) => {
      if (wagered > 0 || net !== 0) season.add(1);
    });
  },
  add(points: number) {
    hydrate();
    roll();
    state = { ...state, points: state.points + points * shop.seasonMultiplier() };
    persist();
    emit();
  },
  /** Claims every reached tier; returns the chips and the items won. */
  claimAll() {
    hydrate();
    roll();
    const idx = seasonOf().index;
    const reached = tierOf(state.points);
    let chips = 0;
    const items: string[] = [];
    const claimed = [...state.claimed];
    for (let t = 1; t <= reached; t++) {
      if (claimed.includes(t)) continue;
      const r = seasonReward(t, idx);
      chips += r.chips;
      if (r.item) items.push(r.item);
      claimed.push(t);
    }
    if (!chips && !items.length) return { chips: 0, items };
    state = { ...state, claimed };
    persist();
    wallet.add(chips);
    items.forEach((i) => shop.grant(i));
    emit();
    return { chips, items };
  },
};

export const useSeason = () => useSyncExternalStore(season.subscribe, season.get, () => state);
