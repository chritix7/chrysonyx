import { useSyncExternalStore } from "react";
import { cloud } from "./cloud";
import { i18n } from "./i18n";

/**
 * Push notifications on this device: registers the service worker, asks
 * permission when the player turns them on, and keeps the subscription
 * known to the server (signed-in players only).
 */
type State = { supported: boolean; state: "off" | "on" | "denied"; needsInstall: boolean };
let state: State = { supported: false, state: "off", needsInstall: false };
const listeners = new Set<() => void>();
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
};

const b64ToBytes = (s: string) => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

async function reg() {
  return navigator.serviceWorker.register("/sw.js").catch(() => null);
}

async function sendSub(sub: PushSubscription) {
  await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "sub", sub: sub.toJSON(), lang: i18n.get() }) });
}

export const push = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** Once, in the browser. */
  async start() {
    if (typeof window === "undefined") return;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    set({ supported, needsInstall: ios && !standalone && !supported, state: supported && Notification.permission === "denied" ? "denied" : "off" });
    if (!("serviceWorker" in navigator)) return;
    const r = await reg();
    if (!r || !supported) return;
    const sub = await r.pushManager.getSubscription().catch(() => null);
    if (sub && Notification.permission === "granted") {
      set({ state: "on" });
      // Keep the server's copy fresh once signed in.
      const sync = () => cloud.get().linked && void sendSub(sub).catch(() => {});
      sync();
      cloud.subscribe(sync);
    }
  },
  /** Ask permission and subscribe (from a tap). */
  async enable() {
    if (!state.supported) return false;
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      set({ state: perm === "denied" ? "denied" : "off" });
      return false;
    }
    const key = (await fetch("/api/push").then((x) => x.json()).catch(() => ({}))) as { key?: string | null };
    if (!key.key) return false;
    const r = (await navigator.serviceWorker.getRegistration()) ?? (await reg());
    if (!r) return false;
    const sub = (await r.pushManager.getSubscription()) ?? (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key.key) }));
    await sendSub(sub);
    set({ state: "on" });
    return true;
  },
  async disable() {
    const r = await navigator.serviceWorker.getRegistration();
    const sub = await r?.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "unsub", endpoint: sub.endpoint }) }).catch(() => {});
      await sub.unsubscribe().catch(() => {});
    }
    set({ state: "off" });
  },
};

export const usePush = () => useSyncExternalStore(push.subscribe, push.get, () => state);
