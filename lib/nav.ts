import { useSyncExternalStore } from "react";

/**
 * Which app screen is up on top of the lobby (the phone tab bar lights it).
 * Screens report themselves here; the tab bar asks for one with go().
 */
export type NavView = "lobby" | "rank" | "friends" | "shop" | "profile";
let view: NavView = "lobby";
const listeners = new Set<() => void>();

export const nav = {
  get: () => view,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** A screen opened or closed. */
  set(v: NavView) {
    if (v === view) return;
    view = v;
    listeners.forEach((l) => l());
  },
  /** Open a screen (from the tab bar, a notification…). */
  go(v: NavView) {
    window.dispatchEvent(new CustomEvent("royal-ace:nav", { detail: v }));
  },
};

export const useNav = () => useSyncExternalStore(nav.subscribe, nav.get, () => "lobby" as NavView);
