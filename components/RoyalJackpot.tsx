"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../lib/i18n";
import { useRoyal, type RoyalWin } from "../lib/royal";
import { useSwipeDown } from "../lib/swipe";
import CoinRain from "./CoinRain";
import { toast } from "./GameToasts";
import { GrowingValue } from "./JackpotBar";

const fmt = (n: number) => n.toLocaleString("en-US");
const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2)}M` : fmt(n));
function ago(at: number, fr: boolean) {
  const m = Math.max(1, Math.round((Date.now() - at) / 60000));
  if (m < 60) return fr ? `il y a ${m} min` : `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return fr ? `il y a ${h} h` : `${h} h ago`;
  const d = Math.round(h / 24);
  return fr ? `il y a ${d} j` : `${d} days ago`;
}
const who = (w: RoyalWin, fr: boolean) => w.nick || (fr ? "Un joueur" : "A player");

/** The shared pot, as one line of the lobby's jackpot bar. */
export function RoyalLine({ compact }: { compact: boolean }) {
  const fr = useLang() === "fr";
  const r = useRoyal();
  return (
    <span className="rj-line" translate="no">
      <span className="rj-line__crown" aria-hidden="true">
        ♛
      </span>
      <span className="rj-line__label">{fr ? "Jackpot Royal" : "Royal Jackpot"}</span>
      <span className="rj-line__val">
        <span className="opacity-60">◈</span> {r.ready ? <GrowingValue value={r.pot} /> : "—"}
      </span>
      {!compact && (
        <span className="rj-line__note">
          {r.last ? `${fr ? "Dernier" : "Last"} : ${who(r.last, fr)} · ◈ ${short(r.last.amount)}` : fr ? "Commun à tous les joueurs · peut tomber à chaque mise" : "Shared by every player · can drop on any stake"}
        </span>
      )}
    </span>
  );
}

/** What the Royal Jackpot is, and who won it last. */
export function RoyalSheet({ onClose }: { onClose: () => void }) {
  const fr = useLang() === "fr";
  const r = useRoyal();
  const drag = useSwipeDown(onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="app-sheet safe-y fixed inset-0 z-[155] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" translate="no">
      <button type="button" aria-label="Close" onClick={onClose} className="backdrop-in absolute inset-0 cursor-default bg-black/75" />
      <div className="lb-detail relative w-full max-w-md overflow-hidden">
        <div className="sheet-handle sm:hidden" {...drag} aria-hidden="true">
          <span />
        </div>
        <div className="px-5 pb-5 pt-4 max-sm:pt-1">
          <div className="flex items-start justify-between" {...drag}>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#d7b45b]/80">{fr ? "Commun à tous les joueurs" : "Shared by every player"}</p>
            <button type="button" onClick={onClose} aria-label="Close" className="rl-icon-key">
              ✕
            </button>
          </div>
          <div className="rj-hero">
            <span className="rj-hero__crown" aria-hidden="true">
              ♛
            </span>
            <p className="rj-hero__title">{fr ? "JACKPOT ROYAL" : "ROYAL JACKPOT"}</p>
            <p className="rj-hero__pot">◈ {r.ready ? <GrowingValue value={r.pot} /> : "—"}</p>
          </div>
          <ul className="rj-how">
            <li>{fr ? "1 % de chaque mise de tous les joueurs, dans tous les jeux, remplit la cagnotte." : "1% of every stake, by every player, in every game, fills the pot."}</li>
            <li>{fr ? "Il peut tomber sur n'importe quelle mise : plus tu mises, plus tes chances sont grandes." : "It can drop on any stake: the more you stake, the better your chances."}</li>
            <li>{fr ? "Le tirage est fait par le serveur. Ensuite, la cagnotte repart de ◈ 1 000 000." : "The server draws it. Then the pot starts again from ◈ 1,000,000."}</li>
          </ul>
          <p className="rk-champs__h mt-4 !text-left">{fr ? "Derniers gagnants" : "Last winners"}</p>
          {r.wins.length ? (
            <ul className="rj-wins">
              {r.wins.map((w) => (
                <li key={w.at}>
                  <span className="rj-wins__who">♛ {who(w, fr)}</span>
                  <span className="rj-wins__amt">◈ {fmt(w.amount)}</span>
                  <span className="rj-wins__ago">{ago(w.at, fr)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-3 text-center text-[11.5px] text-white/45">{fr ? "Personne ne l'a encore remporté. Ce sera peut-être toi !" : "Nobody has won it yet. Maybe you'll be first!"}</p>
          )}
          <p className="mt-3 text-center text-[10px] text-white/35">{fr ? "Jetons virtuels uniquement, sans valeur réelle." : "Virtual chips only, no real value."}</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Mounted once: the winner's celebration, the news when someone else won, and the sheet. */
export function RoyalLayer() {
  const fr = useLang() === "fr";
  const [won, setWon] = useState(0);
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    const onWin = (e: Event) => setWon(Number((e as CustomEvent).detail?.amount) || 0);
    const onNews = (e: Event) => {
      const w = (e as CustomEvent).detail as RoyalWin;
      toast({ kind: "badge", eyebrow: fr ? "Jackpot Royal" : "Royal Jackpot", title: fr ? `${who(w, fr)} l'a remporté !` : `${who(w, fr)} won it!`, amount: w.amount, open: "royal-ace:royal-open", ms: 6000 });
    };
    const onOpen = () => setSheet(true);
    window.addEventListener("royal-ace:royal-win", onWin);
    window.addEventListener("royal-ace:royal-news", onNews);
    window.addEventListener("royal-ace:royal-open", onOpen);
    return () => {
      window.removeEventListener("royal-ace:royal-win", onWin);
      window.removeEventListener("royal-ace:royal-news", onNews);
      window.removeEventListener("royal-ace:royal-open", onOpen);
    };
  }, [fr]);
  return (
    <>
      {sheet && <RoyalSheet onClose={() => setSheet(false)} />}
      {won > 0 &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="rj-win safe-y fixed inset-0 z-[300] flex items-center justify-center p-6" role="dialog" aria-modal="true" translate="no">
            <div className="backdrop-in absolute inset-0 bg-black/85" />
            <CoinRain />
            <div className="rj-win__card relative">
              <span className="rj-win__crown" aria-hidden="true">
                ♛
              </span>
              <p className="rj-win__k">{fr ? "Incroyable !" : "Incredible!"}</p>
              <p className="rj-win__t">{fr ? "JACKPOT ROYAL" : "ROYAL JACKPOT"}</p>
              <p className="rj-win__amt">◈ {fmt(won)}</p>
              <p className="rj-win__s">{fr ? "Tout le casino va voir ton nom." : "The whole casino will see your name."}</p>
              <button type="button" className="pr-btn mt-4 w-full" onClick={() => setWon(0)}>
                {fr ? "Encaisser" : "Collect"}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
