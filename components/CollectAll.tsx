"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useAchievements } from "../lib/achievementsStore";
import { useAdvent } from "../lib/advent";
import { useAlbum } from "../lib/album";
import { collectAll, pendingRewards, type Pending, type PendingId } from "../lib/collect";
import { useDaily } from "../lib/daily";
import { useFriends } from "../lib/friends";
import { HAPTIC, haptic } from "../lib/haptics";
import { useLang } from "../lib/i18n";
import { useBoard } from "../lib/leaderboard";
import { useProgression } from "../lib/progression";
import { useSeason } from "../lib/season";
import { sfx } from "../lib/sound";
import { useSwipeDown } from "../lib/swipe";
import { useLocked } from "../lib/wallet";
import { useWeekly } from "../lib/weekly";
import CountUp from "./CountUp";

const fmt = (n: number) => n.toLocaleString("fr-FR").replace(/ | /g, " ");

const P = (d: React.ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);
export const IconGift = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="9" width="16" height="11" rx="1.5" />
    <path d="M3 9h18M12 9v11M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9Zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9Z" />
  </svg>
);
const ICON: Record<PendingId, React.ReactNode> = {
  daily: P(
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    </>,
  ),
  challenges: P(
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="12" cy="12" r="0.8" />
    </>,
  ),
  season: P(<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />),
  weekly: P(
    <>
      <path d="M4 10h16v9.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V10Z" />
      <path d="M4 10c0-3.3 3.6-5.5 8-5.5s8 2.2 8 5.5M10.5 13h3v2.5h-3z" />
    </>,
  ),
  advent: P(
    <>
      <rect x="4" y="5" width="16" height="15" rx="1.5" />
      <path d="M4 10h16M9 3v4M15 3v4M9.5 14h1M13.5 14h1M9.5 17h1" />
    </>,
  ),
  pack: P(
    <>
      <rect x="4" y="5" width="9" height="13" rx="1.8" transform="rotate(-8 8.5 11.5)" />
      <rect x="11" y="5" width="9" height="13" rx="1.8" transform="rotate(8 15.5 11.5)" />
    </>,
  ),
  pages: P(
    <>
      <path d="M4 5.5c3-1 5.5-.8 8 .8 2.5-1.6 5-1.8 8-.8v13c-3-1-5.5-.8-8 .8-2.5-1.6-5-1.8-8-.8v-13Z" />
      <path d="M12 6.3v13" />
    </>,
  ),
  gifts: IconGift,
  duels: P(<path d="M5 19 15.5 8.5M15.5 8.5 14 4l6 6-4.5-1.5ZM19 19 8.5 8.5M8.5 8.5 10 4 4 10l4.5-1.5ZM4 20l2-2M20 20l-2-2" />),
  prize: P(
    <>
      <path d="M8 4h8v4.5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H5.2c.2 2.6 1.4 3.9 3.2 4.3M16 6h2.8c-.2 2.6-1.4 3.9-3.2 4.3M12 12.5V16M8.5 20h7l-.8-4h-5.4l-.8 4Z" />
    </>,
  ),
  scratch: P(
    <>
      <path d="M3.5 7.5a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1V10a2 2 0 0 0 0 4v2.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V14a2 2 0 0 0 0-4V7.5Z" />
      <path d="M9 10.5c1.5-1 2.5.5 4 0s2-1.5 2-1.5M8.5 14c2-1 3 .5 4.5-.3" />
    </>,
  ),
};

/** Every reward waiting, kept up to date as the stores change. */
export function usePending(): Pending[] {
  // Subscribed only to re-render when any of them changes.
  useDaily();
  useAchievements();
  useSeason();
  useWeekly();
  useAdvent();
  useAlbum();
  useFriends();
  useBoard();
  useProgression();
  const [ready, setReady] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    setReady(true);
    // A new day brings new rewards; coming back to the tab checks again.
    const t = window.setInterval(() => tick((n) => n + 1), 60_000);
    const vis = () => document.visibilityState === "visible" && tick((n) => n + 1);
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("royal-ace:scratch-used", vis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("royal-ace:scratch-used", vis);
    };
  }, []);
  return ready ? pendingRewards() : [];
}

/**
 * "Collect all": a gold gift in the header (only when something waits),
 * opening a short list of what is waiting and one button that cashes it all.
 * Also opened from "My space" (royal-ace:collect-open).
 */
