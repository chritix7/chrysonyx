"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  DAILY_MAX_DAYS,
  dailyStatus,
  dailyStore,
  dailyReward,
  cycleDay,
  nextVipTier,
  useDaily,
  vipTierForLevel,
} from "../lib/daily";
import { today } from "../lib/clock";
import { levelReward, progressionStore, useProgression, xpInLevel, xpForNextLevel } from "../lib/progression";
import { useWeekly, weeklyStore, WEEKLY_TIERS } from "../lib/weekly";
import { useLocked } from "../lib/wallet";

type Props = { open: boolean; onClose: () => void };

const WEEKLY_GOAL = WEEKLY_TIERS[WEEKLY_TIERS.length - 1].points;

export default function RewardsPanel({ open, onClose }: Props) {
  const daily = useDaily();
  const progression = useProgression();
  const weekly = useWeekly();
  const locked = useLocked();
  const vipTier = vipTierForLevel(progression.level);
  const nextTier = nextVipTier(progression.level);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    progressionStore.hydrate();
    weeklyStore.refresh();
    setFlash(null);

    const timer = window.setInterval(() => {
      weeklyStore.refresh();
    }, 30_000);

    return () => window.clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const status = dailyStatus(daily, today(), progression.level);

  const weeklyPercent = Math.min(
    100,
    Math.floor((weekly.points / WEEKLY_GOAL) * 100),
  );

  const weeklyGoalReached = weekly.points >= WEEKLY_GOAL;

  const weeklyResetDate =
    weekly.weekStart === null
      ? null
      : new Date((weekly.weekStart + 7) * 86_400_000).toLocaleDateString(
        typeof document !== "undefined" && document.documentElement.lang === "fr" ? "fr-FR" : "en-GB",
          {
            weekday: "long",
            day: "numeric",
            month: "short",
            timeZone: "UTC",
          },
        );

  const claimDaily = () => {
    const gained = dailyStore.claim();
    setFlash(
      gained > 0
        ? `Daily bonus claimed: +${gained} chips`
        : "Daily bonus already claimed today.",
    );
  };

  // Shared premium primary / secondary button classes so every "Claim"
  // cta on the panel reads as one family.
  const primary =
    "inline-flex min-h-9 items-center justify-center gap-2 rounded-full border border-[#d7b45b]/70 bg-gradient-to-b from-[#f0d38b] to-[#c89a3f] px-4 text-[11px] font-black uppercase tracking-wider text-[#10130e] shadow-[0_2px_0_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.4)] outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-[#e5c779] enabled:active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40";
  const ghost =
    "inline-flex min-h-9 items-center justify-center gap-2 rounded-full border border-white/12 bg-gradient-to-b from-[#1a2219] to-[#0e1310] px-4 text-[11px] font-black uppercase tracking-wider text-white/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_1px_0_rgba(0,0,0,0.45)] outline-none transition hover:border-[#d7b45b]/40 focus-visible:ring-2 focus-visible:ring-[#e5c779] disabled:cursor-not-allowed disabled:opacity-40";

  return createPortal(
    <div
      className="safe-y fixed inset-0 z-[180] flex items-center justify-center p-4 animate-vegas-fade sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Rewards"
    >
      <button
        type="button"
        aria-label="Close rewards"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-sm"
      />

      <div
        className="relative flex max-h-[min(90vh,calc(100dvh_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom)_-_2rem))] w-full max-w-2xl flex-col overflow-hidden rounded-3xl lg:max-w-4xl border border-[#d7b45b]/40 bg-gradient-to-b from-[#1a1512] via-[#120e0b] to-[#070504] shadow-[0_30px_80px_rgba(0,0,0,0.9)] animate-insurance-slide-in"
        style={{
          backgroundImage:
            "radial-gradient(120% 60% at 50% 0%, rgba(215,180,91,0.15) 0%, transparent 60%), linear-gradient(180deg, #1a1512 0%, #120e0b 60%, #070504 100%)",
        }}
      >
        {/* Inner gold hairline */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-[6px] rounded-[22px] border border-[#d7b45b]/15"
        />

        {/* Header */}
        <div className="relative flex items-start justify-between gap-3 border-b border-[#d7b45b]/15 px-5 py-3 sm:px-6 sm:py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#d7b45b]/80">
              Loyalty
            </p>
            <h2 className="font-display mt-0.5 text-lg font-black tracking-wide text-white sm:text-xl">
              Rewards
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/30 text-white/70 outline-none transition hover:border-[#d7b45b]/60 hover:text-[#e5c779] focus-visible:ring-2 focus-visible:ring-[#e5c779]"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="relative min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-6 sm:py-4 lux-scroll sm:px-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
          {flash && (
            <div
              key={flash}
              className="animate-chip-bump mb-4 rounded-2xl border lg:col-span-2 lg:mb-0 border-[#d7b45b]/40 bg-[#d7b45b]/10 px-4 py-3 text-xs font-semibold text-[#f5d778]"
            >
              {flash}
            </div>
          )}

          {/* Daily */}
          <section className="mb-2.5 rounded-2xl border border-[#c8a65b]/15 bg-black/35 p-3 sm:mb-4 sm:p-4 lg:mb-0 lg:p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#e5c779]">
                  Daily bonus
                </p>
                <p className="mt-1 text-[11px] text-white/55">
                  {`Day ${cycleDay(status.canClaim ? status.streakDay : daily.streak)} of ${DAILY_MAX_DAYS} · Reward: ◈ ${status.reward.toLocaleString("en-US")}`}
                </p>
              </div>
              <button
                type="button"
                onClick={claimDaily}
                disabled={!status.canClaim}
                className={status.canClaim ? primary : ghost}
              >
                {status.canClaim ? `Claim · ◈ ${status.reward.toLocaleString("en-US")}` : "Claimed"}
              </button>
            </div>

            <div className="mt-3 grid grid-cols-7 gap-1.5">
              {Array.from({ length: DAILY_MAX_DAYS }, (_, index) => {
                const day = index + 1;
                const cd = cycleDay(status.canClaim ? status.streakDay : daily.streak);
                const reached = cd > day || (!status.canClaim && cd >= day);
                const current = status.canClaim && cd === day;
                return (
                  <div
                    key={day}
                    className={`rounded-lg border px-1 py-1.5 text-center ${
                      current
                        ? "border-[#e5c779] bg-[#e5c779]/15 text-[#f5d778] shadow-[0_0_8px_rgba(229,199,121,0.3)]"
                        : reached
                          ? "border-[#c8a65b]/40 bg-[#c8a65b]/10 text-[#e5c779]"
                          : "border-white/10 bg-white/[0.02] text-white/35"
                    }`}
                  >
                    <p className="text-[8px] font-black uppercase tracking-wide">
                      D{day}
                    </p>
                    <p className="mt-0.5 text-[10px] font-black tabular-nums">
                      {(dailyReward(day) + vipTier.dailyBonus).toLocaleString("en-US")}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Level */}
          <section className="mb-2.5 rounded-2xl border border-[#c8a65b]/15 bg-black/35 p-3 sm:mb-4 sm:p-4 lg:mb-0 lg:p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#e5c779]">
                Level {progression.level}
              </p>
              <p className="font-mono text-[11px] font-black tabular-nums text-white/75">
                {xpInLevel(progression.xp)} / {xpForNextLevel()} XP
              </p>
            </div>
            <p className="mt-1 text-[10px] text-white/45">
              {`Level ${progression.level + 1} pays `}<span className="font-bold text-[#f5d778]">◈ {levelReward(progression.level + 1).toLocaleString("en-US")}</span> · XP from every game
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/45">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8a6c2b] via-[#d7b45b] to-[#f0d38b] shadow-[0_0_10px_rgba(229,199,121,0.35)] transition-all duration-700"
                style={{
                  width: `${Math.min(
                    100,
                    (xpInLevel(progression.xp) / xpForNextLevel()) * 100,
                  )}%`,
                }}
              />
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 text-center text-[10px] text-white/50">
              <p>
                <span className="block text-sm font-black tabular-nums text-white/80">
                  {progression.totalSpins}
                </span>
                Spins
              </p>
              <p>
                <span className="block text-sm font-black tabular-nums text-white/80">
                  {progression.totalHands}
                </span>
                Hands
              </p>
              <p>
                <span className="block text-sm font-black tabular-nums text-white/80">
                  {progression.totalBonuses}
                </span>
                Bonuses
              </p>
              <p>
                <span className="block text-sm font-black tabular-nums text-white/80">
                  {progression.totalJackpots}
                </span>
                Jackpots
              </p>
            </div>
          </section>

          {/* VIP */}
          <section className="mb-2.5 rounded-2xl border border-[#c8a65b]/15 bg-black/35 p-3 sm:mb-4 sm:p-4 lg:mb-0 lg:p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#e5c779]">
                  VIP · {vipTier.label}
                </p>
                <p className="mt-1 text-[11px] text-white/55">
                  {`+${vipTier.dailyBonus} daily bonus chips`}
                </p>
              </div>
              <span
                aria-hidden
                className="rounded-full border border-[#d7b45b]/60 bg-gradient-to-b from-[#d7b45b]/[0.1] to-transparent px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#f5d778] shadow-[inset_0_1px_0_rgba(229,199,121,0.15)]"
              >
                {vipTier.label}
              </span>
            </div>
            {nextTier && (
              <>
                <p className="mt-2 text-[10px] text-white/45">
                  {`Next: ${nextTier.label} at level ${nextTier.minLevel}`}
                </p>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-black/45">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#8a6c2b] to-[#f0d38b] transition-all duration-700"
                    style={{
                      width: `${Math.min(
                        100,
                        ((progression.level - vipTier.minLevel) /
                          (nextTier.minLevel - vipTier.minLevel)) *
                          100,
                      )}%`,
                    }}
                  />
                </div>
              </>
            )}
          </section>

          {/* Weekly */}
          <section className="mb-2.5 rounded-2xl border border-[#c8a65b]/15 bg-black/35 p-3 sm:mb-4 sm:p-4 lg:mb-0 lg:p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#e5c779]">
                  Weekly score
                </p>
                <p className="mt-1 text-[11px] text-white/55">
                  Personal score · Mon → Sun
                </p>
              </div>
              <span
                className={`shrink-0 text-[11px] font-black ${
                  weeklyGoalReached ? "text-emerald-300" : "text-[#e5c779]"
                }`}
              >
                {weeklyGoalReached ? "✓ Goal reached" : `${weeklyPercent}%`}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-[#d7b45b]/25 bg-[#d7b45b]/[0.08] px-3 py-2">
                <p className="text-[9px] uppercase tracking-wider text-white/45">
                  This week
                </p>
                <p className="mt-0.5 font-mono text-lg font-black tabular-nums text-[#f5d778]">
                  {weekly.points.toLocaleString("en-US")}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2">
                <p className="text-[9px] uppercase tracking-wider text-white/45">
                  Last week
                </p>
                <p className="mt-0.5 font-mono text-lg font-black tabular-nums text-white/70">
                  {weekly.previousPoints.toLocaleString("en-US")}
                </p>
              </div>
            </div>

            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/45"
              role="progressbar"
              aria-label="Weekly points goal"
              aria-valuemin={0}
              aria-valuemax={WEEKLY_GOAL}
              aria-valuenow={Math.min(weekly.points, WEEKLY_GOAL)}
            >
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  weeklyGoalReached
                    ? "bg-gradient-to-r from-emerald-500 to-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.4)]"
                    : "bg-gradient-to-r from-[#8a6c2b] via-[#d7b45b] to-[#f0d38b] shadow-[0_0_10px_rgba(229,199,121,0.3)]"
                }`}
                style={{ width: `${weeklyPercent}%` }}
              />
            </div>

            <p className="mt-2 text-[10px] text-white/45">
              {weekly.points.toLocaleString("en-US")} /{" "}
              {`${WEEKLY_GOAL.toLocaleString("en-US")} points · earned in every game${weeklyResetDate ? ` · resets ${weeklyResetDate}` : ""}`}
            </p>
            <ul className="mt-2 grid grid-cols-3 gap-1.5">
              {WEEKLY_TIERS.map((t, i) => {
                const reached = weekly.points >= t.points;
                const claimed = (weekly.claimed ?? []).includes(i);
                return (
                  <li key={t.label} className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border px-1.5 py-1.5 text-center ${reached ? "border-[#d7b45b]/50 bg-[#d7b45b]/[0.07]" : "border-white/[0.07] bg-black/25"}`}>
                    <span className="w-full min-w-0">
                      <span className={`block truncate text-[11px] font-bold ${reached ? "text-[#f5d778]" : "text-white/70"}`}>{t.label}</span>
                      <span className="block text-[10px] text-white/40">{t.points.toLocaleString("en-US")} points</span>
                    </span>
                    {claimed ? (
                      <span className="shrink-0 text-[10px] font-black uppercase tracking-wider text-[#e5c779]/80">Opened ✓</span>
                    ) : (
                      <button
                        type="button"
                        disabled={!reached || locked}
                        onClick={() => {
                          const got = weeklyStore.claim(i);
                          if (got) setFlash(`${t.label} opened: +${got.toLocaleString("en-US")} chips`);
                        }}
                        className={`${reached ? primary : ghost} w-full !px-1`}
                      >
                        ◈ {t.reward.toLocaleString("en-US")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

          </section>

        </div>
      </div>
    </div>,
    document.body,
  );
}
