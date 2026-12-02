"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { careerStore, useCareer } from "../lib/career";
import { board, useBoard } from "../lib/leaderboard";
import { useFriends } from "../lib/friends";
import { useLang } from "../lib/i18n";
import { winHistory } from "../lib/winHistory";
import { vipTierForLevel } from "../lib/daily";
import { useProfile } from "../lib/profile";
import { useProgression } from "../lib/progression";
import { useStats } from "../lib/statsStore";
import { useShop } from "../lib/shop";
import { AvatarBadge, useTitle } from "./Avatar";
import { album, CARDS, useAlbum } from "../lib/album";
import { TOTAL, useTrophies } from "../lib/trophies";
import { Medal } from "./TrophiesSheet";
import RankingPanel, { Cup } from "./RankingPanel";
import FriendsPanel from "./FriendsPanel";
import { nav } from "../lib/nav";
import { useSwipeDown } from "../lib/swipe";

const fmt = (n: number) => Math.floor(n).toLocaleString("en-US");
const signed = (n: number) => `${n >= 0 ? "+" : "−"}◈ ${fmt(Math.abs(n))}`;
const GAME_NAME: Record<string, string> = { bj: "Blackjack", slots: "Slot machine", roulette: "Roulette", poker: "Hold'em", craps: "Craps", penalty: "Penalty", sports: "Sportsbook" };

