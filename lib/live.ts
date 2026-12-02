import { useEffect, useState, useSyncExternalStore } from "react";
import { dayNumber, today } from "./clock";
import { royal } from "./royal";
import { openSkins, type SkinId } from "./skins";

/**
 * The "alive" bits of the casino: how many players are online right now
 * (real count, from /api/online), the weekend happy hour (XP ×2, Friday to
 * Sunday 20:00–22:00 local time) and the machine of the day (XP ×2 on it).
 */
let online = 0;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function deviceId() {
  try {
    let id = localStorage.getItem("chrysonyx:device");
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem("chrysonyx:device", id);
    }
    return id;
  } catch {
    return null;
  }
}

/** Same switch as the visit stats in Settings ("royalace:no-stats"). */
function noStats() {
  try {
    return localStorage.getItem("royalace:no-stats") === "1";
  } catch {
    return false;
  }
}

async function beat() {
  const id = deviceId();
  if (!id || document.visibilityState !== "visible") return;
  try {
    const w = royal.take();
    const r = await fetch("/api/online", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, stats: noStats() ? 0 : 1, w }) }).then((x) => x.json());
    royal.sent(w);
    royal.update(r.royal, Number(r.won) || 0);
    if (typeof r.online === "number" && r.online > 0) {
      online = r.online;
      emit();
    }
  } catch {}
}

export const live = {
  online: () => online,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** Once, in the browser. */
  start() {
    if (started || typeof window === "undefined") return;
    started = true;
    royal.start();
    void beat();
    window.setInterval(() => void beat(), 90_000);
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && void beat());
  },
};

export const useOnline = () => useSyncExternalStore(live.subscribe, live.online, () => 0);

/* ── Happy hour ── */
export const HAPPY_DAYS = [5, 6, 0]; // Friday, Saturday, Sunday
export const HAPPY_FROM = 20;
export const HAPPY_TO = 22;
export const HAPPY_MULT = 2;

/** Now or next happy hour (local time). */
export function happyHour(now = new Date()) {
  const at = (d: Date, h: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime();
  const t = now.getTime();
  if (HAPPY_DAYS.includes(now.getDay()) && t >= at(now, HAPPY_FROM) && t < at(now, HAPPY_TO)) return { active: true, ends: at(now, HAPPY_TO), starts: at(now, HAPPY_FROM) };
  for (let i = 0; i < 8; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (HAPPY_DAYS.includes(d.getDay()) && at(d, HAPPY_FROM) > t) return { active: false, ends: at(d, HAPPY_TO), starts: at(d, HAPPY_FROM) };
  }
  return { active: false, ends: 0, starts: 0 };
}
export const happyMult = () => (typeof window !== "undefined" && happyHour().active ? HAPPY_MULT : 1);

/* ── Machine of the day ── */
export function machineOfDay(key = today()): SkinId {
  const ids = openSkins(key);
  const n = dayNumber(key);
  return ids[(((n * 5 + 2) % ids.length) + ids.length) % ids.length];
}
let currentMachine = "";
/** The slot screen says which machine is on. */
export const setCurrentMachine = (id: string) => {
  currentMachine = id;
};
export const machineMult = () => (typeof window !== "undefined" && currentMachine && currentMachine === machineOfDay() ? 2 : 1);

/** Re-renders every second while an event countdown is shown. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}
