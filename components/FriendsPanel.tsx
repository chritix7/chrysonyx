"use client";

import Skel from "./Skel";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { DUEL_BETS, DUEL_PRIZE_MULT, DUEL_SPINS, GIFT_AMOUNT } from "../lib/duelRules";
import { useCloud } from "../lib/cloud";
import { useDuel } from "../lib/duel";
import { friends, useFriends, type DuelView, type Friend, type PublicCard } from "../lib/friends";
import { useLang } from "../lib/i18n";
import { itemOf } from "../lib/shop";
import { SKINS, useOpenSkins, type SkinId } from "../lib/skins";
import { AvatarBadge } from "./Avatar";
import { limitedName } from "./LimitedShop";
import { Medal } from "./TrophiesSheet";
import { referral, useReferral, REF_ROUNDS } from "../lib/referral";
import { Cup } from "./RankingPanel";

const fmt = (n: number) => Math.floor(n).toLocaleString("en-US");
const signed = (n: number) => `${n >= 0 ? "+" : "−"}◈ ${fmt(Math.abs(n))}`;
const GAME: Record<string, [string, string]> = {
  lobby: ["in the lobby", "dans le lobby"],
  blackjack: ["at Blackjack", "au Blackjack"],
  slots: ["at the slots", "aux machines"],
  roulette: ["at Roulette", "à la Roulette"],
  poker: ["at Hold'em", "au Hold'em"],
  craps: ["at Craps", "au Craps"],
  penalty: ["at Penalty", "au Penalty"],
  sports: ["at the Sportsbook", "aux paris sportifs"],
  quick: ["at the quick games", "aux jeux rapides"],
};
/** "at Royal Bells" / "au Royal Bells", "at Blackjack"… */
function doing(game: string, fr: boolean) {
  if (game.startsWith("slots:")) {
    const t = SKINS[game.slice(6) as SkinId]?.title;
    if (t) return fr ? `joue à ${t}` : `playing ${t}`;
  }
  const g = GAME[game];
  return g ? (fr ? `en ligne ${g[1]}` : `online ${g[0]}`) : fr ? "en ligne" : "online";
}
const ERR: Record<string, [string, string]> = {
  "not-found": ["No player with that nickname", "Aucun joueur avec ce pseudo"],
  self: ["That's you!", "C'est toi !"],
  "no-nick": ["Pick your nickname first (tap your name in the lobby)", "Choisis d'abord ton pseudo (touche ton nom dans le lobby)"],
  "bad-nick": ["2 to 16 letters or numbers", "2 à 16 lettres ou chiffres"],
  "too-many": ["Friend list full", "Liste d'amis pleine"],
  "slow-down": ["Too many tries today", "Trop d'essais aujourd'hui"],
  already: ["Already sent today", "Déjà envoyé aujourd'hui"],
  "not-friend": ["You're not friends", "Vous n'êtes pas amis"],
  closed: ["This duel is closed", "Ce duel est terminé"],
};
const errText = (e: unknown, fr: boolean) => {
  const k = e instanceof Error ? e.message : "";
  const t = ERR[k] ?? ["Something went wrong, try again", "Un souci, réessaie"];
  return fr ? t[1] : t[0];
};
const machineName = (id: string) => SKINS[id as SkinId]?.title ?? id;

