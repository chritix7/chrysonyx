"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { careerStore } from "../lib/career";
import { useLang } from "../lib/i18n";
import { nav } from "../lib/nav";
import { HELP_LINE } from "./LegalDoc";

const HOUR = 60 * 60_000;
const fmt = (n: number) => Math.abs(Math.round(n)).toLocaleString("en-US");

/**
 * Responsible play: after each hour of active play in a session, a calm
 * reminder with the session's figures. Time counts only while the app is
 * on screen and used; 30 minutes away starts a new session.
 */
export default function PlayBreak() {
  const fr = useLang() === "fr";
  const [open, setOpen] = useState<null | { hours: number; rounds: number; net: number }>(null);
  const s = useRef({ played: 0, next: HOUR, lastInput: 0, hiddenAt: 0, rounds0: 0, net0: 0 });
  useEffect(() => {
    careerStore.hydrate();
    const st = s.current;
    const c = careerStore.get();
    st.rounds0 = c.allRounds;
    st.net0 = c.allNet;
    st.lastInput = Date.now();
    try {
      if (localStorage.getItem("royalace:debug") === "break") setOpen({ hours: 1, rounds: 214, net: -12_400 });
    } catch {}
    const onInput = () => (st.lastInput = Date.now());
    const onVis = () => {
      if (document.visibilityState === "hidden") st.hiddenAt = Date.now();
      else if (st.hiddenAt && Date.now() - st.hiddenAt > 30 * 60_000) {
        // A long break: a new session starts.
        const now = careerStore.get();
        Object.assign(st, { played: 0, next: HOUR, rounds0: now.allRounds, net0: now.allNet });
      }
    };
    const tick = window.setInterval(() => {
      if (document.visibilityState !== "visible" || Date.now() - st.lastInput > 120_000) return;
      st.played += 15_000;
      if (st.played >= st.next) {
        st.next += HOUR;
        const now = careerStore.get();
        setOpen({ hours: Math.round(st.played / HOUR), rounds: now.allRounds - st.rounds0, net: now.allNet - st.net0 });
      }
    }, 15_000);
    window.addEventListener("pointerdown", onInput, { passive: true });
    window.addEventListener("keydown", onInput);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener("pointerdown", onInput);
      window.removeEventListener("keydown", onInput);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  if (!open || typeof document === "undefined") return null;
  const h = open.hours;
  return createPortal(
    <div className="safe-y fixed inset-0 z-[185] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" translate="no">
      <div className="backdrop-in absolute inset-0 bg-black/75" />
      <div className="lb-detail relative w-full max-w-sm px-5 pb-5 pt-5 text-center">
        <p className="text-3xl" aria-hidden="true">
          ☕
        </p>
        <h2 className="font-display gold-text mt-1 text-[22px] font-bold tracking-[0.04em]">
          {fr ? `Tu joues depuis ${h} h` : `You've been playing for ${h} h`}
        </h2>
        <p className="mt-1.5 text-[13px] leading-snug text-white/65">{fr ? "Et si tu faisais une petite pause ? Tes jetons t'attendront." : "How about a short break? Your chips will wait for you."}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="lb-fact">
            <span className="lb-fact__k">{fr ? "Manches" : "Rounds"}</span>
            <span className="lb-fact__v">{open.rounds.toLocaleString("en-US")}</span>
          </div>
          <div className="lb-fact">
            <span className="lb-fact__k">{fr ? "Résultat" : "Result"}</span>
            <span className={`lb-fact__v ${open.net < 0 ? "!text-red-300" : ""}`}>
              {open.net >= 0 ? "+" : "−"}◈ {fmt(open.net)}
            </span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="st-choice" onClick={() => setOpen(null)}>
            {fr ? "Continuer" : "Keep playing"}
          </button>
          <button
            type="button"
            className="rk-admin__btn !py-2"
            onClick={() => {
              setOpen(null);
              nav.go("lobby");
            }}
          >
            {fr ? "Faire une pause" : "Take a break"}
          </button>
        </div>
        <p className="mt-3 text-[10.5px] leading-snug text-white/40">
          {fr ? "Jetons virtuels uniquement. Si le jeu devient un souci : " : "Virtual chips only. If gaming becomes a worry: "}
          {HELP_LINE.name} <span className="whitespace-nowrap">{HELP_LINE.phone}</span>
        </p>
      </div>
    </div>,
    document.body,
  );
}