/** VIP card and weekly ranking, opened from the lobby. */
export default function ProfileSheet({ tab: first, onClose }: { tab: "card" | "rank" | "friends"; onClose: () => void }) {
  const [tab, setTab] = useState(first);
  const drag = useSwipeDown(onClose);
  useEffect(() => setTab(first), [first]);
  // The phone tab bar lights the screen on show.
  useEffect(() => nav.set(tab === "card" ? "profile" : tab), [tab]);
  useEffect(
    () => () => {
      if (nav.get() !== "shop") nav.set("lobby");
    },
    [],
  );
  const profile = useProfile();
  const prog = useProgression();
  const career = useCareer();
  const stats = useStats() as unknown as Record<string, number>;
  const me = useBoard().me;
  const myRank = me?.status === "ok" ? me.rank : 0;
  useEffect(() => {
    careerStore.hydrate();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const vip = vipTierForLevel(prog.level);
  const cardId = useShop().card;
  const title = useTitle();
  const cardFinish = cardId === "card:gold" ? "" : `is-${cardId.slice(5)}`;
  const name = profile.name || "Player";
  const rounds: [string, number][] = [
    ["bj", stats.bjHands ?? 0],
    ["slots", stats.spins ?? 0],
    ["roulette", stats.rouletteSpins ?? 0],
    ["poker", stats.pokerHands ?? 0],
    ["craps", stats.crapsRolls ?? 0],
    ["penalty", stats.penaltyRounds ?? 0],
    ["sports", stats.betsPlaced ?? 0],
  ];
  const fav = [...rounds].sort((a, b) => b[1] - a[1])[0];
  const total = rounds.reduce((s, [, n]) => s + n, 0);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="app-sheet safe-y fixed inset-0 z-[150] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Profile">
      <button type="button" aria-label="Close" onClick={onClose} className="backdrop-in absolute inset-0 cursor-default bg-black/70" />
      <div className="lb-detail relative flex max-h-[min(92dvh,44rem)] w-full max-w-lg flex-col overflow-hidden">
        <div className="sheet-handle sm:hidden" {...drag} aria-hidden="true">
          <span />
        </div>
        <div className="flex items-center gap-2 px-4 pt-4 max-sm:pt-1" {...drag}>
          <div className="rl-tabs !grid-cols-3 flex-1" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "card"} onClick={() => setTab("card")} className={`rl-tab ${tab === "card" ? "is-on" : ""}`}>
              Profile
            </button>
            <button type="button" role="tab" aria-selected={tab === "rank"} onClick={() => setTab("rank")} className={`rl-tab ${tab === "rank" ? "is-on" : ""}`}>
              Ranking
            </button>
            <button type="button" role="tab" aria-selected={tab === "friends"} onClick={() => setTab("friends")} className={`rl-tab ${tab === "friends" ? "is-on" : ""}`}>
              Friends
            </button>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rl-icon-key">
            ✕
          </button>
        </div>
        <div key={tab} className="tab-fade min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-3">
          {tab === "card" ? (
            <>
              <div className={`vip-card ${cardFinish}`}>
                <div className="flex items-start justify-between">
                  <span className="vip-card__brand">CHRYSONYX</span>
                  <span className="vip-card__tier">VIP · {vip.label}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="vip-card__chip" aria-hidden="true" />
                  <AvatarBadge size="md" />
                </div>
                <div>
                  <p className="vip-card__name" translate="no">{name}</p>
                  {title && <p className="pl-title -mt-0.5 text-[11px] uppercase !tracking-[0.22em]">{title}</p>}
                </div>
                <div className="flex items-end justify-between">
                  <span className="vip-card__meta">Level {prog.level} · member since {career.since || "today"}</span>
                  <span className="vip-card__rank inline-flex items-center gap-1">
                    #{myRank || "—"} this week
                    {!!me?.trophies?.length && (
                      <>
                        {" · "}
                        <Cup size={12} /> {me.trophies.length}
                      </>
                    )}
                  </span>
                </div>
              </div>
              <ProfileExtras onClose={onClose} />
              <p className="rk-champs__h mt-4 !text-left">Statistics</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["Net result", signed(career.allNet)],
                    ["Total staked", `◈ ${fmt(career.allWagered)}`],
                    ["Biggest win", career.biggest ? `◈ ${fmt(career.biggest.amount)}` : "—"],
                    ["Won at", career.biggest ? GAME_NAME[career.biggest.game] ?? career.biggest.game : "—"],
                    ["Favourite game", fav && fav[1] > 0 ? GAME_NAME[fav[0]] : "—"],
                    ["Rounds played", fmt(total)],
                    ["This week", signed(career.weekNet)],
                    ["Weekly rank", myRank ? `#${myRank}` : "—"],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="lb-fact">
                    <span className="lb-fact__k">{k}</span>
                    <span className="lb-fact__v">{v}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-center text-[10px] text-white/35">Money figures count from {career.since || "today"}. Virtual chips only.</p>
            </>
          ) : tab === "rank" ? (
            <RankingPanel onJoin={onClose} />
          ) : (
            <FriendsPanel onJoin={onClose} />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

const KIND: Record<string, [string, string]> = { jackpot: ["Jackpot", "Jackpot"], vault: ["Vault", "Coffre"], bigWin: ["Big win", "Gros gain"], blackjack: ["Blackjack", "Blackjack"] };
const GAME_FR: Record<string, string> = { slots: "Machines", blackjack: "Blackjack" };

/** The rest of the profile screen: quick edits, trophies, duels and best wins. */
function ProfileExtras({ onClose }: { onClose: () => void }) {
  const fr = useLang() === "fr";
  const me = useBoard().me;
  const f = useFriends();
  const wins = useSyncExternalStore(winHistory.subscribe, winHistory.get, () => []);
  useEffect(() => {
    winHistory.hydrate();
    void board.refresh(true);
  }, []);
  const best = [...wins].sort((a, b) => b.amount - a.amount).slice(0, 5);
  const alb = useAlbum();
  const albumOwned = CARDS.filter((k) => (alb.cards[k.id] ?? 0) > 0).length;
  const tro = useTrophies();
  const trophies = me?.trophies ?? [];
  const goShop = (item: string) => {
    onClose();
    window.dispatchEvent(new CustomEvent("royal-ace:settings", { detail: { tab: "shop", item } }));
  };
  return (
    <div translate="no">
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <button type="button" className="st-choice !text-[11px]" onClick={() => (onClose(), window.dispatchEvent(new CustomEvent("royal-ace:edit-name")))}>
          ✎ {fr ? "Pseudo" : "Nickname"}
        </button>
        <button type="button" className="st-choice !text-[11px]" onClick={() => goShop("av:ace")}>
          ♛ {fr ? "Avatar" : "Avatar"}
        </button>
        <button type="button" className="st-choice !text-[11px]" onClick={() => goShop("card:gold")}>
          ▭ {fr ? "Carte VIP" : "VIP card"}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5">
        <button type="button" className="pf-meta" onClick={() => window.dispatchEvent(new CustomEvent("royal-ace:album-open"))}>
          <span className="pf-meta__i" aria-hidden="true">
            ❖
          </span>
          <span className="min-w-0">
            <span className="pf-meta__t">{fr ? "Album de cartes" : "Card album"}</span>
            <span className="pf-meta__s">
              {albumOwned} / {CARDS.length} {album.packReady() ? (fr ? "· paquet prêt 🎁" : "· pack ready 🎁") : ""}
            </span>
          </span>
        </button>
        <button type="button" className="pf-meta" onClick={() => window.dispatchEvent(new CustomEvent("royal-ace:trophies-open"))}>
          <span className="pf-meta__i" aria-hidden="true">
            🏅
          </span>
          <span className="min-w-0">
            <span className="pf-meta__t">{fr ? "Succès" : "Achievements"}</span>
            <span className="pf-meta__s">
              {Object.keys(tro.unlocked).length} / {TOTAL}
            </span>
          </span>
        </button>
      </div>
      {tro.pinned.length > 0 && (
        <div className="mt-2 flex items-center justify-center gap-1.5">
          {tro.pinned.map((id) => (
            <Medal key={id} id={id} fr={fr} size="sm" />
          ))}
        </div>
      )}

      <p className="rk-champs__h mt-4 !text-left">{fr ? "Vitrine à trophées" : "Trophy case"}</p>
      <div className="pf-case">
        {trophies.length ? (
          trophies.slice(0, 8).map((t) => (
            <div key={t.week} className={`pf-cup is-${t.place}`}>
              <Cup place={t.place} size={30} />
              <span className="pf-cup__p">{t.place === 1 ? (fr ? "1er" : "1st") : t.place === 2 ? (fr ? "2e" : "2nd") : fr ? "3e" : "3rd"}</span>
              <span className="pf-cup__d">{t.week.slice(5).split("-").reverse().join("/")}</span>
            </div>
          ))
        ) : (
          <p className="col-span-4 py-3 text-center text-[11px] leading-snug text-white/45">
            {fr ? "Finis sur le podium du classement de la semaine pour gagner ta première coupe." : "Finish on the weekly podium to win your first cup."}
          </p>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {(
          [
            [fr ? "Duels gagnés" : "Duels won", f.myDuels.won],
            [fr ? "Duels perdus" : "Duels lost", f.myDuels.lost],
            [fr ? "Amis" : "Friends", f.friends.length],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="lb-fact">
            <span className="lb-fact__k">{k}</span>
            <span className="lb-fact__v">{v}</span>
          </div>
        ))}
      </div>

      <p className="rk-champs__h mt-4 !text-left">{fr ? "Tes plus gros gains" : "Your biggest wins"}</p>
      {best.length ? (
        <ol className="space-y-1">
          {best.map((w, i) => (
            <li key={w.id} className={`rk-row ${i === 0 ? "is-top1" : ""}`}>
              <span className="rk-row__pos">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">
                {KIND[w.kind]?.[fr ? 1 : 0] ?? w.kind} · <span className="text-white/50">{fr ? GAME_FR[w.game] ?? w.game : w.game === "slots" ? "Slots" : "Blackjack"}</span>
              </span>
              <span className="text-[10px] text-white/40">{new Date(w.at).toLocaleDateString(fr ? "fr-FR" : "en-GB", { day: "numeric", month: "short" })}</span>
              <span className="rk-row__net">◈ {fmt(w.amount)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="py-2 text-center text-[11px] text-white/45">{fr ? "Tes jackpots et gros gains apparaîtront ici." : "Your jackpots and big wins will show here."}</p>
      )}
    </div>
  );
}
