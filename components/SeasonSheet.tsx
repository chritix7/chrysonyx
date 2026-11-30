"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../lib/i18n";
import { POINTS_PER_TIER, SEASON_TIERS, season, seasonOf, seasonReward, tierOf, useSeason } from "../lib/season";
import { itemOf } from "../lib/shop";
import { useSwipeDown } from "../lib/swipe";
import { AvatarBadge } from "./Avatar";

const fmt = (n: number) => n.toLocaleString("en-US");
const short = (n: number) => (n >= 1000 ? `${n % 1000 === 0 ? n / 1000 : (n / 1000).toFixed(1)}K` : `${n}`);

/** The free season pass. */
export default function SeasonSheet({ onClose }: { onClose: () => void }) {
  const fr = useLang() === "fr";
  const st = useSeason();
  const drag = useSwipeDown(onClose);
  const [s] = useState(() => seasonOf());
  const [got, setGot] = useState<{ chips: number; items: string[] } | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const tier = tierOf(st.points);
  const into = st.points - tier * POINTS_PER_TIER;
  const toClaim = Array.from({ length: tier }, (_, i) => i + 1).filter((t) => !st.claimed.includes(t)).length;
  const days = Math.max(0, Math.ceil((s.ends - Date.now()) / 86400000));
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="app-sheet safe-y fixed inset-0 z-[150] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" translate="no">
      <button type="button" aria-label="Close" onClick={onClose} className="backdrop-in absolute inset-0 cursor-default bg-black/75" />
      <div className="lb-detail ss relative flex max-h-[min(92dvh,46rem)] w-full max-w-lg flex-col overflow-hidden">
        <div className="sheet-handle sm:hidden" {...drag} aria-hidden="true">
          <span />
        </div>
        <div className="px-5 pt-4 max-sm:pt-1" {...drag}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#d7b45b]/80">
                {fr ? "Passe de saison · gratuit" : "Season pass · free"} · {fr ? `fin dans ${days} j` : `ends in ${days}d`}
              </p>
              <h2 className="font-display gold-text mt-0.5 text-2xl font-bold tracking-[0.08em]">{(fr ? `SAISON ${s.fr}` : `${s.en} SEASON`).toUpperCase()}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="rl-icon-key">
              ✕
            </button>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <span className="ss-tier">{tier}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-white/60">
                {tier >= SEASON_TIERS
                  ? fr
                    ? "Passe terminé, bravo !"
                    : "Pass complete, well done!"
                  : fr
                    ? `Palier ${tier + 1} : ${into} / ${POINTS_PER_TIER} points`
                    : `Tier ${tier + 1}: ${into} / ${POINTS_PER_TIER} points`}
              </p>
              <span className="lb-bar mt-1 block">
                <span style={{ width: `${tier >= SEASON_TIERS ? 100 : (into / POINTS_PER_TIER) * 100}%` }} />
              </span>
            </div>
          </div>
          {got ? (
            <p className="ss-got mt-3">
              +◈ {fmt(got.chips)}
              {got.items.map((i) => ` + ${itemOf(i)?.name ?? i}`).join("")} ✓
            </p>
          ) : (
            toClaim > 0 && (
              <button type="button" onClick={() => setGot(season.claimAll())} className="lb-play mt-3 w-full">
                {fr ? `Récupérer ${toClaim} palier${toClaim > 1 ? "s" : ""}` : `Claim ${toClaim} tier${toClaim > 1 ? "s" : ""}`}
              </button>
            )
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-3">
          <div className="ss-grid">
            {Array.from({ length: SEASON_TIERS }, (_, i) => {
              const t = i + 1;
              const r = seasonReward(t, s.index);
              const done = st.claimed.includes(t);
              const ready = !done && t <= tier;
              const it = r.item ? itemOf(r.item) : null;
              return (
                <div key={t} className={`ss-cell ${done ? "is-done" : ready ? "is-ready" : t <= tier + 1 ? "is-next" : ""} ${it || t % 5 === 0 ? "is-big" : ""}`}>
                  <span className="ss-cell__t">{t}</span>
                  {it ? it.cat === "avatar" ? <AvatarBadge id={it.id} size="sm" /> : <span className="ss-cell__title">{it.glyph}</span> : <span className="ss-cell__icon">◈</span>}
                  <span className="ss-cell__v">{short(r.chips)}</span>
                  {done && <span className="ss-cell__ok">✓</span>}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-center text-[10.5px] leading-snug text-white/40">
            {fr
              ? `Chaque manche jouée = 1 point · bonus du jour = 15 points. Paliers 10, 20 et 30 : objets exclusifs de la saison ${s.fr}. Nouvelle saison tous les 2 mois.`
              : `Every round played = 1 point · daily bonus = 15 points. Tiers 10, 20 and 30: items exclusive to the ${s.en} season. A new season every 2 months.`}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
