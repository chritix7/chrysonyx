import { useSyncExternalStore } from "react";
import { DAY_XP_MULT, gameOfDay, gameOfEvent } from "./gameOfDay";
import { happyMult, machineMult } from "./live";
import { onEvent, type GameEvent } from "./events";
import { wallet } from "./wallet";
import { sfx } from "./sound";
import { shop } from "./shop";

/**
 * Progression permanente : XP et niveaux.
 * Le magasin écoute les événements déjà émis par les jeux.
 */

export type ProgressionState = {
  xp: number;
  level: number;
  totalSpins: number;
  totalHands: number;
  totalWins: number;
  totalBonuses: number;
  totalVaults: number;
  totalJackpots: number;
};

const EMPTY: ProgressionState = {
  xp: 0,
  level: 1,
  totalSpins: 0,
  totalHands: 0,
  totalWins: 0,
  totalBonuses: 0,
  totalVaults: 0,
  totalJackpots: 0,
};

const KEY = "royalace:progression";
const XP_PER_LEVEL = 500;

const XP_BY_EVENT: Partial<Record<GameEvent, number>> = {
  quickRound: 10,
  quickWin: 25,
  quickBigWin: 150,
  spin: 10,
  slotWin: 25,
  respin: 10,
  wildExpand: 15,
  bonus: 250,
  vault: 400,
  jackpot: 1000,
  gambleWin: 50,
  bjHand: 10,
  bjWin: 30,
  bjBlackjack: 100,
  bjDouble: 50,
  bjSplit: 40,
  bjCorrect: 5,
  rouletteSpin: 10,
  rouletteWin: 25,
  rouletteStraight: 150,
  rouletteZero: 200,
  rouletteLightning: 400,
  rouletteBigWin: 150,
  pokerHand: 12,
  pokerWin: 30,
  pokerBonus: 120,
  pokerFlush: 200,
  pokerBigWin: 300,
  crapsRoll: 8,
  crapsWin: 20,
  crapsPoint: 60,
  crapsHard: 150,
  crapsBigWin: 300,
  penaltyRound: 10,
  penaltyGoal: 8,
  penaltyCashout: 25,
  penaltyBigWin: 300,
  penaltyPerfect: 500,
  betPlaced: 15,
  betCombo: 25,
  betLive: 10,
  betWon: 40,
  betComboWon: 150,
  betBigWin: 300,
  betCashout: 20,
};

let state: ProgressionState = EMPTY;
let hydrated = false;
let listening = false;
const listeners = new Set<() => void>();

export type LevelToast = { key: number; level: number; reward: number };

let toasts: LevelToast[] = [];
let toastKey = 0;

const emit = () => listeners.forEach((listener) => listener());

const pushToast = (level: number, reward: number) => {
  toasts = [...toasts, { key: ++toastKey, level, reward }];
  emit();
};

export const dismissLevelToast = (key: number) => {
  toasts = toasts.filter((toast) => toast.key !== key);
  emit();
};

export const getLevelToasts = () => toasts;

export const subscribeToLevelToasts = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
};

const levelFromXp = (xp: number) => Math.max(1, Math.floor(xp / XP_PER_LEVEL) + 1);

/** Chips paid on reaching a level: 5,000 at level 2, +1,500 a level, up to 60,000. */
export function levelReward(level: number) {
  return Math.min(60000, 5000 + (level - 2) * 1500);
}

function handleEvent(event: GameEvent, amount = 1) {
  const gained = XP_BY_EVENT[event];

  if (!gained) return;

  // XP ×2 boost from the shop, and ×2 on the game of the day.
  // Live events: weekend happy hour, machine of the day (together at most ×4).
  const g = gameOfEvent(event);
  const dayMult = g === gameOfDay() ? DAY_XP_MULT : 1;
  const eventMult = Math.min(4, dayMult * happyMult() * (g === "slots" ? machineMult() : 1));
  const xpGain = gained * amount * shop.xpMultiplier() * eventMult;

  const nextXp = state.xp + xpGain;
  const nextLevel = levelFromXp(nextXp);

  if (nextLevel > state.level) {
    const reward = levelReward(nextLevel);
    wallet.add(reward);
    sfx.win();
    pushToast(nextLevel, reward);
  }

  state = {
    ...state,
    xp: nextXp,
    level: nextLevel,
    totalSpins: state.totalSpins + (event === "spin" ? amount : 0),
    totalHands: state.totalHands + (event === "bjHand" ? amount : 0),
    totalWins:
      state.totalWins +
      ((event === "slotWin" || event === "bjWin" || event === "gambleWin" || event === "rouletteWin" || event === "pokerWin" || event === "crapsWin" || event === "penaltyCashout" || event === "betWon")
        ? amount
        : 0),
    totalBonuses: state.totalBonuses + (event === "bonus" ? amount : 0),
    totalVaults: state.totalVaults + (event === "vault" ? amount : 0),
    totalJackpots: state.totalJackpots + (event === "jackpot" ? amount : 0),
  };

  persist();
  emit();
}

export const progressionStore = {
  get: () => state,

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  hydrate() {
    if (hydrated || typeof window === "undefined") return;
    hydrated = true;

    try {
      const raw = localStorage.getItem(KEY);

      if (raw) {
        const saved = JSON.parse(raw) as Partial<ProgressionState>;

        state = {
          xp: saved.xp ?? 0,
          level: levelFromXp(saved.xp ?? 0),
          totalSpins: saved.totalSpins ?? 0,
          totalHands: saved.totalHands ?? 0,
          totalWins: saved.totalWins ?? 0,
          totalBonuses: saved.totalBonuses ?? 0,
          totalVaults: saved.totalVaults ?? 0,
          totalJackpots: saved.totalJackpots ?? 0,
        };
      }
    } catch {}

    if (!listening) {
      listening = true;
      onEvent(handleEvent);
    }

    emit();
  },

  reset() {
    state = { ...EMPTY };
    persist();
    emit();
  },
};

export const useProgression = () =>
  useSyncExternalStore(
    progressionStore.subscribe,
    progressionStore.get,
    () => EMPTY,
  );

export const xpInLevel = (xp: number) => xp % XP_PER_LEVEL;

export const xpForNextLevel = () => XP_PER_LEVEL;