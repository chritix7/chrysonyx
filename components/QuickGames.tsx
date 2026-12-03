"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { today } from "../lib/clock";
import { isNarrowScreen, requestFullscreenSettled } from "../lib/fullscreen";
import { useLang } from "../lib/i18n";
import { useProgression } from "../lib/progression";
import {
  HILO_MAX,
  MAIN_BETS,
  RANK_LABEL,
  SCRATCH_PRIZES,
  SUIT_GLYPH,
  VIP_BETS,
  VIP_LEVEL,
  VP_ORDER,
  VP_PAYS,
  bacDeal,
  bacPayout,
  hiloChance,
  hiloMult,
  hiloWins,
  randCard,
  scratchTicket,
  shuffled,
  vpEval,
  vpHint,
  type BacBet,
  type BacRound,
  type Card,
  type QuickId,
  type ScratchTicket,
  type VpHand,
} from "../lib/quick";
import { quickPlay } from "../lib/quickPlay";
import { sfx } from "../lib/sound";
import { useBalance, useLocked } from "../lib/wallet";
import PlayingCard from "./PlayingCard";
import { TableChip } from "./ChipButton";

const fmt = (n: number) => n.toLocaleString("en-US");
const short = (n: number) => (n >= 1_000_000 ? `${n / 1_000_000}M` : n >= 1000 ? `${n / 1000}K` : String(n));
const toPc = (c: Card) => ({ rank: RANK_LABEL[c.r], suit: SUIT_GLYPH[c.s], value: 0 });
const SAVE = "royalace:quick";
const FREE_KEY = "royalace:scratch-free";
const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

const GAMES: { id: QuickId; icon: string; en: string; fr: string; s?: [string, string] }[] = [
  { id: "baccarat", icon: "9", en: "Baccarat", fr: "Baccarat" },
  { id: "videopoker", icon: "▦", en: "Video poker", fr: "Vidéo poker", s: ["V. poker", "V. poker"] },
  { id: "hilo", icon: "⇅", en: "Hi-Lo", fr: "Hi-Lo" },
  { id: "scratch", icon: "✦", en: "Scratch", fr: "Grattage" },
];

/* ───────── shared bits ───────── */
function BetPicker({ bets, value, onChange, disabled, fr }: { bets: number[]; value: number; onChange: (n: number) => void; disabled: boolean; fr: boolean }) {
  return (
    <>
    <p className="qg-betlabel">
      <span>{fr ? "Jeton" : "Chip"}</span>
      <b>◈ {fmt(value)}</b>
    </p>
    <div className="qg-bets" role="radiogroup" aria-label={fr ? "Mise" : "Bet"}>
      {bets.map((b) => (
        <button key={b} type="button" role="radio" aria-checked={value === b} aria-label={fmt(b)} disabled={disabled} onClick={() => (sfx.chip(), onChange(b))} className={`qg-chip ${value === b ? "is-on" : ""}`}>
          <TableChip amount={b} />
        </button>
      ))}
    </div>
    </>
  );
}
function Cardish({ c, down = false }: { c: Card | null; down?: boolean }) {
  return (
    <div className="qg-card">
      {c ? (
        <div key={`${c.r}${c.s}`} className="qg-card__in">
          <PlayingCard card={toPc(c)} faceDown={down} fit animated={false} />
        </div>
      ) : (
        <div className="qg-card__slot" />
      )}
    </div>
  );
}
function useBet(bets: number[], key: string) {
  const [bet, setBet] = useState(bets[Math.min(2, bets.length - 1)]);
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem(`royalace:quick-bet:${key}`));
      setBet(bets.includes(v) ? v : bets[Math.min(2, bets.length - 1)]);
    } catch {}
  }, [bets, key]);
  const set = (n: number) => {
    setBet(n);
    try {
      localStorage.setItem(`royalace:quick-bet:${key}`, String(n));
    } catch {}
  };
  return [bet, set] as const;
}

