import { useEffect, useState, useSyncExternalStore } from "react";
import { adventStatus } from "./advent";
import { today } from "./clock";
import { cloud } from "./cloud";
import { dailyStatus, dailyStore } from "./daily";
import { useBoard } from "./leaderboard";
import { useProgression } from "./progression";

/**
 * The notification centre: what the server wrote for this player (friend
 * requests, gifts, duels, trophies) and what is waiting on this device
 * (daily bonus, advent door). "Read" is a time kept on the device.
 */
export type InboxItem = { kind: string; text: string; at: number; ref?: string };
const READ_KEY = "chrysonyx:inbox-read";

let items: InboxItem[] = [];
let readAt = 0;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const inbox = {
  get: () => items,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  readAt: () => readAt,
  async refresh() {
    if (typeof window === "undefined") return;
    if (!loaded) {
      loaded = true;
      try {
        readAt = Number(localStorage.getItem(READ_KEY)) || 0;
      } catch {}
    }
    if (!cloud.get().linked) return;
    try {
      const r = await fetch("/api/inbox", { cache: "no-store" }).then((x) => x.json());
      items = Array.isArray(r.items) ? r.items : [];
      emit();
    } catch {}
  },
  markRead() {
    readAt = Date.now();
    try {
      localStorage.setItem(READ_KEY, String(readAt));
    } catch {}
    emit();
  },
  /** Once: refresh on sign-in and every 2 minutes while the app is open. */
  start() {
    if (typeof window === "undefined") return;
    let was = false;
    cloud.subscribe(() => {
      const on = cloud.get().linked;
      if (on && !was) void inbox.refresh();
      was = on;
    });
    void inbox.refresh();
    window.setInterval(() => document.visibilityState === "visible" && void inbox.refresh(), 2 * 60_000);
  },
};

/** Things waiting on this device, shown at the top of the centre. */
export function useLocalNotices() {
  const daily = useSyncExternalStore(dailyStore.subscribe, dailyStore.get, () => dailyStore.get());
  const prog = useProgression();
  const me = useBoard().me;
  const [day, setDay] = useState("");
  useEffect(() => setDay(today()), []);
  if (!day) return [] as { kind: string; text: string }[];
  const out: { kind: string; text: string }[] = [];
  if (dailyStatus(daily, day, prog.level).canClaim) out.push({ kind: "bonus", text: "" });
  const adv = adventStatus(day);
  if (adv.live && adv.ready.length) out.push({ kind: "advent", text: String(adv.ready.length) });
  if (me?.prize) out.push({ kind: "prize", text: String(me.prize.place) });
  return out;
}

export function useInbox() {
  const list = useSyncExternalStore(inbox.subscribe, inbox.get, () => items);
  const local = useLocalNotices();
  const unread = list.filter((x) => x.at > inbox.readAt()).length + local.length;
  return { list, local, unread };
}
