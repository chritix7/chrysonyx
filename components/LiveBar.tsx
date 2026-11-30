"use client";

import { useEffect, useState } from "react";
import { useLang } from "../lib/i18n";
import { happyHour, HAPPY_MULT, machineOfDay, useNow, useOnline } from "../lib/live";
import { SKINS, type SkinId } from "../lib/skins";

const two = (n: number) => String(n).padStart(2, "0");
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
};

/** The lobby's live line: players online now, and today's event. */
export default function LiveBar() {
  const fr = useLang() === "fr";
  const online = useOnline();
  const now = useNow(1000);
  const [machine, setMachine] = useState<SkinId | null>(null);
  useEffect(() => setMachine(machineOfDay()), []);
  if (!now) return <span className="min-w-0 flex-1" />;
  const hh = happyHour(new Date(now));
  const soon = !hh.active && hh.starts - now < 24 * 3600_000;
  const openMachine = () => {
    if (!machine) return;
    try {
      localStorage.setItem("royalace:skin", machine);
    } catch {}
    window.dispatchEvent(new CustomEvent("royal-ace:slots-machine", { detail: machine }));
    window.dispatchEvent(new CustomEvent("royal-ace:open-game", { detail: "slots" }));
  };
  return (
    <div className="live-bar min-w-0 flex-1" translate="no">
      {online > 0 && (
        <span className="live-pill" title={fr ? "Joueurs sur Chrysonyx ces 5 dernières minutes" : "Players on Chrysonyx in the last 5 minutes"}>
          <span className="live-dot" aria-hidden="true" />
          {online.toLocaleString("en-US")}
          <span className="max-[359px]:hidden">{fr ? "en ligne" : "online"}</span>
        </span>
      )}
      {hh.active ? (
        <span className="live-event is-hot">
          ⚡ <span className="max-sm:hidden">Happy hour · </span>XP ×{HAPPY_MULT}
          <b className="tabular-nums">{clock(hh.ends - now)}</b>
        </span>
      ) : soon ? (
        <span className="live-event">
          ⚡ <span className="max-sm:hidden">Happy hour · </span>XP ×{HAPPY_MULT} {fr ? `à ${new Date(hh.starts).getHours()} h` : `at ${new Date(hh.starts).getHours()}:00`}
        </span>
      ) : (
        machine && (
          <button type="button" onClick={openMachine} className="live-event is-machine">
            ★ <span className="max-sm:hidden">{fr ? "Machine du jour : " : "Machine of the day: "}</span>
            {SKINS[machine].title}
            <span className="max-[419px]:hidden"> · XP ×2</span>
          </button>
        )
      )}
    </div>
  );
}
