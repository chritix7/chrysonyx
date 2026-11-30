"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../lib/i18n";
import { useSwipeDown } from "../lib/swipe";

/**
 * "Add to Home Screen": a one-tap install where the browser allows it
 * (Android, Chrome), illustrated steps on iPhone (Safari has no prompt).
 * Offered once after a few minutes on the lobby (again after 14 days if
 * dismissed), and any time from Settings.
 */
type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const SNOOZE_KEY = "chrysonyx:install-snooze";
let deferred: BIP | null = null;

const standalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: fullscreen)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
const isIOS = () => typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);

export default function InstallGuide() {
  const fr = useLang() === "fr";
  const [open, setOpen] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  const drag = useSwipeDown(() => close());
  useEffect(() => {
    const onBip = (e: Event) => {
      e.preventDefault();
      deferred = e as BIP;
      setCanPrompt(true);
    };
    const onAsk = () => setOpen(true);
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("royal-ace:install", onAsk);
    // Offer it once the player has had a look around (phones only).
    let t = 0;
    try {
      const snooze = Number(localStorage.getItem(SNOOZE_KEY)) || 0;
      const phone = window.matchMedia("(max-width: 1023px)").matches;
      if (phone && !standalone() && Date.now() > snooze && localStorage.getItem("royalace:welcome-tour") === "done")
        t = window.setTimeout(() => {
          if (!document.querySelector('[role="dialog"]')) setOpen(true);
        }, 3 * 60_000);
    } catch {}
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("royal-ace:install", onAsk);
      window.clearTimeout(t);
    };
  }, []);
  function close() {
    setOpen(false);
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + 14 * 86400_000));
    } catch {}
  }
  if (!open || typeof document === "undefined") return null;
  const ios = isIOS();
  const installed = standalone();
  const install = async () => {
    if (!deferred) return;
    await deferred.prompt().catch(() => {});
    await deferred.userChoice.catch(() => null);
    deferred = null;
    setCanPrompt(false);
    close();
  };
  const step = (n: number, icon: React.ReactNode, text: React.ReactNode) => (
    <li className="ig-step">
      <span className="ig-step__n">{n}</span>
      <span className="ig-step__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-[13px] leading-snug text-white/80">{text}</span>
    </li>
  );
  return createPortal(
    <div className="app-sheet safe-y fixed inset-0 z-[180] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" translate="no">
      <button type="button" aria-label="Close" onClick={close} className="backdrop-in absolute inset-0 cursor-default bg-black/75" />
      <div className="lb-detail relative w-full max-w-md overflow-hidden">
        <div className="sheet-handle sm:hidden" {...drag} aria-hidden="true">
          <span />
        </div>
        <div className="px-5 pb-5 pt-4 max-sm:pt-1">
          <div className="flex items-center gap-3" {...drag}>
            <img src="/icon-192.png?v=2" alt="" width={56} height={56} className="ig-icon" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#d7b45b]/80">{fr ? "Appli" : "App"}</p>
              <h2 className="font-display gold-text text-xl font-bold tracking-[0.06em]">{fr ? "Chrysonyx sur ton écran d'accueil" : "Chrysonyx on your home screen"}</h2>
            </div>
            <button type="button" onClick={close} aria-label="Close" className="rl-icon-key">
              ✕
            </button>
          </div>
          <p className="mt-2 text-[12px] leading-snug text-white/55">
            {fr ? "Plein écran comme une vraie appli, ouverture en un geste, et les notifications de tes amis." : "Full screen like a real app, one tap to open, and your friends' notifications."}
          </p>
          {installed ? (
            <p className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-center text-[12.5px] text-emerald-200">{fr ? "C'est déjà fait : tu utilises l'appli ✓" : "Already done: you're using the app ✓"}</p>
          ) : canPrompt ? (
            <button type="button" onClick={() => void install()} className="lb-play mt-4 w-full">
              {fr ? "Installer l'appli" : "Install the app"}
            </button>
          ) : ios ? (
            <ol className="mt-4 space-y-2">
              {step(
                1,
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v12M8 7l4-4 4 4" />
                  <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
                </svg>,
                fr ? <>Touche <b className="text-white">Partager</b> en bas de Safari</> : <>Tap <b className="text-white">Share</b> at the bottom of Safari</>,
              )}
              {step(
                2,
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <rect x="4" y="4" width="16" height="16" rx="4" />
                  <path d="M12 8.5v7M8.5 12h7" />
                </svg>,
                fr ? <>Choisis <b className="text-white">Sur l&apos;écran d&apos;accueil</b> (fais défiler si besoin)</> : <>Choose <b className="text-white">Add to Home Screen</b> (scroll if needed)</>,
              )}
              {step(3, <span className="text-[13px] font-black">OK</span>, fr ? <>Touche <b className="text-white">Ajouter</b> en haut à droite</> : <>Tap <b className="text-white">Add</b> at the top right</>)}
            </ol>
          ) : (
            <ol className="mt-4 space-y-2">
              {step(1, <span className="text-[17px] leading-none">⋮</span>, fr ? <>Ouvre le menu du navigateur</> : <>Open the browser menu</>)}
              {step(2, <span className="text-[15px] leading-none">＋</span>, fr ? <>Choisis <b className="text-white">Installer l&apos;application</b> ou <b className="text-white">Ajouter à l&apos;écran d&apos;accueil</b></> : <>Choose <b className="text-white">Install app</b> or <b className="text-white">Add to Home screen</b></>)}
            </ol>
          )}
          {ios && !installed && (
            <div className="ig-arrow" aria-hidden="true">
              <span>{fr ? "Partager est ici" : "Share is here"}</span>↓
            </div>
          )}
          <button type="button" onClick={close} className="mt-3 w-full text-center text-[11px] font-bold uppercase tracking-[0.2em] text-white/40">
            {fr ? "Plus tard" : "Later"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