export default function CollectAll({ hidePhone = false }: { hidePhone?: boolean }) {
  const fr = useLang() === "fr";
  const list = usePending();
  const locked = useLocked();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ chips: number; cards: number; items: number } | null>(null);
  const drag = useSwipeDown(() => setOpen(false));
  const cash = list.filter((p) => !p.play);
  const total = cash.reduce((a, p) => a + p.chips, 0);

  useEffect(() => {
    const on = () => {
      setDone(null);
      setOpen(true);
    };
    window.addEventListener("royal-ace:collect-open", on);
    return () => window.removeEventListener("royal-ace:collect-open", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  const run = async () => {
    if (busy || locked || !cash.length) return;
    setBusy(true);
    try {
      const r = await collectAll();
      setDone(r);
      sfx.win?.();
      haptic(r.chips >= 100_000 ? HAPTIC.big : HAPTIC.win);
      window.setTimeout(() => setOpen(false), 2200);
    } finally {
      setBusy(false);
    }
  };
  const play = (p: Pending) => {
    setOpen(false);
    if (p.id === "scratch") {
      try {
        localStorage.setItem("royalace:quick-game", "scratch");
      } catch {}
      window.dispatchEvent(new CustomEvent("royal-ace:quick-game", { detail: "scratch" }));
      window.dispatchEvent(new CustomEvent("royal-ace:open-game", { detail: "quick" }));
    }
  };

  const sheet = (
    <div className="app-sheet safe-y fixed inset-0 z-[170] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={fr ? "Tout récupérer" : "Collect all"} translate="no">
      <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="backdrop-in absolute inset-0 cursor-default bg-black/70" />
      <div className="lb-detail ca-sheet relative w-full max-w-md overflow-hidden">
        <div className="sheet-handle sm:hidden" {...drag} aria-hidden="true">
          <span />
        </div>
        <div className="ca-head" {...drag}>
          <span className="ca-head__i">{IconGift}</span>
          <div className="min-w-0">
            <p className="ca-eyebrow">{fr ? "Tout récupérer" : "Collect all"}</p>
            <p className="ca-title">{done ? (fr ? "C'est encaissé !" : "All collected!") : cash.length ? (fr ? `${cash.length} récompense${cash.length > 1 ? "s" : ""} en attente` : `${cash.length} reward${cash.length > 1 ? "s" : ""} waiting`) : fr ? "Rien en attente" : "Nothing waiting"}</p>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="ca-x max-sm:hidden">
            ✕
          </button>
        </div>

        {done ? (
          <div className="ca-done">
            <p className="ca-done__n">
              +<CountUp value={done.chips} format={fmt} duration={900} />
            </p>
            <p className="ca-done__s">
              {fr ? "jetons" : "chips"}
              {done.cards ? ` · ${done.cards} ${fr ? "cartes" : "cards"}` : ""}
              {done.items ? ` · ${done.items} ${fr ? (done.items > 1 ? "objets" : "objet") : done.items > 1 ? "items" : "item"}` : ""}
            </p>
          </div>
        ) : (
          <>
            <ul className="ca-list">
              {list.map((p) => (
                <li key={p.id} className={`ca-row ${p.play ? "is-play" : ""}`}>
                  <span className="ca-row__i">{ICON[p.id]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="ca-row__t">{fr ? p.fr : p.en}</span>
                    {(p.en2 || p.fr2) && <span className="ca-row__s">{fr ? p.fr2 : p.en2}</span>}
                  </span>
                  {p.play ? (
                    <button type="button" className="ca-go" onClick={() => play(p)}>
                      {fr ? "Jouer" : "Play"} ›
                    </button>
                  ) : (
                    <span className="ca-row__v">{p.chips ? `+${fmt(p.chips)}` : "✓"}</span>
                  )}
                </li>
              ))}
              {!list.length && <li className="ca-empty">{fr ? "Tout est déjà récupéré. Reviens demain !" : "Everything is collected. Come back tomorrow!"}</li>}
            </ul>
            {cash.length > 0 && (
              <div className="ca-foot">
                <button type="button" className="ca-cta" disabled={busy || locked} onClick={run}>
                  <span>{locked ? (fr ? "Termine la manche en cours" : "Finish the round first") : fr ? "Tout récupérer" : "Collect all"}</span>
                  {!locked && total > 0 && <span className="ca-cta__v">+{fmt(total)}</span>}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      {cash.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setDone(null);
            setOpen(true);
          }}
          aria-label={fr ? `Tout récupérer (${cash.length})` : `Collect all (${cash.length})`}
          title={fr ? "Tout récupérer" : "Collect all"}
          className={`ui-pill ca-pill ${hidePhone ? "max-sm:!hidden" : ""}`}
          translate="no"
        >
          <span className="ca-pill__i">
            {IconGift}
            <span className="qm-badge">{cash.length > 9 ? "9+" : cash.length}</span>
          </span>
          <span className="hidden xl:inline">{fr ? "Tout récupérer" : "Collect all"}</span>
        </button>
      )}
      {open && typeof document !== "undefined" && createPortal(sheet, document.body)}
    </>
  );
}
