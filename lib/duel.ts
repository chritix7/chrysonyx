import { useSyncExternalStore } from "react";
import { DUEL_SPINS } from "./duelRules";

/**
 * The duel being played on this device. Both players get the same draws:
 * the slot engine reads duelRandom(), a generator seeded by the server,
 * and the jackpots pay their seed values (no progressive pools). Only the
 * choices differ (gamble or not, vault picks). Kept outside the cloud save
 * (no "royalace:" prefix) so a restore can't replay a duel.
 */
export type ActiveDuel = { id: string; opp: string; machine: string; bet: number; spins: number; seed: number };
type State = { active: ActiveDuel | null; done: number; total: number; rng: number };

const KEY = "chrysonyx:duel";
let state: State = { active: null, done: 0, total: 0, rng: 0 };
let hydrated = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "null") as State | null;
    if (d && d.active && typeof d.rng === "number") state = d;
  } catch {}
}
function persist() {
  try {
    if (state.active) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
  } catch {}
}
function set(p: Partial<State>) {
  state = { ...state, ...p };
  persist();
  emit();
}

/** mulberry32: small, fast, and the same on every device. */
function next(): number {
  const a = (state.rng = (state.rng + 0x6d2b79f5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** The slot engine's dice: seeded during a duel, Math.random otherwise. */
export const duelRandom = () => (state.active ? next() : Math.random());

export const duel = {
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
  active: () => {
    hydrate();
    return state.active;
  },
  /** Spins left (0 when the duel can be sent). */
  left: () => (state.active ? Math.max(0, state.active.spins - state.done) : 0),
  start(d: ActiveDuel) {
    hydrate();
    state = { active: { ...d, spins: d.spins || DUEL_SPINS }, done: 0, total: 0, rng: d.seed | 0 };
    persist();
    emit();
  },
  /** A paid spin on the duel machine at the duel bet. */
  onSpin(machine: string, bet: number, won: number) {
    const a = state.active;
    if (!a || machine !== a.machine || bet !== a.bet || state.done >= a.spins) return;
    set({ done: state.done + 1, total: state.total + won, rng: state.rng });
  },
  /** A gamble after a duel spin (+ doubled, − lost). */
  onGamble(delta: number) {
    if (!state.active) return;
    set({ total: Math.max(0, state.total + delta) });
  },
  /** Ends the duel locally (after sending, or when it's gone). */
  clear() {
    state = { active: null, done: 0, total: 0, rng: 0 };
    persist();
    emit();
  },
};

export const useDuel = () => useSyncExternalStore(duel.subscribe, duel.get, () => state);
