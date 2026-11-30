"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { APP_VERSION, CHANGELOG, shouldShowWhatsNew } from "../lib/changelog";
import { useLang } from "../lib/i18n";
import { useProfile } from "../lib/profile";
import { WELCOME_KEY } from "./WelcomeTour";

/** "What's new": once after an update, or from Settings. */
export default function WhatsNew() {
  const fr = useLang() === "fr";
  const profile = useProfile();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener("royal-ace:whats-new", on);
    return () => window.removeEventListener("royal-ace:whats-new", on);
  }, []);
  useEffect(() => {
    if (!profile.asked) return;
    let tourDone = false;
    try {
      tourDone = localStorage.getItem(WELCOME_KEY) === "done";
    } catch {}
    // A brand-new player (or one still on the welcome tour) gets the welcome, not a list of changes.
    const first = !tourDone || !profile.createdAt || Date.now() - profile.createdAt < 10 * 60_000;
    if (!shouldShowWhatsNew(first)) return;
    // After the daily streak, if it popped up first.
    const t = window.setInterval(() => {
      if (document.querySelector("[data-streak-sheet]")) return;
      window.clearInterval(t);
      setOpen(true);
    }, 1200);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.asked]);
  if (!open || typeof document === "undefined") return null;
  const close = () => setOpen(false);
  return createPortal(
    <div className="safe-y fixed inset-0 z-[175] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" translate="no">
      <button type="button" aria-label="Close" onClick={close} className="backdrop-in absolute inset-0 cursor-default bg-black/75" />
      <div className="lb-detail relative flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden">
        <div className="px-5 pt-5">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#d7b45b]/80">
            {fr ? "Nouveautés" : "What's new"} · v{APP_VERSION}
          </p>
          <h2 className="font-display gold-text mt-1 text-2xl font-bold tracking-[0.1em]">CHRYSONYX</h2>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2 pt-3">
          {CHANGELOG.map((r, i) => (
            <section key={r.v} className={i ? "mt-4 opacity-70" : ""}>
              <p className="rk-champs__h !text-left">
                v{r.v} · {new Date(`${r.date}T12:00:00`).toLocaleDateString(fr ? "fr-FR" : "en-GB", { day: "numeric", month: "long" })}
              </p>
              <ul className="space-y-1.5">
                {(fr ? r.fr : r.en).map((x) => (
                  <li key={x} className="flex gap-2 text-[13px] leading-snug text-white/80">
                    <span className="mt-[0.5em] h-1.5 w-1.5 shrink-0 rotate-45 bg-[#d7b45b]" />
                    {x}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="px-5 py-4" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          <button type="button" onClick={close} className="lb-play w-full">
            {fr ? "C'est parti" : "Let's go"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
