"use client";

import { useEffect, useState } from "react";

type Day = { day: string; players: number; fresh: number; minutes: number; signups: number; referrals: number; d1: number | null; d7: number | null };
type Stats = { days: Day[]; week: number; prevWeek: number };

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)} %`);
const sum = (a: Day[], k: "players" | "fresh" | "minutes" | "signups" | "referrals") => a.reduce((s, d) => s + d[k], 0);
/** Return rate over several days, weighted by how many new players each day had. */
function rate(a: Day[], k: "d1" | "d7") {
  const ok = a.filter((d) => d[k] !== null && d.fresh > 0);
  const n = ok.reduce((s, d) => s + d.fresh, 0);
  return n ? ok.reduce((s, d) => s + (d[k] as number) * d.fresh, 0) / n : null;
}

/** Owner-only dashboard inside the ranking's admin box: who plays, who comes back. */
export default function AdminStats({ fr }: { fr: boolean }) {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/stats", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: Stats) => live && setS(j))
      .catch(() => live && setErr(true));
    return () => {
      live = false;
    };
  }, []);

  if (err) return <p className="text-[10px] text-white/40">{fr ? "Statistiques indisponibles." : "Stats unavailable."}</p>;
  if (!s) return <div className="ast-skel" aria-hidden />;

  const days = s.days;
  const last7 = days.slice(-7);
  const today = days[days.length - 1];
  const playMin = sum(last7, "players") ? Math.round(sum(last7, "minutes") / sum(last7, "players")) : 0;
  const delta = s.week - s.prevWeek;
  const top = Math.max(1, ...days.map((d) => d.players));
  const tiles: [string, string, string?][] = [
    [fr ? "Joueurs aujourd'hui" : "Players today", String(today.players), fr ? `dont ${today.fresh} nouveaux` : `${today.fresh} new`],
    [fr ? "Joueurs · 7 jours" : "Players · 7 days", String(s.week), s.prevWeek ? `${delta >= 0 ? "+" : "−"}${Math.abs(delta)} ${fr ? "vs sem. d'avant" : "vs week before"}` : undefined],
    [fr ? "Retour lendemain" : "Back next day", pct(rate(days, "d1")), fr ? "objectif : 30 %" : "target: 30%"],
    [fr ? "Retour à 7 jours" : "Back after 7 days", pct(rate(days, "d7")), fr ? "objectif : 10 %" : "target: 10%"],
    [fr ? "Temps moyen / jour" : "Avg time / day", `${playMin} min`, fr ? "par joueur, sur 7 jours" : "per player, 7 days"],
    [fr ? "Nouveaux · 7 jours" : "New · 7 days", String(sum(last7, "fresh"))],
    [fr ? "Comptes créés · 7 j" : "Accounts · 7 d", String(sum(last7, "signups"))],
    [fr ? "Parrainages · 7 j" : "Referrals · 7 d", String(sum(last7, "referrals"))],
  ];

  return (
    <div className="ast" translate="no">
      <div className="ast-grid">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="ast-tile">
            <span className="ast-tile__l">{label}</span>
            <span className="ast-tile__v">{value}</span>
            {sub && <span className="ast-tile__s">{sub}</span>}
          </div>
        ))}
      </div>
      <div className="ast-chart" role="img" aria-label={fr ? "Joueurs par jour, 14 jours" : "Players per day, 14 days"}>
        {days.map((d) => (
          <div key={d.day} className="ast-col" title={`${d.day} · ${d.players} (${d.fresh} ${fr ? "nouveaux" : "new"})`}>
            <span className="ast-n">{d.players || ""}</span>
            <div className="ast-bar" style={{ height: `${(d.players / top) * 100}%` }}>
              <div className="ast-bar__new" style={{ height: d.players ? `${(d.fresh / d.players) * 100}%` : 0 }} />
            </div>
            <span className="ast-d">{Number(d.day.slice(8))}</span>
          </div>
        ))}
      </div>
      <p className="ast-legend">
        <i className="ast-dot" /> {fr ? "joueurs" : "players"} <i className="ast-dot is-new" /> {fr ? "dont nouveaux" : "of which new"} ·{" "}
        {fr ? "anonyme, compté depuis le 30 nov." : "anonymous, counted since Nov 30"}
      </p>
    </div>
  );
}
