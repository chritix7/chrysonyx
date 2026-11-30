import { useSyncExternalStore } from "react";
import { careerStore } from "./career";
import { cloud } from "./cloud";
import { DISPLAY_DOMAIN } from "./domain";
import { wallet } from "./wallet";

/**
 * Referrals in the browser: keeps the code from an invite link
 * (?ref=CODE), and once the newcomer is signed in and has played 20
 * rounds, tells the server (both players then get their prize).
 */
const KEY = "chrysonyx:ref";
export const REF_ROUNDS = 20;
type State = { code: string | null; count: number; prize: number; reward: number };
let state: State = { code: null, count: 0, prize: 0, reward: 50_000 };
const listeners = new Set<() => void>();
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
};

let started = false;
let applying = false;
async function tryApply() {
  if (applying || !cloud.get().linked) return;
  let code: string | null = null;
  try {
    code = localStorage.getItem(KEY);
  } catch {}
  if (!code || careerStore.get().allRounds < REF_ROUNDS) return;
  applying = true;
  try {
    const r = await fetch("/api/referral", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "apply", code }) });
    // Done, or never possible (own code, old account, already referred): forget it.
    if (r.ok || [400, 404, 409].includes(r.status)) localStorage.removeItem(KEY);
    if (r.ok) void referral.refresh();
  } catch {}
  applying = false;
}

export const referral = {
  get: () => state,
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
    try {
      const url = new URL(location.href);
      const ref = url.searchParams.get("ref");
      if (ref && /^[A-Za-z0-9]{4,8}$/.test(ref)) {
        if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, ref.toUpperCase());
        url.searchParams.delete("ref");
        history.replaceState(history.state, "", url.pathname + url.search + url.hash);
      }
    } catch {}
    cloud.subscribe(() => void tryApply());
    careerStore.subscribe(() => void tryApply());
    void tryApply();
  },
  async refresh() {
    if (!cloud.get().linked) return;
    try {
      const r = await fetch("/api/referral", { cache: "no-store" }).then((x) => x.json());
      if (r.code) set({ code: r.code, count: r.count ?? 0, prize: r.prize ?? 0, reward: r.reward ?? 50_000 });
    } catch {}
  },
  link: () => (state.code ? `https://${DISPLAY_DOMAIN}/?ref=${state.code}` : `https://${DISPLAY_DOMAIN}`),
  async claim() {
    const r = await fetch("/api/referral", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "claim" }) }).then((x) => x.json());
    if (r.amount > 0) wallet.add(r.amount);
    set({ prize: 0 });
    return r.amount as number;
  },
  /** The share sheet (or a copy of the link). */
  async share(fr: boolean): Promise<"shared" | "copied" | "failed"> {
    const url = referral.link();
    const text = fr
      ? `Rejoins-moi sur Chrysonyx, le casino gratuit en jetons virtuels : on gagne chacun ◈ ${state.reward.toLocaleString("en-US")} !`
      : `Join me on Chrysonyx, the free virtual-chip casino: we each get ◈ ${state.reward.toLocaleString("en-US")}!`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Chrysonyx", text, url });
        return "shared";
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      return "copied";
    } catch {
      return "failed";
    }
  },
};

export const useReferral = () => useSyncExternalStore(referral.subscribe, referral.get, () => state);
