import { useSyncExternalStore } from "react";
import { isNextDay, today } from "./clock";
import { wallet } from "./wallet";
import { progressionStore } from "./progression";
import { shop, type ShopItem } from "./shop";
import { DAILY_POINTS, season } from "./season";

/**
 * Daily bonus: a 7-day login streak. 5,000 on day 1, +2,500 each day in a
 * row, and on day 7 the big chest (50,000 and a mystery shop item). Miss a
 * day and the streak starts again at day 1; after day 7 a new week begins.
 */
export const DAILY_BASE = 5000;
export const DAILY_STEP = 2500;
export const DAILY_MAX_DAYS = 7;
export const DAILY_CHEST = 50_000;
export type VipTier = {
  id: string;
  label: string;
  minLevel: number;
  dailyBonus: number;
};

export const VIP_TIERS: VipTier[] = [
  { id: "bronze", label: "Bronze", minLevel: 1, dailyBonus: 0 },
  { id: "silver", label: "Silver", minLevel: 5, dailyBonus: 5000 },
  { id: "gold", label: "Gold", minLevel: 10, dailyBonus: 12000 },
  { id: "platinum", label: "Platinum", minLevel: 20, dailyBonus: 25000 },
  { id: "kingpin", label: "Kingpin", minLevel: 35, dailyBonus: 50000 },
];

export function vipTierForLevel(level: number): VipTier {
  return [...VIP_TIERS]
    .reverse()
    .find((tier) => level >= tier.minLevel) ?? VIP_TIERS[0];
}

export function nextVipTier(level: number): VipTier | null {
  return VIP_TIERS.find((tier) => level < tier.minLevel) ?? null;
}

export type DailyState = { lastClaim: string | null; streak: number };
const EMPTY: DailyState = { lastClaim: null, streak: 0 };

/** Day of the current week of the streak (1 to 7). */
export const cycleDay = (streakDay: number) => ((Math.max(streakDay, 1) - 1) % DAILY_MAX_DAYS) + 1;
/** Chips for a day of the streak (day 7: the chest). */
export const dailyReward = (streakDay: number) => {
  const d = cycleDay(streakDay);
  return d === DAILY_MAX_DAYS ? DAILY_CHEST : DAILY_BASE + DAILY_STEP * (d - 1);
};

/** Peut-on réclamer aujourd'hui, et quel jour de la série serait-ce ? */
export function dailyStatus(
  state: DailyState,
  day: string,
  level = 1,
) {
  if (state.lastClaim === day) {
    return { canClaim: false, streakDay: state.streak, reward: 0 };
  }

  // One missed day is forgiven by a streak freeze (bought in the shop).
  const saved = !!state.lastClaim && state.streak > 0 && shop.get().freezes > 0 && isNextDay(state.lastClaim, prevDay(day));
  const streakDay =
    state.lastClaim && (isNextDay(state.lastClaim, day) || saved)
      ? state.streak + 1
      : 1;

  const vip = vipTierForLevel(level);

  return {
    canClaim: true,
    streakDay,
    reward: dailyReward(streakDay) + vip.dailyBonus,
    /** A streak freeze will be used by this claim. */
    freeze: saved && !isNextDay(state.lastClaim!, day),
  };
}

/** The day before ("2026-12-02" → "2026-12-01"). */
function prevDay(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

const KEY = "royalace:daily";
let state: DailyState = EMPTY;
let hydrated = false;
let lastChestItem: ShopItem | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
};

export const dailyStore = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  hydrate() {
    if (hydrated) return;
    hydrated = true;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        state = {
          lastClaim: typeof d.lastClaim === "string" ? d.lastClaim : null,
          streak: Number.isInteger(d.streak) && d.streak > 0 ? d.streak : 0,
        };
      }
    } catch {}
    emit();
  },
  /** Réclame le bonus du jour. Renvoie le nombre de chips gagnées (0 si déjà réclamé). */
  claim(): number {
  const day = today();
  const progression = progressionStore.get();
  const st = dailyStatus(state, day, progression.level);

  if (!st.canClaim) return 0;

  state = { lastClaim: day, streak: st.streakDay };
  persist();
  if ("freeze" in st && st.freeze) shop.useFreeze();
  wallet.add(st.reward);
  // Day 7: the chest also holds a shop item you don't have yet.
  lastChestItem = cycleDay(st.streakDay) === DAILY_MAX_DAYS ? shop.freeChest() : null;
  season.add(DAILY_POINTS);
  emit();
  return st.reward;
},
  /** The item found in the day-7 chest just claimed (null otherwise). */
  lastChest: () => lastChestItem,
  /** Pour les tests. */
  _reset() {
    state = EMPTY;
    hydrated = false;
    emit();
  },
};

export const useDaily = () => useSyncExternalStore(dailyStore.subscribe, dailyStore.get, () => EMPTY);