/* ───────── Baccarat ───────── */
const BAC_SPOTS: { id: BacBet; en: string; fr: string; pays: string }[] = [
  { id: "ppair", en: "P pair", fr: "Paire J", pays: "11:1" },
  { id: "player", en: "Player", fr: "Joueur", pays: "1:1" },
  { id: "tie", en: "Tie", fr: "Égal", pays: "8:1" },
  { id: "banker", en: "Banker", fr: "Banque", pays: "0.95:1" },
  { id: "bpair", en: "B pair", fr: "Paire B", pays: "11:1" },
];
function Baccarat({ vip, fr, bets: betList }: { vip: boolean; fr: boolean; bets: number[] }) {
  const balance = useBalance();
  const locked = useLocked();
  const [chip, setChip] = useBet(betList, vip ? "bac-vip" : "bac");
  const [bets, setBets] = useState<Partial<Record<BacBet, number>>>({});
  const [round, setRound] = useState<BacRound | null>(null);
  const [shown, setShown] = useState(0);
  const [result, setResult] = useState<{ back: number; staked: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const total = Object.values(bets).reduce((t, v) => t + (v ?? 0), 0);
  const place = (k: BacBet) => {
    if (busy) return;
    if (result) (setResult(null), setRound(null), setShown(0));
    if (total + chip > balance) return;
    sfx.chip();
    setBets((b) => ({ ...b, [k]: (b[k] ?? 0) + chip }));
  };
  const deal = async () => {
    if (busy || !total || !quickPlay.start(total)) return;
    setBusy(true);
    setResult(null);
    const r = bacDeal();
    setRound(r);
    setShown(0);
    const order = [0, 1, 2, 3, ...(r.player[2] ? [4] : []), ...(r.banker[2] ? [5] : [])];
    for (let i = 1; i <= order.length; i++) {
      await wait(i <= 4 ? 380 : 700);
      sfx.deal();
      setShown(i);
    }
    await wait(450);
    const back = bacPayout(bets, r);
    quickPlay.settle("baccarat", total, back, vip);
    setResult({ back, staked: total });
    setBusy(false);
  };
  // Cards in deal order: P1, B1, P2, B2, then the thirds.
  const vis = (side: "p" | "b", i: number) => {
    if (!round) return false;
    const seq: string[] = ["p0", "b0", "p1", "b1"];
    if (round.player[2]) seq.push("p2");
    if (round.banker[2]) seq.push("b2");
    return seq.indexOf(`${side}${i}`) < shown && seq.indexOf(`${side}${i}`) >= 0;
  };
  const done = !!result && !!round;
  return (
    <div className="qg-game">
      <div className="qg-felt bac-felt">
        <p className="qg-mark">
          BACCARAT<small>{fr ? "Punto Banco · la Banque paie 0,95 contre 1" : "Punto Banco · Banker pays 0.95 to 1"}</small>
        </p>
        <div className="bac-hands">
          {(["p", "b"] as const).map((side) => {
            const cards = round ? (side === "p" ? round.player : round.banker) : [];
            const val = round ? (side === "p" ? round.pv : round.bv) : null;
            const win = done && round!.winner === (side === "p" ? "player" : "banker");
            return (
              <div key={side} className={`bac-hand ${win ? "is-win" : ""}`}>
                <p className="bac-hand__t">
                  {side === "p" ? (fr ? "JOUEUR" : "PLAYER") : fr ? "BANQUE" : "BANKER"}
                  {done && <span className="bac-hand__v">{val}</span>}
                </p>
                <div className="bac-cards">
                  {[0, 1, 2].map((i) => (
                    <Cardish key={i} c={vis(side, i) ? cards[i] : null} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        {done && (
          <p className={`qg-result ${result!.back > result!.staked ? "is-win" : result!.back > 0 ? "is-push" : ""}`}>
            {round!.winner === "tie" ? (fr ? "Égalité" : "Tie") : round!.winner === "player" ? (fr ? "Le joueur gagne" : "Player wins") : fr ? "La banque gagne" : "Banker wins"}
            {result!.back > 0 && ` · ◈ ${fmt(result!.back)}`}
          </p>
        )}
        <div className="bac-spots">
          {BAC_SPOTS.map((s) => (
            <button key={s.id} type="button" onClick={() => place(s.id)} disabled={busy} className={`bac-spot is-${s.id} ${bets[s.id] ? "has-bet" : ""} ${done && ((s.id === round!.winner) || (s.id === "ppair" && round!.ppair) || (s.id === "bpair" && round!.bpair)) ? "is-win" : ""}`}>
              <span className="bac-spot__n">{fr ? s.fr : s.en}</span>
              <span className="bac-spot__p">{s.pays}</span>
              {bets[s.id] ? (
                <span className="bac-spot__chip">
                  <TableChip amount={bets[s.id]!} />
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>
      <div className="qg-console">
        <BetPicker bets={betList} value={chip} onChange={setChip} disabled={busy} fr={fr} />
        <div className="qg-actions">
          <button type="button" className="pr-btn is-ghost" disabled={busy || (!total && !result)} onClick={() => (setBets({}), setResult(null), setRound(null), setShown(0))}>
            {fr ? "Effacer" : "Clear"}
          </button>
          <button type="button" className="pr-btn qg-main" disabled={busy || !total || total > balance || (locked && !busy)} onClick={() => void deal()}>
            {busy ? "…" : result ? (fr ? `Rejouer · ◈ ${fmt(total)}` : `Rebet · ◈ ${fmt(total)}`) : fr ? `Distribuer · ◈ ${fmt(total)}` : `Deal · ◈ ${fmt(total)}`}
          </button>
        </div>
        <p className="qg-fine">{fr ? `Touche une case pour miser ${short(chip)} · Banque paie 0,95:1 · Égalité 8:1` : `Tap a box to bet ${short(chip)} · Banker pays 0.95:1 · Tie 8:1`}</p>
      </div>
    </div>
  );
}

/* ───────── Video poker ───────── */
const VP_NAME: Record<VpHand, [string, string]> = {
  royal: ["Royal flush", "Quinte flush royale"],
  sflush: ["Straight flush", "Quinte flush"],
  four: ["Four of a kind", "Carré"],
  full: ["Full house", "Full"],
  flush: ["Flush", "Couleur"],
  straight: ["Straight", "Quinte"],
  three: ["Three of a kind", "Brelan"],
  twopair: ["Two pair", "Deux paires"],
  jacks: ["Jacks or better", "Paire de valets+"],
  none: ["Nothing", "Rien"],
};
type VpSave = { game: "videopoker"; stake: number; vip: boolean; hand: Card[]; deck: Card[] };
function VideoPoker({ vip, fr, bets }: { vip: boolean; fr: boolean; bets: number[] }) {
  const balance = useBalance();
  const [bet, setBet] = useBet(bets, vip ? "vp-vip" : "vp");
  const [hand, setHand] = useState<Card[]>([]);
  const [deck, setDeck] = useState<Card[]>([]);
  const [hold, setHold] = useState([false, false, false, false, false]);
  const [phase, setPhase] = useState<"idle" | "draw" | "done">("idle");
  const [stake, setStake] = useState(0);
  const [won, setWon] = useState<{ hand: VpHand; back: number } | null>(null);
  const deal = () => {
    if (!quickPlay.start(bet)) return;
    const d = shuffled(1);
    const h = d.splice(0, 5);
    setHand(h);
    setDeck(d);
    setHold([false, false, false, false, false]);
    setStake(bet);
    setWon(null);
    setPhase("draw");
    sfx.deal();
    try {
      localStorage.setItem(SAVE, JSON.stringify({ game: "videopoker", stake: bet, vip, hand: h, deck: d } satisfies VpSave));
    } catch {}
  };
  const draw = () => {
    const d = [...deck];
    const fin = hand.map((c, i) => (hold[i] ? c : d.shift()!));
    setHand(fin);
    const h = vpEval(fin);
    const back = stake * VP_PAYS[h];
    try {
      localStorage.removeItem(SAVE);
    } catch {}
    quickPlay.settle("videopoker", stake, back, vip);
    setWon({ hand: h, back });
    setPhase("done");
    sfx.deal();
  };
  const cur = phase === "draw" ? vpEval(hand) : won?.hand ?? null;
  return (
    <div className="qg-game">
      <div className="qg-felt vp-felt">
        <p className="qg-mark">
          JACKS OR BETTER<small>{fr ? "Vidéo poker · 9/6" : "Video poker · 9/6"}</small>
        </p>
        <div className="vp-table">
          {VP_ORDER.map((k) => (
            <div key={k} className={`vp-row ${cur === k ? "is-on" : ""}`}>
              <span>{VP_NAME[k][fr ? 1 : 0]}</span>
              <span className="tabular-nums">{fmt(VP_PAYS[k] * (phase === "idle" ? bet : stake || bet))}</span>
            </div>
          ))}
        </div>
        <div className="vp-hand">
          {[0, 1, 2, 3, 4].map((i) => (
            <button key={i} type="button" disabled={phase !== "draw"} onClick={() => (sfx.flip(), setHold((h) => h.map((v, j) => (j === i ? !v : v))))} className={`vp-slot ${hold[i] && phase === "draw" ? "is-held" : ""}`}>
              <Cardish c={hand[i] ?? null} />
              <span className="vp-hold">{phase === "draw" ? (hold[i] ? (fr ? "GARDÉE" : "HELD") : fr ? "garder" : "hold") : ""}</span>
            </button>
          ))}
        </div>
        {won && <p className={`qg-result ${won.back > 0 ? "is-win" : ""}`}>{won.back > 0 ? `${VP_NAME[won.hand][fr ? 1 : 0]} · ◈ ${fmt(won.back)}` : fr ? "Pas de main payante" : "No paying hand"}</p>}
      </div>
      <div className="qg-console">
        <BetPicker bets={bets} value={bet} onChange={setBet} disabled={phase === "draw"} fr={fr} />
        <div className="qg-actions">
          <button type="button" className="pr-btn is-ghost" disabled={phase !== "draw"} onClick={() => setHold(vpHint(hand))}>
            {fr ? "Conseil" : "Hint"}
          </button>
          {phase === "draw" ? (
            <button type="button" className="pr-btn qg-main" onClick={draw}>
              {fr ? "Tirer" : "Draw"}
            </button>
          ) : (
            <button type="button" className="pr-btn qg-main" disabled={bet > balance} onClick={deal}>
              {fr ? `Distribuer · ◈ ${fmt(bet)}` : `Deal · ◈ ${fmt(bet)}`}
            </button>
          )}
        </div>
        <p className="qg-fine">{fr ? "Jacks or Better 9/6 · garde tes cartes puis tire une fois · retour 99,5 %" : "Jacks or Better 9/6 · hold, then draw once · 99.5% return"}</p>
      </div>
    </div>
  );
}

/* ───────── Hi-Lo ───────── */
type HiloSave = { game: "hilo"; stake: number; vip: boolean; mult: number };
function HiLo({ vip, fr, bets }: { vip: boolean; fr: boolean; bets: number[] }) {
  const balance = useBalance();
  const [bet, setBet] = useBet(bets, vip ? "hilo-vip" : "hilo");
  const [card, setCard] = useState<Card | null>(null);
  const [trail, setTrail] = useState<Card[]>([]);
  const [mult, setMult] = useState(1);
  const [stake, setStake] = useState(0);
  const [phase, setPhase] = useState<"idle" | "play" | "lost" | "cashed">("idle");
  const [skips, setSkips] = useState(3);
  const [last, setLast] = useState(0);
  const save = (m: number, st: number) => {
    try {
      localStorage.setItem(SAVE, JSON.stringify({ game: "hilo", stake: st, vip, mult: m } satisfies HiloSave));
    } catch {}
  };
  const start = () => {
    if (!quickPlay.start(bet)) return;
    setStake(bet);
    setMult(1);
    setCard(randCard());
    setTrail([]);
    setSkips(3);
    setPhase("play");
    sfx.deal();
    save(1, bet);
  };
  const guess = (dir: "hi" | "lo") => {
    if (!card || phase !== "play") return;
    const next = randCard();
    const m = hiloMult(card.r, dir);
    sfx.flip();
    setTrail((t) => [...t.slice(-5), card]);
    setCard(next);
    if (hiloWins(card.r, next.r, dir)) {
      const nm = Math.min(HILO_MAX, Math.round(mult * m * 100) / 100);
      setMult(nm);
      save(nm, stake);
      if (nm >= HILO_MAX) cash(nm);
    } else {
      try {
        localStorage.removeItem(SAVE);
      } catch {}
      quickPlay.settle("hilo", stake, 0, vip);
      setLast(0);
      setPhase("lost");
    }
  };
  const cash = (m = mult) => {
    const back = Math.floor(stake * m);
    try {
      localStorage.removeItem(SAVE);
    } catch {}
    quickPlay.settle("hilo", stake, back, vip);
    setLast(back);
    setPhase("cashed");
  };
  const skip = () => {
    if (!skips || phase !== "play") return;
    setSkips((n) => n - 1);
    setTrail((t) => [...t.slice(-5), card!]);
    setCard(randCard());
    sfx.flip();
  };
  const can = (dir: "hi" | "lo") => !!card && hiloMult(card.r, dir) >= 1.01;
  return (
    <div className="qg-game">
      <div className="qg-felt hilo-felt">
        <p className="qg-mark">
          HI · LO<small>{fr ? "Plus haut ou plus bas" : "Higher or lower"}</small>
        </p>
        <div className="hilo-trail">
          {trail.map((c, i) => (
            <div key={i} className="hilo-mini">
              <Cardish c={c} />
            </div>
          ))}
        </div>
        <div className="hilo-main">
          <div className="hilo-card">
            <Cardish c={card} />
          </div>
          <div className="hilo-mult">
            <span className="hilo-mult__k">{fr ? "Multiplicateur" : "Multiplier"}</span>
            <span className="hilo-mult__v">×{mult.toFixed(2)}</span>
            {phase === "play" && <span className="hilo-mult__s">◈ {fmt(Math.floor(stake * mult))}</span>}
          </div>
        </div>
        {phase === "lost" && <p className="qg-result">{fr ? "Perdu · la carte ne passait pas" : "Lost · wrong call"}</p>}
        {phase === "cashed" && <p className="qg-result is-win">{fr ? `Encaissé · ◈ ${fmt(last)}` : `Cashed out · ◈ ${fmt(last)}`}</p>}
      </div>
      <div className="qg-console">
        {phase === "play" ? (
          <>
            <div className="hilo-calls">
              <button type="button" className="hilo-call is-hi" disabled={!can("hi")} onClick={() => guess("hi")}>
                <span>▲ {fr ? "Plus haut ou égal" : "Higher or same"}</span>
                <small>
                  ×{card ? hiloMult(card.r, "hi").toFixed(2) : "—"} · {card ? Math.round(hiloChance(card.r, "hi") * 100) : 0}%
                </small>
              </button>
              <button type="button" className="hilo-call is-lo" disabled={!can("lo")} onClick={() => guess("lo")}>
                <span>▼ {fr ? "Plus bas ou égal" : "Lower or same"}</span>
                <small>
                  ×{card ? hiloMult(card.r, "lo").toFixed(2) : "—"} · {card ? Math.round(hiloChance(card.r, "lo") * 100) : 0}%
                </small>
              </button>
            </div>
            <div className="qg-actions">
              <button type="button" className="pr-btn is-ghost" disabled={!skips} onClick={skip}>
                {fr ? `Passer (${skips})` : `Skip (${skips})`}
              </button>
              <button type="button" className="pr-btn qg-main" disabled={mult <= 1} onClick={() => cash()}>
                {fr ? `Encaisser · ◈ ${fmt(Math.floor(stake * mult))}` : `Cash out · ◈ ${fmt(Math.floor(stake * mult))}`}
              </button>
            </div>
          </>
        ) : (
          <>
            <BetPicker bets={bets} value={bet} onChange={setBet} disabled={false} fr={fr} />
            <div className="qg-actions">
              <button type="button" className="pr-btn qg-main col-span-2" disabled={bet > balance} onClick={start}>
                {fr ? `Jouer · ◈ ${fmt(bet)}` : `Play · ◈ ${fmt(bet)}`}
              </button>
            </div>
          </>
        )}
        <p className="qg-fine">{fr ? `Devine la carte suivante, les gains se multiplient · encaisse quand tu veux · jusqu'à ×${HILO_MAX}` : `Call the next card, wins multiply · cash out any time · up to ×${HILO_MAX}`}</p>
      </div>
    </div>
  );
}

/* ───────── Scratch ───────── */
function Scratch({ vip, fr, bets }: { vip: boolean; fr: boolean; bets: number[] }) {
  const balance = useBalance();
  const [bet, setBet] = useBet(bets, vip ? "sc-vip" : "sc");
  const [ticket, setTicket] = useState<(ScratchTicket & { price: number; free: boolean }) | null>(null);
  const [open, setOpen] = useState<boolean[]>(Array(9).fill(false));
  const [paid, setPaid] = useState(false);
  const [freeDay, setFreeDay] = useState("");
  useEffect(() => {
    try {
      setFreeDay(localStorage.getItem(FREE_KEY) ?? "");
    } catch {}
  }, []);
  const freeReady = freeDay !== today();
  const buy = (free: boolean) => {
    const price = free ? 1000 : bet;
    if (!free && !quickPlay.start(price)) return;
    if (free) {
      try {
        localStorage.setItem(FREE_KEY, today());
      } catch {}
      setFreeDay(today());
      window.dispatchEvent(new Event("royal-ace:scratch-used"));
    }
    setTicket({ ...scratchTicket(), price, free });
    setOpen(Array(9).fill(false));
    setPaid(false);
    sfx.deal();
  };
  const finish = (t: NonNullable<typeof ticket>) => {
    if (paid) return;
    setPaid(true);
    const back = t.price * t.mult;
    if (t.free) quickPlay.gift("scratch", back);
    else quickPlay.settle("scratch", t.price, back, vip);
  };
  const reveal = (i: number) => {
    if (!ticket || open[i]) return;
    const next = open.map((v, j) => v || j === i);
    setOpen(next);
    sfx.card();
    if (next.every(Boolean)) finish(ticket);
  };
  const all = () => {
    if (!ticket) return;
    setOpen(Array(9).fill(true));
    finish(ticket);
  };
  const doneT = ticket && open.every(Boolean);
  const winSym = doneT ? ticket!.sym : null;
  return (
    <div className="qg-game">
      <div className="qg-felt sc-felt">
        <div className={`sc-ticket ${ticket ? "" : "is-empty"}`}>
          <p className="sc-ticket__brand">ROYAL SCRATCH</p>
          <p className="sc-ticket__t">{fr ? "Trois identiques = gagné" : "Three alike = win"}</p>
          <div className="sc-grid">
            {Array.from({ length: 9 }, (_, i) => (
              <button key={i} type="button" disabled={!ticket || open[i]} onClick={() => reveal(i)} onPointerEnter={(e) => e.buttons && reveal(i)} className={`sc-cell ${ticket && open[i] ? "is-open" : ""} ${winSym && ticket!.cells[i] === winSym ? "is-win" : ""}`}>
                {ticket && open[i] ? ticket.cells[i] : ""}
              </button>
            ))}
          </div>
          <div className="sc-prizes">
            {SCRATCH_PRIZES.map((p) => (
              <span key={p.sym}>
                {p.sym}
                {p.sym}
                {p.sym} <b>×{p.mult}</b>
              </span>
            ))}
          </div>
        </div>
        {doneT && <p className={`qg-result ${ticket!.mult > 0 ? "is-win" : ""}`}>{ticket!.mult > 0 ? `${fr ? "Gagné" : "Won"} · ◈ ${fmt(ticket!.price * ticket!.mult)}` : fr ? "Pas de chance cette fois" : "No luck this time"}</p>}
      </div>
      <div className="qg-console">
        {ticket && !doneT ? (
          <div className="qg-actions">
            <button type="button" className="pr-btn qg-main col-span-2" onClick={all}>
              {fr ? "Tout gratter" : "Scratch all"}
            </button>
          </div>
        ) : (
          <>
            <BetPicker bets={bets} value={bet} onChange={setBet} disabled={false} fr={fr} />
            <div className="qg-actions">
              <button type="button" className="pr-btn is-ghost" disabled={!freeReady} onClick={() => buy(true)}>
                {freeReady ? (fr ? "🎁 Ticket offert" : "🎁 Free ticket") : fr ? "Offert demain" : "Free tomorrow"}
              </button>
              <button type="button" className="pr-btn qg-main" disabled={bet > balance} onClick={() => buy(false)}>
                {fr ? `Acheter · ◈ ${fmt(bet)}` : `Buy · ◈ ${fmt(bet)}`}
              </button>
            </div>
          </>
        )}
        <p className="qg-fine">{fr ? "Gratte les 9 cases du doigt · un ticket de ◈ 1 000 offert chaque jour · retour 95 %" : "Scratch the 9 boxes · a free ◈ 1,000 ticket every day · 95% return"}</p>
      </div>
    </div>
  );
}

/** The quick-games hall: four games, in the main room or the VIP salon. */
export default function QuickGames({ active, focus = false, onFocusChange }: { active: boolean; focus?: boolean; onFocusChange?: (v: boolean) => void }) {
  const fr = useLang() === "fr";
  const prog = useProgression();
  const locked = useLocked();
  const [game, setGame] = useState<QuickId>("baccarat");
  const [vip, setVip] = useState(false);
  const vipOpen = prog.level >= VIP_LEVEL;
  // A round left open (reload): video poker is paid on the cards in hand, Hi-Lo is cashed out.
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE) ?? "null") as VpSave | HiloSave | null;
      if (!s) return;
      localStorage.removeItem(SAVE);
      if (s.game === "videopoker") quickPlay.settle("videopoker", s.stake, s.stake * VP_PAYS[vpEval(s.hand)], s.vip);
      else if (s.game === "hilo") quickPlay.settle("hilo", s.stake, Math.floor(s.stake * s.mult), s.vip);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      const g = localStorage.getItem("royalace:quick-game") as QuickId | null;
      if (g && GAMES.some((x) => x.id === g)) setGame(g);
      setVip(localStorage.getItem("royalace:quick-vip") === "1");
    } catch {}
  }, []);
  // "Collect all" opens the free scratch ticket directly.
  useEffect(() => {
    const on = (e: Event) => {
      const g = (e as CustomEvent<QuickId>).detail;
      if (GAMES.some((x) => x.id === g)) setGame(g);
    };
    window.addEventListener("royal-ace:quick-game", on);
    return () => window.removeEventListener("royal-ace:quick-game", on);
  }, []);
  useEffect(() => {
    if (!vipOpen && vip) setVip(false);
  }, [vipOpen, vip]);
  const pick = (g: QuickId) => {
    if (locked) return;
    setGame(g);
    try {
      localStorage.setItem("royalace:quick-game", g);
    } catch {}
  };
  const toggleVip = () => {
    if (locked || !vipOpen) return;
    setVip((v) => {
      try {
        localStorage.setItem("royalace:quick-vip", v ? "0" : "1");
      } catch {}
      return !v;
    });
  };
  const bets = useMemo(() => (vip ? VIP_BETS : MAIN_BETS), [vip]);

  // ---- Focus: the table alone, full screen (F to toggle, Esc to leave)
  const closeRef = useRef(onFocusChange);
  closeRef.current = onFocusChange;
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (t && t.closest("input, textarea, select, [contenteditable]"))) return;
      if (e.key.toLowerCase() === "f" && !document.querySelector("[role=dialog][aria-modal=true]")) window.dispatchEvent(new CustomEvent("royal-ace:toggle-focus"));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
  useEffect(() => {
    if (!focus) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    (document.activeElement as HTMLElement | null)?.blur?.();
    const wasFs = Boolean(document.fullscreenElement);
    // Computers go full screen too; phones keep the browser as it is.
    const cancel = isNarrowScreen() ? () => {} : requestFullscreenSettled(() => {});
    let entered = false;
    const onFs = () => {
      if (document.fullscreenElement) entered = true;
      else if (entered && !wasFs) closeRef.current?.(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement && !document.querySelector("[role=dialog][aria-modal=true]")) closeRef.current?.(false);
    };
    document.addEventListener("fullscreenchange", onFs);
    window.addEventListener("keydown", onKey);
    return () => {
      cancel();
      document.removeEventListener("fullscreenchange", onFs);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      if (!wasFs && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    };
  }, [focus]);

  if (!active) return null;
  return (
    <div className={`qg-root ${vip ? "is-vip" : ""} ${focus ? "is-focus" : "h-[calc(100dvh_-_10.15rem_-_env(safe-area-inset-top))] min-h-[500px] lg:h-[calc(100dvh-10rem)] lg:min-h-[540px]"}`} translate="no">
      <div className="qg-top">
        <div className="qg-tabs" role="tablist">
          {GAMES.map((g) => (
            <button key={g.id} type="button" role="tab" aria-selected={game === g.id} disabled={locked && game !== g.id} onClick={() => pick(g.id)} className={`qg-tab ${game === g.id ? "is-on" : ""}`}>
              <span className="qg-tab__i" aria-hidden="true">
                {g.icon}
              </span>
              <span className="qg-tab__n">
                {g.s ? (
                  <>
                    <span className="max-sm:hidden">{fr ? g.fr : g.en}</span>
                    <span className="sm:hidden">{g.s[fr ? 1 : 0]}</span>
                  </>
                ) : fr ? g.fr : g.en}
              </span>
            </button>
          ))}
        </div>
        <button type="button" onClick={toggleVip} disabled={locked} className={`qg-vip ${vip ? "is-on" : ""} ${vipOpen ? "" : "is-locked"}`} title={vipOpen ? "" : fr ? `Ouvre au niveau ${VIP_LEVEL} (VIP Or)` : `Opens at level ${VIP_LEVEL} (VIP Gold)`}>
          {vipOpen ? (vip ? (fr ? "♛ Salon VIP" : "♛ VIP salon") : fr ? "Salle" : "Main room") : `🔒 VIP · ${fr ? "niv." : "lv"} ${VIP_LEVEL}`}
        </button>
        {focus && (
          <button type="button" onClick={() => onFocusChange?.(false)} className="qg-exit" aria-label={fr ? "Quitter le mode focus" : "Exit focus mode"} title={fr ? "Quitter (Échap)" : "Exit (Esc)"}>
            ✕<span className="max-sm:hidden">{fr ? "Quitter" : "Exit"}</span>
          </button>
        )}
      </div>
      {vip && <p className="qg-viptag">{fr ? "Salon VIP · mises jusqu'à ◈ 5M · XP ×1,5" : "VIP salon · bets up to ◈ 5M · XP ×1.5"}</p>}
      {game === "baccarat" && <Baccarat key={`b${vip}`} vip={vip} fr={fr} bets={bets} />}
      {game === "videopoker" && <VideoPoker key={`v${vip}`} vip={vip} fr={fr} bets={bets} />}
      {game === "hilo" && <HiLo key={`h${vip}`} vip={vip} fr={fr} bets={bets} />}
      {game === "scratch" && <Scratch key={`s${vip}`} vip={vip} fr={fr} bets={bets} />}
    </div>
  );
}
