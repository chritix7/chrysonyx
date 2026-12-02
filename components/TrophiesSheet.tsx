"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../lib/i18n";
import { useSwipeDown } from "../lib/swipe";
import { badgeInfo, SINGLES, TIER_NAME, TIERS, TOTAL, TRACKS, tierReached, trophies, useTrophies, type Tier } from "../lib/trophies";

const fmt = (n: number) => n.toLocaleString("en-US");

/** A small medal: the badge's icon in its tier's metal. */
export function Medal({ id, fr, size = "md" }: { id: string; fr: boolean; size?: "sm" | "md" }) {
  const b = badgeInfo(id, fr);
  if (!b) return null;
  return (
    <span className={`tr-medal is-${b.tier} is-${size}`} title={`${b.name} · ${TIER_NAME[b.tier][fr ? 1 : 0]}`}>
      {b.icon}
    </span>
  );
}

/** Every achievement: tracks of four tiers, plus the special ones. Tap an earned medal to pin it (3 at most). */
export default function TrophiesSheet({ onClose }: { onClose: () => void }) {
  const fr = useLang() === "fr";
  const st = useTrophies();
  const drag = useSwipeDown(onClose);
  const [, force] = useState(0);
  useEffect(() => {
    trophies.check(false);
    force((n) => n + 1);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const count = Object.keys(st.unlocked).length;
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="app-sheet safe-y fixed inset-0 z-[155] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" translate="no">
      <button type="button" aria-label="Close" onClick={onClose} className="backdrop-in absolute inset-0 cursor-default bg-black/75" />
      <div className="lb-detail relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden">
        <div className="sheet-handle sm:hidden" {...drag} aria-hidden="true">
          <span />
        </div>
        <div className="flex items-start justify-between px-5 pt-4 max-sm:pt-1" {...drag}>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#d7b45b]/80">{`${count} / ${TOTAL}`}</p>
            <h2 className="font-display gold-text mt-0.5 text-2xl font-bold tracking-[0.08em]">{fr ? "SUCCÈS" : "ACHIEVEMENTS"}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rl-icon-key">
            ✕
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          <div className="tr-pins">
            <span className="tr-pins__l">{fr ? "Épinglés sur ta fiche" : "Pinned to your card"}</span>
            {[0, 1, 2].map((i) => (st.pinned[i] ? <Medal key={i} id={st.pinned[i]} fr={fr} /> : <span key={i} className="tr-medal is-empty" />))}
          </div>
          <p className="mb-2 text-[10.5px] text-white/40">{fr ? "Touche une médaille gagnée pour l'épingler (3 maximum). Tes amis la voient sur ta fiche joueur." : "Tap an earned medal to pin it (3 at most). Friends see it on your player card."}</p>
          <ul className="tr-list">
            {TRACKS.map((t) => {
              const n = tierReached(t);
              const v = t.value();
              const next = t.goals[n];
              return (
                <li key={t.id} className="tr-row">
                  <div className="min-w-0 flex-1">
                    <p className="tr-row__name">{fr ? t.fr : t.en}</p>
                    <p className="tr-row__sub">{next !== undefined ? `${fmt(Math.min(v, next))} / ${fmt(next)} ${fr ? t.unitFr : t.unitEn}` : fr ? "Toutes les médailles ✓" : "All medals ✓"}</p>
                    {next !== undefined && (
                      <div className="tr-bar">
                        <span style={{ width: `${Math.min(100, (v / next) * 100)}%` }} />
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {TIERS.map((tier: Tier, i) => {
                      const id = `${t.id}:${tier}`;
                      const on = i < n;
                      return (
                        <button key={tier} type="button" disabled={!on} onClick={() => trophies.pin(id)} className={`tr-medal is-${tier} ${on ? "" : "is-locked"} ${st.pinned.includes(id) ? "is-pinned" : ""}`} aria-label={`${fr ? t.fr : t.en} · ${TIER_NAME[tier][fr ? 1 : 0]}`}>
                          {t.icon}
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
            {SINGLES.map((s) => {
              const on = !!st.unlocked[s.id] || s.done();
              return (
                <li key={s.id} className="tr-row">
                  <div className="min-w-0 flex-1">
                    <p className="tr-row__name">{fr ? s.fr : s.en}</p>
                    <p className="tr-row__sub">{fr ? s.descFr : s.descEn}</p>
                  </div>
                  <button type="button" disabled={!on} onClick={() => trophies.pin(s.id)} className={`tr-medal is-single ${on ? "" : "is-locked"} ${st.pinned.includes(s.id) ? "is-pinned" : ""}`}>
                    {s.icon}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>,
    document.body,
  );
}
