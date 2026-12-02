import { useSyncExternalStore } from "react";
import { onRound } from "./career";
import { wallet } from "./wallet";

/**
 * The Royal Jackpot on this device: what everyone sees (the pot, the last
 * winners), and the stakes played here since the last heartbeat, which the
 * heartbeat (lib/live.ts) sends to be drawn on the server.
 */
export type RoyalWin = { nick: string | null; amount: number; at: number };
export type RoyalView = { pot: number; last: RoyalWin | null; wins: RoyalWin[]; ready: boolean };

const SEEN = "chrysonyx:rj-seen";
const WINS = "royalace:royal-wins";
let view: RoyalView = { pot: 0, last: null, wins: [], ready: false };
let pending = 0;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const royal = {
  get: () => view,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** Once, in the browser: every staked round feeds the pot. */
  start() {
    if (started || typeof window === "undefined") return;
    started = true;
    onRound((_g, wagered) => {
      if (wagered > 0) pending += wagered;
    });
  },
  /** Stakes to send with the next heartbeat (kept until it went through). */
  take: () => pending,
  sent(n: number) {
    pending = Math.max(0, pending - n);
  },
  /** The heartbeat's answer. */
  update(r: { pot: number; last: RoyalWin | null; wins: RoyalWin[] } | null | undefined, won: number) {
    if (r && typeof r.pot === "number") {
      view = { pot: r.pot, last: r.last ?? null, wins: Array.isArray(r.wins) ? r.wins : [], ready: true };
      emit();
    }
    if (won > 0) {
      wallet.add(won);
      try {
        localStorage.setItem(WINS, String((Number(localStorage.getItem(WINS)) || 0) + 1));
        localStorage.setItem(SEEN, String(view.last?.at ?? Date.now()));
      } catch {}
      window.dispatchEvent(new CustomEvent("royal-ace:royal-win", { detail: { amount: won } }));
      return;
    }
    // Someone else won since this device last looked: tell the player once.
    const last = view.last;
    if (!last) return;
    try {
      const seen = Number(localStorage.getItem(SEEN)) || 0;
      if (last.at > seen) {
        localStorage.setItem(SEEN, String(last.at));
        if (seen > 0 && Date.now() - last.at < 3 * 24 * 3600_000) window.dispatchEvent(new CustomEvent("royal-ace:royal-news", { detail: last }));
      }
    } catch {}
  },
  /** How many times this player won it. */
  myWins() {
    try {
      return Number(localStorage.getItem(WINS)) || 0;
    } catch {
      return 0;
    }
  },
};
export const useRoyal = () => useSyncExternalStore(royal.subscribe, royal.get, () => view);