/** Friends, gifts and duels (a tab of the profile sheet). */
export default function FriendsPanel({ onJoin }: { onJoin?: () => void }) {
  const f = useFriends();
  const linked = useCloud().linked;
  const fr = useLang() === "fr";
  const [nick, setNick] = useState("");
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<Friend | null>(null);
  useEffect(() => {
    if (linked) {
      void friends.refresh();
      void referral.refresh();
    }
  }, [linked]);

  if (!linked)
    return (
      <div translate="no">
        <button
          type="button"
          onClick={() => {
            onJoin?.();
            window.dispatchEvent(new CustomEvent("royal-ace:settings"));
          }}
          className="rk-join"
        >
          <span className="rk-join__t">{fr ? "Joue avec tes amis" : "Play with your friends"}</span>
          <span className="rk-join__s">{fr ? "Connecte-toi pour ajouter des amis, leur envoyer un cadeau chaque jour et les défier en duel." : "Sign in to add friends, send them a daily gift and challenge them to duels."}</span>
        </button>
      </div>
    );

  const add = async () => {
    if (!nick.trim() || busy) return;
    setBusy(true);
    try {
      const st = await friends.add(nick.trim());
      setMsg({ ok: true, t: st === "friends" ? (fr ? "Vous êtes amis ✓" : "You're friends ✓") : fr ? "Demande envoyée ✓" : "Request sent ✓" });
      setNick("");
    } catch (e) {
      setMsg({ ok: false, t: errText(e, fr) });
    }
    setBusy(false);
  };
  const giftTotal = f.gifts.reduce((t, g) => t + g.amount, 0);
  const duels = f.duels.filter((d) => d.state !== "declined").slice(0, 8);

  return (
    <div translate="no" className="space-y-3">
      {/* My nickname + add a friend */}
      <div className="fr-add">
        <p className="text-[11px] text-white/55">
          {fr ? "Ton pseudo : " : "Your nickname: "}
          <b className="text-[#f5d778]">{f.nick ?? "—"}</b>
          {fr ? " · donne-le à tes amis pour qu'ils t'ajoutent" : " · share it so friends can add you"}
        </p>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <input value={nick} onChange={(e) => (setNick(e.target.value), setMsg(null))} maxLength={16} placeholder={fr ? "Pseudo d'un ami" : "A friend's nickname"} className="rk-admin__in" autoComplete="off" />
          <button type="submit" disabled={busy || !nick.trim()} className="rk-admin__btn">
            {fr ? "Ajouter" : "Add"}
          </button>
        </form>
        {msg && <p className={`mt-1 text-[11px] ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.t}</p>}
      </div>

      <InviteCard fr={fr} />

      {/* Gifts waiting */}
      {f.gifts.length > 0 && (
        <div className="rk-prize">
          <span className="text-2xl" aria-hidden="true">
            🎁
          </span>
          <div className="min-w-0 flex-1">
            <p className="rk-prize__t">{fr ? `${f.gifts.length} cadeau${f.gifts.length > 1 ? "x" : ""} reçu${f.gifts.length > 1 ? "s" : ""}` : `${f.gifts.length} gift${f.gifts.length > 1 ? "s" : ""} received`}</p>
            <p className="rk-prize__s truncate">{f.gifts.slice(0, 3).map((g) => g.from).join(", ")}{f.gifts.length > 3 ? "…" : ""}</p>
          </div>
          <button type="button" className="rk-admin__btn" onClick={() => void friends.claimGifts().catch(() => {})}>
            ◈ {fmt(giftTotal)}
          </button>
        </div>
      )}

      {/* Requests */}
      {f.incoming.length > 0 && (
        <section>
          <p className="rk-champs__h !text-left">{fr ? "Demandes d'amis" : "Friend requests"}</p>
          <ul className="space-y-1">
            {f.incoming.map((r) => (
              <li key={r.id} className="rk-row">
                <AvatarBadge id={r.avatar || "av:ace"} frame={r.frame ?? ""} size="sm" />
                <span className="min-w-0 flex-1 truncate">{r.nick}</span>
                <button type="button" className="rk-admin__mini" aria-label={fr ? "Accepter" : "Accept"} onClick={() => void friends.act("accept", r.id)}>
                  ✓
                </button>
                <button type="button" className="rk-admin__mini is-no" aria-label={fr ? "Refuser" : "Decline"} onClick={() => void friends.act("decline", r.id)}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Duels */}
      {duels.length > 0 && (
        <section>
          <p className="rk-champs__h !text-left">{fr ? "Duels" : "Duels"}</p>
          <ul className="space-y-1">
            {duels.map((d) => (
              <DuelRow key={d.id} d={d} fr={fr} />
            ))}
          </ul>
        </section>
      )}

      {/* Friends */}
      <section>
        <p className="rk-champs__h !text-left">
          {fr ? "Amis" : "Friends"} · {f.friends.length}
        </p>
        {f.loading && !f.loaded ? (
          <Skel rows={3} />
        ) : f.friends.length === 0 ? (
          <p className="py-4 text-center text-[12px] text-white/45">{fr ? "Pas encore d'amis : ajoute-les avec leur pseudo." : "No friends yet: add them by nickname."}</p>
        ) : (
          <ul className="space-y-1">
            {f.friends.map((x) => (
              <li key={x.id} className="rk-row !py-1.5">
                <button type="button" onClick={() => setCard(x.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  <span className="relative shrink-0">
                    <AvatarBadge id={x.avatar || "av:ace"} frame={x.frame ?? ""} size="sm" />
                    <span className={`fr-dot ${x.online ? "is-on" : ""}`} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">
                      {x.nick}
                      {x.founder && <span className="rk-founder ml-1.5">✦</span>}
                    </span>
                    <span className="block truncate text-[10px] font-medium text-white/45">
                      {x.online ? <span className="text-emerald-300/90">{doing(x.game, fr)}</span> : fr ? `Niveau ${x.level}` : `Level ${x.level}`}
                      {x.week !== null && ` · ${signed(x.week)}`}
                    </span>
                  </span>
                </button>
                <button type="button" disabled={x.gifted} onClick={() => void friends.gift(x.id).catch(() => {})} className="fr-act" title={fr ? `Offrir ◈ ${fmt(GIFT_AMOUNT)} (la maison paie)` : `Send ◈ ${fmt(GIFT_AMOUNT)} (the house pays)`} aria-label={fr ? "Offrir un cadeau" : "Send a gift"}>
                  {x.gifted ? "✓" : "🎁"}
                </button>
                <button type="button" onClick={() => setChallenge(x)} className="fr-act is-duel" aria-label={fr ? "Défier en duel" : "Challenge to a duel"}>
                  ⚔
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {f.outgoing.length > 0 && (
        <p className="text-[10.5px] text-white/40">
          {fr ? "En attente : " : "Pending: "}
          {f.outgoing.map((o, i) => (
            <span key={o.id}>
              {i > 0 && ", "}
              {o.nick}{" "}
              <button type="button" className="underline decoration-white/20 hover:text-white/70" onClick={() => void friends.act("cancel", o.id)}>
                {fr ? "annuler" : "cancel"}
              </button>
            </span>
          ))}
        </p>
      )}
      <p className="text-center text-[10px] text-white/35">
        {fr
          ? `Cadeau : ◈ ${fmt(GIFT_AMOUNT)} par ami et par jour, offerts par la maison. Les jetons ne s'échangent jamais entre joueurs.`
          : `Gift: ◈ ${fmt(GIFT_AMOUNT)} per friend per day, paid by the house. Chips are never traded between players.`}
      </p>

      {card && <PlayerCard id={card} onClose={() => setCard(null)} onChallenge={(fx) => (setCard(null), setChallenge(fx))} />}
      {challenge && <DuelCreate friend={challenge} onClose={() => setChallenge(null)} />}
    </div>
  );
}

function DuelRow({ d, fr }: { d: DuelView; fr: boolean }) {
  const active = useDuel().active;
  const [err, setErr] = useState("");
  const playing = active?.id === d.id;
  const mine = d.me !== null;
  const status =
    d.state === "done"
      ? d.winner === "me"
        ? fr
          ? "Gagné"
          : "Won"
        : d.winner === "them"
          ? fr
            ? "Perdu"
            : "Lost"
          : fr
            ? "Égalité"
            : "Tie"
      : mine
        ? fr
          ? "En attente de l'autre joueur"
          : "Waiting for the other player"
        : d.mine
          ? fr
            ? "À toi de jouer"
            : "Your turn"
          : fr
            ? "Te défie !"
            : "Challenges you!";
  return (
    <li className={`rk-row !py-1.5 ${d.state === "done" && d.winner === "me" ? "is-you" : ""}`}>
      <span className="text-[15px]" aria-hidden="true">
        ⚔
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">
          {d.opp} · <span className="text-white/55">{status}</span>
        </span>
        <span className="block truncate text-[10px] font-medium text-white/45">
          {machineName(d.machine)} · {d.spins} {fr ? "tours" : "spins"} · ◈ {fmt(d.bet)}
          {d.state === "done" && ` · ${fmt(d.me ?? 0)} ${fr ? "contre" : "vs"} ${fmt(d.them ?? 0)}`}
          {d.state === "open" && mine && ` · ${fr ? "toi" : "you"} ◈ ${fmt(d.me ?? 0)}`}
        </span>
        {err && <span className="block text-[10px] text-red-300">{err}</span>}
      </span>
      {d.state === "open" && !mine && (
        <>
          <button
            type="button"
            className="rk-admin__btn !px-3 !py-1 !text-[11px]"
            onClick={() =>
              void friends.play(d.id).catch((e) => setErr(errText(e, fr)))
            }
          >
            {playing ? (fr ? "Reprendre" : "Resume") : fr ? "Jouer" : "Play"}
          </button>
          {!d.mine && !playing && (
            <button type="button" className="rk-admin__mini is-no" aria-label={fr ? "Refuser" : "Decline"} onClick={() => void friends.decline(d.id)}>
              ✕
            </button>
          )}
        </>
      )}
      {d.prize > 0 && (
        <button type="button" className="rk-admin__btn !px-3 !py-1 !text-[11px]" onClick={() => void friends.claimDuel(d.id).catch(() => {})}>
          ◈ {fmt(d.prize)}
        </button>
      )}
    </li>
  );
}

/** Pick the machine and the bet, then send the challenge. */
function DuelCreate({ friend, onClose }: { friend: Friend; onClose: () => void }) {
  const fr = useLang() === "fr";
  const open = useOpenSkins();
  const [machine, setMachine] = useState<string>("classic");
  const [bet, setBet] = useState<number>(DUEL_BETS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async (playNow: boolean) => {
    setBusy(true);
    try {
      const d = await friends.challenge(friend.id, machine, bet);
      if (playNow) await friends.play(d.id);
      onClose();
    } catch (e) {
      setErr(errText(e, fr));
      setBusy(false);
    }
  };
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="safe-y fixed inset-0 z-[170] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" translate="no">
      <button type="button" aria-label="Close" onClick={onClose} className="backdrop-in absolute inset-0 cursor-default bg-black/75" />
      <div className="lb-detail relative w-full max-w-md p-5">
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#d7b45b]/80">{fr ? "Duel" : "Duel"}</p>
        <h2 className="font-display gold-text mt-0.5 text-2xl font-bold tracking-[0.08em]">
          {fr ? "Défier" : "Challenge"} {friend.nick}
        </h2>
        <p className="mt-1.5 text-[11.5px] leading-snug text-white/60">
          {fr
            ? `${DUEL_SPINS} tours chacun, même machine, même mise et exactement les mêmes tirages. Le meilleur total gagne ◈ ${fmt(bet * DUEL_PRIZE_MULT)} offerts par la maison. Tes choix font la différence : quitte ou double, coffres…`
            : `${DUEL_SPINS} spins each, same machine, same bet and the very same draws. The best total wins ◈ ${fmt(bet * DUEL_PRIZE_MULT)} from the house. Your choices make the difference: gamble, vault picks…`}
        </p>
        <p className="rk-champs__h mt-3 !text-left">{fr ? "Machine" : "Machine"}</p>
        <div className="flex flex-wrap gap-1.5">
          {open.map((id) => (
            <button key={id} type="button" onClick={() => setMachine(id)} className={`lb-machine !px-3 !py-1 !text-[10px] is-${id} ${machine === id ? "!bg-[#d7b45b]/25" : ""}`} aria-pressed={machine === id}>
              {SKINS[id].title}
            </button>
          ))}
        </div>
        <p className="rk-champs__h mt-3 !text-left">{fr ? "Mise par tour" : "Bet per spin"}</p>
        <div className="grid grid-cols-3 gap-1.5">
          {DUEL_BETS.map((b) => (
            <button key={b} type="button" onClick={() => setBet(b)} className={`st-choice ${bet === b ? "is-on" : ""}`}>
              ◈ {fmt(b)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[10.5px] text-white/40">
          {fr ? `Coût : jusqu'à ◈ ${fmt(bet * DUEL_SPINS)} de ton solde (les gains te reviennent).` : `Cost: up to ◈ ${fmt(bet * DUEL_SPINS)} from your balance (winnings are yours).`}
        </p>
        {err && <p className="mt-1 text-[11px] text-red-300">{err}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={() => void go(false)} className="st-choice">
            {fr ? "Envoyer" : "Send"}
          </button>
          <button type="button" disabled={busy} onClick={() => void go(true)} className="rk-admin__btn !py-2">
            {fr ? "Envoyer et jouer" : "Send & play"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A player's public card (from the friends list or the ranking). */
export function PlayerCard({ id, onClose, onChallenge }: { id: string; onClose: () => void; onChallenge?: (f: Friend) => void }) {
  const fr = useLang() === "fr";
  const [c, setC] = useState<PublicCard | null>(null);
  const [err, setErr] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    friends.card(id).then(setC, () => setErr(true));
  }, [id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  const title = c?.pub.title && c.pub.title !== "title:newcomer" ? itemOf(c.pub.title)?.glyph : null;
  const finish = c?.pub.card && c.pub.card !== "card:gold" ? `is-${c.pub.card.slice(5)}` : "";
  return createPortal(
    <div className="safe-y fixed inset-0 z-[170] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" translate="no">
      <button type="button" aria-label="Close" onClick={onClose} className="backdrop-in absolute inset-0 cursor-default bg-black/75" />
      <div className="lb-detail relative max-h-[92dvh] w-full max-w-md overflow-y-auto p-4 pt-14">
        <span className="absolute right-3 top-3 z-10">
          <button type="button" onClick={onClose} aria-label="Close" className="rl-icon-key">
            ✕
          </button>
        </span>
        {!c ? (
          err ? <p className="py-10 text-center text-[12px] text-white/45">{fr ? "Profil introuvable." : "Profile not found."}</p> : <Skel rows={3} card />
        ) : (
          <>
            <div className={`vip-card ${finish}`}>
              <div className="flex items-start justify-between">
                <span className="vip-card__brand">CHRYSONYX</span>
                <span className="vip-card__tier">
                  {fr ? "Niveau" : "Level"} {c.pub.level ?? 1}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="vip-card__chip" aria-hidden="true" />
                <AvatarBadge id={c.you ? undefined : c.pub.avatar || "av:ace"} frame={c.you ? undefined : c.pub.frame ?? ""} size="md" />
              </div>
              <div>
                <p className="vip-card__name">
                  {c.nick} {c.founder && <span className="rk-founder align-middle">✦ {fr ? "Fondateur" : "Founder"}</span>}
                </p>
                {title && <p className="pl-title -mt-0.5 text-[11px] uppercase !tracking-[0.22em]">{title}</p>}
              </div>
              <div className="flex items-end justify-between">
                <span className="vip-card__meta">
                  {c.online ? (<><span className="text-emerald-400">● </span>{doing(c.pub.game ?? "", fr)}</>) : c.pub.since ? (fr ? `Membre depuis ${c.pub.since}` : `Member since ${c.pub.since}`) : ""}
                </span>
                <span className="vip-card__rank inline-flex items-center gap-1">
                  {c.cups > 0 && (
                    <>
                      <Cup size={12} /> {c.cups}
                    </>
                  )}
                </span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(
                [
                  [fr ? "Cette semaine" : "This week", c.week.score === null ? "—" : signed(c.week.score)],
                  [fr ? "Classement" : "Rank", c.week.rank ? `#${c.week.rank}` : "—"],
                  [fr ? "Plus gros gain" : "Biggest win", c.pub.biggest ? `◈ ${fmt(c.pub.biggest)}` : "—"],
                  [fr ? "Manches jouées" : "Rounds played", c.pub.rounds ? fmt(c.pub.rounds) : "—"],
                  [fr ? "Duels gagnés" : "Duels won", `${c.duels.won}`],
                  [fr ? "Duels perdus" : "Duels lost", `${c.duels.lost}`],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="lb-fact">
                  <span className="lb-fact__k">{k}</span>
                  <span className="lb-fact__v">{v}</span>
                </div>
              ))}
            </div>
            {(c.pub.badges ?? []).length > 0 && (
              <div className="mt-3 flex items-center gap-1.5">
                {(c.pub.badges ?? []).map((id) => (
                  <Medal key={id} id={id} fr={fr} size="sm" />
                ))}
              </div>
            )}
            {c.limited && Object.keys(c.limited).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5" translate="no">
                {Object.entries(c.limited).map(([id, n]) => (
                  <span key={id} className="lim-chip">
                    ✦ {limitedName(id, fr)} · {fr ? "n°" : "No."} {n}
                  </span>
                ))}
              </div>
            )}
            {c.trophies.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {c.trophies.map((t) => (
                  <span key={t.week} className="rk-trophy">
                    <Cup place={t.place} size={15} /> {t.place === 1 ? (fr ? "1er" : "1st") : t.place === 2 ? (fr ? "2e" : "2nd") : fr ? "3e" : "3rd"} · {t.week.slice(5).split("-").reverse().join("/")}
                  </span>
                ))}
              </div>
            )}
            {!c.you && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {c.friend ? (
                  <>
                    <button type="button" className="st-choice" onClick={() => void friends.act("remove", c.id).then(() => setC({ ...c, friend: false }))}>
                      {fr ? "Retirer" : "Remove"}
                    </button>
                    <button
                      type="button"
                      className="rk-admin__btn !py-2"
                      onClick={() => {
                        const fx = friends.get().friends.find((x) => x.id === c.id);
                        if (fx && onChallenge) onChallenge(fx);
                      }}
                    >
                      ⚔ {fr ? "Défier" : "Challenge"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="rk-admin__btn col-span-2 !py-2"
                    onClick={() =>
                      void friends.add(c.nick).then(
                        (st) => setNote(st === "friends" ? (fr ? "Vous êtes amis ✓" : "You're friends ✓") : fr ? "Demande envoyée ✓" : "Request sent ✓"),
                        (e) => setNote(errText(e, fr)),
                      )
                    }
                  >
                    {fr ? "Ajouter en ami" : "Add friend"}
                  </button>
                )}
              </div>
            )}
            {note && <p className="mt-2 text-center text-[11px] text-white/60">{note}</p>}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Invite a friend: both get the house prize once they've played a little. */
function InviteCard({ fr }: { fr: boolean }) {
  const r = useReferral();
  const [note, setNote] = useState("");
  return (
    <div className="fr-invite">
      <div className="flex items-center gap-3">
        <span className="text-[26px]" aria-hidden="true">
          🤝
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[14px] font-bold text-[#f5d778]">{fr ? `Invite un ami · ◈ ${fmt(r.reward)} chacun` : `Invite a friend · ◈ ${fmt(r.reward)} each`}</p>
          <p className="text-[10.5px] leading-snug text-white/55">
            {fr ? `Dès qu'il se connecte et joue ${REF_ROUNDS} manches avec ton lien.` : `As soon as they sign in and play ${REF_ROUNDS} rounds from your link.`}
            {r.count > 0 && (fr ? ` · ${r.count} ami${r.count > 1 ? "s" : ""} parrainé${r.count > 1 ? "s" : ""}` : ` · ${r.count} friend${r.count > 1 ? "s" : ""} invited`)}
          </p>
        </div>
      </div>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          className="rk-admin__btn flex-1 !py-2"
          onClick={() =>
            void referral.share(fr).then((x) => setNote(x === "copied" ? (fr ? "Lien copié ✓" : "Link copied ✓") : x === "failed" ? referral.link() : ""))
          }
        >
          {fr ? "Partager mon lien" : "Share my link"}
        </button>
        {r.prize > 0 && (
          <button type="button" className="rk-admin__btn !py-2" onClick={() => void referral.claim()}>
            ◈ {fmt(r.prize)}
          </button>
        )}
      </div>
      {note && <p className="mt-1 break-all text-center text-[10.5px] text-white/55">{note}</p>}
    </div>
  );
}
