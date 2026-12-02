import { useSyncExternalStore } from "react";
import { careerStore } from "./career";
import { cloud } from "./cloud";
import { duel } from "./duel";
import { progressionStore } from "./progression";
import { shop } from "./shop";
import { wallet } from "./wallet";

/**
 * Friends, gifts and duels in the browser (server: /api/friends, /api/duels).
 * Also keeps this player's public card fresh (level, VIP, avatar, game
 * being played), which is what friends see and how "online" is known.
 */
export type Friend = { id: string; nick: string; level: number; vip: string; avatar: string; frame?: string; game: string; online: boolean; seen: number; week: number | null; gifted: boolean; founder: boolean };
export type Gift = { from: string; amount: number; at: number };
export type DuelView = {
  id: string;
  mine: boolean;
  opp: string;
  oppId: string;
  machine: string;
  bet: number;
  spins: number;
  at: number;
  state: "open" | "declined" | "done";
  me: number | null;
  them: number | null;
  winner: "me" | "them" | "tie" | null;
  prize: number;
};
export type PublicCard = {
  id: string;
  nick: string;
  founder: boolean;
  friend: boolean;
  you: boolean;
  week: { score: number | null; rank: number };
  cups: number;
  trophies: { week: string; place: 1 | 2 | 3; score: number }[];
  duels: { won: number; lost: number };
  limited?: Record<string, number>;
  pub: { badges?: string[]; level?: number; vip?: string; avatar?: string; frame?: string; title?: string; card?: string; since?: string; rounds?: number; biggest?: number; game?: string };
  online: boolean;
};
type State = { loaded: boolean; loading: boolean; error: string; nick: string | null; friends: Friend[]; incoming: Friend[]; outgoing: Friend[]; gifts: Gift[]; duels: DuelView[]; myDuels: { won: number; lost: number; tied: number } };

let state: State = { loaded: false, loading: false, error: "", nick: null, friends: [], incoming: [], outgoing: [], gifts: [], duels: [], myDuels: { won: 0, lost: 0, tied: 0 } };
const listeners = new Set<() => void>();
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
};

