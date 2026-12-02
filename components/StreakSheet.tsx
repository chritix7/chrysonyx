"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { today } from "../lib/clock";
import { cycleDay, DAILY_MAX_DAYS, dailyReward, dailyStatus, dailyStore, useDaily, vipTierForLevel } from "../lib/daily";
import { useLang } from "../lib/i18n";
import { useProgression } from "../lib/progression";
import { useSwipeDown } from "../lib/swipe";
import { useLocked } from "../lib/wallet";
import { useShop, type ShopItem } from "../lib/shop";

const fmt = (n: number) => n.toLocaleString("en-US");

/** The 7-day login streak: one door a day, the big chest on day 7. */
export default function StreakSheet({ onClose }: { onClose: () => void }) {
  const fr = useLang() === "fr";
  const freezes = useShop().freezes;
  const daily = useDaily();
  const prog = useProgression();
  const locked = useLocked();
  const drag = useSwipeDown(onClose);
  const [day] = useState(() => today());
  const [got, setGot] = useState<{ amount: number; item: ShopItem | null } | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const st = dailyStatus(daily, day, prog.level);
  const vip = vipTierForLevel(prog.level).dailyBonus;
  // The day of the week shown as "today": the one to claim, or the one just claimed.
  const todayCycle = cycleDay(st.canClaim ? st.streakDay : daily.streak);
  const claim = () => {
    const amount = dailyStore.claim();
    if (amount) setGot({ amount, item: dailyStore.lastChest() });
  };
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="app-sheet safe-y fixed inset-0 z-[155] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" data-streak-sheet="" translate="no">
      <button type="button" aria-label="Close" onClick={onClose} className="backdrop-in absolute inset-0 cursor-default bg-black/75" />
      <div className="lb-detail relative w-full max-w-md overflow-hidden">
        <div className="sheet-handle sm:hidden" {...drag} aria-hidden="true">
          <span />
        </div>
        <div className="px-5 pb-5 pt-4 max-sm:pt-1">
          <div className="flex items-start justify-between" {...drag}>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#d7b45b]/80">{fr ? "Série de connexion" : "Login streak"}</p>
              <h2 className="font-display gold-text mt-0.5 text-2xl font-bold tracking-[0.08em]">
                {fr ? `JOUR ${todayCycle} SUR 7` : `DAY ${todayCycle} OF 7`}
              </h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="rl-icon-key">
              ✕
            </button>
          </div>
          <div className="sk-grid mt-4">
            {Array.from({ length: DAILY_MAX_DAYS }, (_, i) => {
              const d = i + 1;
              const done = d < todayCycle || (d === todayCycle && !st.canClaim);
              const now = d === todayCycle && st.canClaim;
              const chest = d === DAILY_MAX_DAYS;
              return (
                <div key={d} className={`sk-day ${chest ? "is-chest" : ""} ${done ? "is-done" : ""} ${now ? "is-now" : ""}`}>
                  <span className="sk-day__k">{fr ? `Jour ${d}` : `Day ${d}`}</span>
                  <span className="sk-day__icon" aria-hidden="true">
                    {done ? "✓" : chest ? "🎁" : "◈"}
                  </span>
                  <span className="sk-day__v">{fmt(dailyReward(d) + vip)}</span>
                  {chest && <span className="sk-day__x">{fr ? "+ objet mystère" : "+ mystery item"}</span>}
                </div>
              );
            })}
          </div>
          {got ? (
            <div className="sk-got mt-4">
              <p className="font-display text-[22px] font-bold text-[#f5d778]">+◈ {fmt(got.amount)}</p>
              {got.item && (
                <p className="mt-0.5 text-[12.5px] text-white/75">
                  {fr ? "Dans le coffre : " : "In the chest: "}
                  <b className="text-[#f3e2a6]">{got.item.name}</b>
                </p>
              )}
              <p className="mt-1 text-[11px] text-white/50">{fr ? "Reviens demain pour continuer la série." : "Come back tomorrow to keep the streak."}</p>
            </div>
          ) : st.canClaim ? (
            <button type="button" onClick={claim} disabled={locked} className="lb-play mt-4 w-full">
              {fr ? `Récupérer ◈ ${fmt(st.reward)}` : `Claim ◈ ${fmt(st.reward)}`}
            </button>
          ) : (
            <p className="mt-4 text-center text-[12px] text-white/55">{fr ? "Déjà récupéré aujourd'hui · reviens demain !" : "Claimed today · come back tomorrow!"}</p>
          )}
          <p className="mt-3 text-center text-[10.5px] leading-snug text-white/40">
            {fr
              ? `Un jour manqué et la série repart au jour 1. ${vip ? `Ton statut VIP ajoute ◈ ${fmt(vip)} par jour.` : "Ton statut VIP ajoutera un bonus chaque jour."}`
              : `Miss a day and the streak starts again at day 1. ${vip ? `Your VIP status adds ◈ ${fmt(vip)} a day.` : "Your VIP status will add a daily bonus."}`}
          </p>
          {(freezes > 0 || ("freeze" in st && st.freeze)) && (
            <p className="mt-1.5 text-center text-[11px] font-bold text-[#8fe3a8]">
              {"freeze" in st && st.freeze
                ? fr ? "🛡 Ton gel de série a sauvé ta série d'hier !" : "🛡 A streak freeze saves yesterday's miss!"
                : fr ? `🛡 Gel de série en réserve : ${freezes} — un jour manqué sera pardonné.` : `🛡 Streak freeze held: ${freezes} — one missed day will be forgiven.`}
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
