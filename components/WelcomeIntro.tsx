"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "../lib/i18n";
import { useProfile } from "../lib/profile";
import { AGE_KEY } from "./AgeGate";
import GameArt from "./GameArt";
import { Cup } from "./RankingPanel";

const KEY = "chrysonyx:intro-done";

const SLIDES = [
  {
    art: "logo",
    en: ["The premium casino", "100% free"],
    fr: ["Le casino premium", "100 % gratuit"],
    ten: "Slots, blackjack, roulette, poker, craps, penalty and real-match betting. Virtual chips only: never any real money.",
    tfr: "Machines à sous, blackjack, roulette, poker, craps, penalty et paris sur de vrais matchs. Uniquement des jetons virtuels : jamais d'argent réel.",
  },
  {
    art: "slots",
    en: ["Jackpots", "every day"],
    fr: ["Des jackpots", "tous les jours"],
    ten: "A daily bonus that grows for 7 days, a free season pass, weekend happy hours and progressive jackpots.",
    tfr: "Un bonus qui grandit pendant 7 jours, un passe de saison gratuit, des happy hours le week-end et des jackpots progressifs.",
  },
  {
    art: "cups",
    en: ["Play with", "your friends"],
    fr: ["Joue avec", "tes amis"],
    ten: "Duels with the very same draws, a weekly ranking, trophies and gifts every day.",
    tfr: "Des duels avec exactement les mêmes tirages, un classement chaque semaine, des trophées et des cadeaux tous les jours.",
  },
] as const;

/** First launch: three screens to swipe, after the 18+ gate and before the nickname. */
export default function WelcomeIntro() {
  const fr = useLang() === "fr";
  const profile = useProfile();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const check = () => {
      try {
        if (localStorage.getItem(KEY) === "1" || localStorage.getItem(AGE_KEY) !== "1") return;
      } catch {
        return;
      }
      if (!profile.asked) setOpen(true);
    };
    check();
    window.addEventListener("royal-ace:age-ok", check);
    return () => window.removeEventListener("royal-ace:age-ok", check);
  }, [profile.asked]);
  if (!open) return null;
  const done = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    setOpen(false);
  };
  const go = (n: number) => {
    const el = rail.current;
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
    setI(n);
  };
  return (
    <div className="wi" role="dialog" aria-modal="true" aria-label="Chrysonyx" translate="no">
      <div className="wi__top">
        <span className="font-display gold-text text-[15px] font-bold tracking-[0.3em]">CHRYSONYX</span>
        <button type="button" onClick={done} className="wi__skip">
          {fr ? "Passer" : "Skip"}
        </button>
      </div>
      <div ref={rail} className="wi__rail" onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {SLIDES.map((s, n) => (
          <section key={n} className="wi__slide">
            <div className="wi__art">
              {s.art === "logo" ? (
                <img src="/icon-512.png?v=2" alt="" width={168} height={168} className="wi__logo" />
              ) : s.art === "slots" ? (
                <GameArt id="slots" className="h-44 w-auto" />
              ) : (
                <div className="flex items-end gap-3">
                  <Cup place={2} size={70} />
                  <Cup place={1} size={104} />
                  <Cup place={3} size={62} />
                </div>
              )}
            </div>
            <h2 className="wi__title">
              <span>{fr ? s.fr[0] : s.en[0]}</span>
              <span className="gold-text">{fr ? s.fr[1] : s.en[1]}</span>
            </h2>
            <p className="wi__text">{fr ? s.tfr : s.ten}</p>
          </section>
        ))}
      </div>
      <div className="wi__bottom">
        <div className="wi__dots" aria-hidden="true">
          {SLIDES.map((_, n) => (
            <span key={n} className={n === i ? "is-on" : ""} />
          ))}
        </div>
        <button type="button" onClick={() => (i < SLIDES.length - 1 ? go(i + 1) : done())} className="lb-play w-full max-w-sm">
          {i < SLIDES.length - 1 ? (fr ? "Suivant" : "Next") : fr ? "C'est parti" : "Let's go"}
        </button>
      </div>
    </div>
  );
}