async function call<T>(url: string, body?: Record<string, unknown>): Promise<T> {
  const r = await fetch(url, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  const d = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(d.error || "unavailable");
  return d;
}

/** What this player is doing ("slots:classic" names the machine). */
function gameNow() {
  const g = location.hash.slice(1) || "lobby";
  if (g !== "slots") return g;
  try {
    return `slots:${localStorage.getItem("royalace:skin") || "miami"}`;
  } catch {
    return g;
  }
}

/** The achievements pinned to the public card (read straight from storage). */
function pinnedBadges(): string[] {
  try {
    const p = JSON.parse(localStorage.getItem("royalace:trophies") ?? "null")?.pinned;
    return Array.isArray(p) ? p.filter((x) => typeof x === "string").slice(0, 3) : [];
  } catch {
    return [];
  }
}

/** This player's public card: what friends see. */
async function sendPub() {
  if (!cloud.get().linked) return;
  const prog = progressionStore.get();
  const sh = shop.get();
  const c = careerStore.get();
  const pub = {
    level: prog.level,
    avatar: sh.avatar,
    frame: sh.frame,
    title: sh.title,
    card: sh.card,
    since: c.since,
    rounds: c.allRounds,
    biggest: c.biggest?.amount ?? 0,
    game: document.visibilityState === "visible" ? gameNow() : "",
    badges: pinnedBadges(),
  };
  try {
    await call("/api/friends", { op: "pub", pub });
  } catch {}
}

let started = false;
export const friends = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** Once, in the browser: presence every 4 minutes while the app is open. */
  start() {
    if (started || typeof window === "undefined") return;
    started = true;
    let was = false;
    cloud.subscribe(() => {
      const on = cloud.get().linked;
      if (on && !was) {
        void sendPub();
        void friends.refresh();
      }
      was = on;
    });
    window.setInterval(() => document.visibilityState === "visible" && cloud.get().linked && void friends.refresh(), 2 * 60_000);
    window.setInterval(() => document.visibilityState === "visible" && void sendPub(), 4 * 60_000);
    window.addEventListener("hashchange", () => void sendPub());
    window.addEventListener("royal-ace:slots-machine", () => window.setTimeout(() => void sendPub(), 500));
  },
  async refresh() {
    if (!cloud.get().linked) return set({ loaded: true, error: "signed-out" });
    set({ loading: true });
    try {
      const [f, d] = await Promise.all([
        call<Omit<State, "loaded" | "loading" | "error" | "duels">>("/api/friends"),
        call<{ duels: DuelView[] }>("/api/duels"),
      ]);
      set({ ...f, duels: d.duels, loaded: true, loading: false, error: "" });
    } catch (e) {
      set({ loaded: true, loading: false, error: e instanceof Error ? e.message : "unavailable" });
    }
  },
  async add(nick: string) {
    const r = await call<{ state: "friends" | "sent" }>("/api/friends", { op: "add", nick });
    await friends.refresh();
    return r.state;
  },
  async act(op: "accept" | "decline" | "cancel" | "remove", id: string) {
    await call("/api/friends", { op, id });
    await friends.refresh();
  },
  async gift(id: string) {
    await call("/api/friends", { op: "gift", id });
    set({ friends: state.friends.map((f) => (f.id === id ? { ...f, gifted: true } : f)) });
  },
  async claimGifts() {
    const r = await call<{ amount: number; count: number }>("/api/friends", { op: "claim-gifts" });
    if (r.amount > 0) wallet.add(r.amount);
    set({ gifts: [] });
    return r;
  },
  card: (id: string) => call<{ card: PublicCard }>(`/api/friends?card=${encodeURIComponent(id)}`).then((r) => r.card),

  /* ── duels ── */
  async challenge(id: string, machine: string, bet: number) {
    const r = await call<{ duel: DuelView & { seed: number } }>("/api/duels", { op: "create", id, machine, bet });
    await friends.refresh();
    return r.duel;
  },
  /** Opens the machine and starts counting this duel's spins. */
  async play(id: string) {
    const r = await call<{ duel: DuelView & { seed: number } }>("/api/duels", { op: "start", duel: id });
    const d = r.duel;
    duel.start({ id: d.id, opp: d.opp, machine: d.machine, bet: d.bet, spins: d.spins, seed: d.seed });
    try {
      localStorage.setItem("royalace:skin", d.machine);
    } catch {}
    window.dispatchEvent(new CustomEvent("royal-ace:slots-machine", { detail: d.machine }));
    window.dispatchEvent(new CustomEvent("royal-ace:open-game", { detail: "slots" }));
  },
  /** Sends the duel's total (the spins not played count as nothing). */
  async submit() {
    const a = duel.get();
    if (!a.active) return null;
    try {
      const r = await call<{ duel: DuelView }>("/api/duels", { op: "result", duel: a.active.id, total: Math.floor(a.total) });
      duel.clear();
      void friends.refresh();
      return r.duel;
    } catch (e) {
      // Already sent, expired or gone: nothing left to play.
      if (e instanceof Error && ["closed", "not-found"].includes(e.message)) duel.clear();
      throw e;
    }
  },
  async decline(id: string) {
    await call("/api/duels", { op: "decline", duel: id });
    await friends.refresh();
  },
  async claimDuel(id: string) {
    const r = await call<{ amount: number }>("/api/duels", { op: "claim", duel: id });
    wallet.add(r.amount);
    set({ duels: state.duels.map((d) => (d.id === id ? { ...d, prize: 0 } : d)) });
    return r.amount;
  },
};

export const useFriends = () => useSyncExternalStore(friends.subscribe, friends.get, () => state);
