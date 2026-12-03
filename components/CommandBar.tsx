"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../lib/i18n";
import { nav, type NavView } from "../lib/nav";
import { useOpenSkins } from "../lib/skins";
import { useLocked } from "../lib/wallet";

type Kind = "game" | "machine" | "screen" | "action";
type Entry = { id: string; kind: Kind; en: string; fr: string; keys: string; run: () => void; game?: boolean };

const ev = (name: string, detail?: unknown) => window.dispatchEvent(new CustomEvent(name, { detail }));
const openGame = (id: string) => ev("royal-ace:open-game", id);
const openMachine = (id: string) => {
  try {
    localStorage.setItem("royalace:skin", id);
  } catch {}
  ev("royal-ace:slots-machine", id);
  openGame("slots");
};
const openQuick = (id: string) => {
  try {
    localStorage.setItem("royalace:quick-game", id);
  } catch {}
  ev("royal-ace:quick-game", id);
  openGame("quick");
};
const view = (v: NavView) => () => nav.go(v);

const MACHINES: { id: string; name: string; fr: string; keys: string }[] = [
  { id: "classic", name: "Royal Bells", fr: "Royal Bells", keys: "cloches bells classic classique" },
  { id: "miami", name: "Miami Kingpin", fr: "Miami Kingpin", keys: "miami" },
  { id: "gold", name: "Chrysonyx Gold", fr: "Chrysonyx Gold", keys: "or gold chrysonyx" },
  { id: "pharaoh", name: "Pharaoh's Vault", fr: "Trésor du Pharaon", keys: "pharaon pharaoh vault tresor" },
  { id: "dragon", name: "Jade Dragon", fr: "Dragon de jade", keys: "dragon jade chine" },
  { id: "viking", name: "Viking Treasure", fr: "Trésor viking", keys: "viking tresor nord" },
  { id: "egypt", name: "Golden Egypt", fr: "Égypte dorée", keys: "egypte egypt doree livre book" },
  { id: "samurai", name: "Samurai", fr: "Samouraï", keys: "samourai samurai japon" },
  { id: "winter", name: "Winter Royale", fr: "Winter Royale", keys: "hiver winter noel neige" },
];

/** Lowercase, no accents: "Égypte" → "egypte". */
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ");

/** How well an entry fits what was typed (0: not at all). */
function score(e: Entry, q: string, fr: boolean): number {
  const label = norm(fr ? e.fr : e.en);
  const other = norm(fr ? e.en : e.fr);
  const keys = norm(e.keys);
  if (label.startsWith(q)) return 100 - label.length / 10;
  if (label.split(" ").some((w) => w.startsWith(q))) return 80;
  if ((other + " " + keys).split(" ").some((w) => w && w.startsWith(q))) return 60;
  if (label.includes(q)) return 45;
  if ((other + " " + keys).includes(q)) return 35;
  // Letters in order ("rlt" → roulette).
  let i = 0;
  for (const c of label) if (c === q[i]) i++;
  return i === q.length && q.length >= 2 ? 15 : 0;
}

/** The typed part, in gold, inside the label. */
function Mark({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const n = norm(text);
  const at = n.indexOf(q);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="cb-mark">{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  );
}

const RECENT = "chrysonyx:cmd-recent";

/**
 * Search bar (computers): Ctrl+F / Cmd+F (or Ctrl+K) opens it anywhere;
 * suggestions come from the first letters typed — games, slot machines,
 * every screen — and Enter opens the one picked. Also opened from
 * "My space" (royal-ace:search-open).
 */
export default function CommandBar() {
  const fr = useLang() === "fr";
  const skins = useOpenSkins();
  const locked = useLocked();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const entries = useMemo<Entry[]>(
    () => [
      { id: "g:blackjack", kind: "game", en: "Blackjack", fr: "Blackjack", keys: "21 cartes cards bj", run: () => openGame("blackjack"), game: true },
      { id: "g:slots", kind: "game", en: "Slot machine", fr: "Machine à sous", keys: "slots machines sous spin rouleaux", run: () => openGame("slots"), game: true },
      { id: "g:roulette", kind: "game", en: "Roulette", fr: "Roulette", keys: "roue wheel", run: () => openGame("roulette"), game: true },
      { id: "g:poker", kind: "game", en: "Hold'em poker", fr: "Poker Hold'em", keys: "poker holdem texas", run: () => openGame("poker"), game: true },
      { id: "g:craps", kind: "game", en: "Craps", fr: "Craps", keys: "des dice", run: () => openGame("craps"), game: true },
      { id: "g:penalty", kind: "game", en: "Penalty shoot-out", fr: "Tirs au but", keys: "penalty foot football tir", run: () => openGame("penalty"), game: true },
      { id: "g:sports", kind: "game", en: "Sportsbook", fr: "Paris sportifs", keys: "sport paris bets match", run: () => openGame("sports"), game: true },
      { id: "g:quick", kind: "game", en: "Quick games", fr: "Jeux rapides", keys: "rapide quick", run: () => openGame("quick"), game: true },
      { id: "q:baccarat", kind: "game", en: "Baccarat", fr: "Baccara", keys: "baccarat punto banco", run: () => openQuick("baccarat"), game: true },
      { id: "q:videopoker", kind: "game", en: "Video poker", fr: "Vidéo poker", keys: "jacks better video", run: () => openQuick("videopoker"), game: true },
      { id: "q:hilo", kind: "game", en: "Hi-Lo", fr: "Hi-Lo", keys: "plus moins higher lower", run: () => openQuick("hilo"), game: true },
      { id: "q:scratch", kind: "game", en: "Scratch ticket", fr: "Ticket à gratter", keys: "grattage gratter scratch", run: () => openQuick("scratch"), game: true },
      ...MACHINES.filter((m) => skins.includes(m.id as never)).map<Entry>((m) => ({ id: `m:${m.id}`, kind: "machine", en: m.name, fr: m.fr, keys: m.keys + " slot machine sous", run: () => openMachine(m.id), game: true })),
      { id: "s:lobby", kind: "screen", en: "Lobby", fr: "Lobby", keys: "accueil home menu", run: () => nav.go("lobby") },
      { id: "s:profile", kind: "screen", en: "Profile", fr: "Profil", keys: "avatar pseudo compte account moi", run: view("profile") },
      { id: "s:friends", kind: "screen", en: "Friends & duels", fr: "Amis et duels", keys: "amis friends duel cadeaux gifts", run: view("friends") },
      { id: "s:rank", kind: "screen", en: "Ranking", fr: "Classement", keys: "leaderboard top podium rang", run: view("rank") },
      { id: "s:album", kind: "screen", en: "Card album", fr: "Album", keys: "cartes collection paquet pack", run: () => ev("royal-ace:album-open") },
      { id: "s:trophies", kind: "screen", en: "Achievements", fr: "Succès", keys: "trophees trophies badges", run: () => ev("royal-ace:trophies-open") },
      { id: "s:season", kind: "screen", en: "Season pass", fr: "Pass de saison", keys: "saison season paliers", run: () => ev("royal-ace:season-open") },
      { id: "s:challenges", kind: "screen", en: "Challenges", fr: "Défis", keys: "missions quetes daily carriere", run: () => ev("royal-ace:open-challenges") },
      { id: "s:rewards", kind: "screen", en: "Rewards", fr: "Récompenses", keys: "bonus niveau level vip coffre", run: () => ev("royal-ace:open-rewards") },
      { id: "s:royal", kind: "screen", en: "Royal Jackpot", fr: "Royal Jackpot", keys: "jackpot cagnotte pot", run: () => ev("royal-ace:royal-open") },
      { id: "s:shop", kind: "screen", en: "Shop", fr: "Boutique", keys: "acheter buy store avatars cadres themes boosts", run: () => ev("royal-ace:settings", { tab: "shop" }) },
      { id: "s:settings", kind: "screen", en: "Settings", fr: "Réglages", keys: "parametres options son sound langue language musique", run: () => ev("royal-ace:settings", { tab: "settings" }) },
      { id: "a:collect", kind: "action", en: "Collect all", fr: "Tout récupérer", keys: "recuperer encaisser collect claim bonus", run: () => ev("royal-ace:collect-open") },
      { id: "a:keys", kind: "action", en: "Keyboard shortcuts", fr: "Raccourcis clavier", keys: "touches hotkeys clavier aide help", run: () => ev("royal-ace:hotkeys") },
    ],
    [skins],
  );

  const qn = norm(q).trim();
  const results = useMemo(() => {
    if (!qn) {
      const rec = recent.map((id) => entries.find((e) => e.id === id)).filter((e): e is Entry => !!e);
      const pop = ["g:slots", "g:blackjack", "g:roulette", "s:shop", "s:profile", "a:collect"].map((id) => entries.find((e) => e.id === id)!).filter((e) => !rec.includes(e));
      return [...rec, ...pop].slice(0, 7);
    }
    const all = entries.map((e) => ({ e, s: score(e, qn, fr) })).filter((x) => x.s > 0);
    // Strong matches found: the loose ones (letters in order) are left out.
    const strong = all.filter((x) => x.s >= 60).length >= 2;
    return all
      .filter((x) => !strong || x.s >= 35)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8)
      .map((x) => x.e);
  }, [qn, entries, recent, fr]);

  // Ctrl+F / Cmd+F / Ctrl+K anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (k === "f" || k === "k")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen((v) => !v);
      }
    };
    const onOpen = () => setOpen(true);
    // Capture: before the games' own keys (F is "focus mode" there).
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("royal-ace:search-open", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("royal-ace:search-open", onOpen);
    };
  }, []);
  useEffect(() => {
    // Cleared on closing, so the next opening starts empty.
    if (!open) {
      setQ("");
      setSel(0);
      return;
    }
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT) ?? "[]").slice(0, 4));
    } catch {}
    const t = window.setTimeout(() => input.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, [open]);
  useEffect(() => setSel(0), [qn]);
  // Keys typed in the bar stay in the bar (Space would spin, H would hit…).
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => onKeyDown(e);
  useEffect(() => {
    const el = input.current;
    if (!open || !el) return;
    const k = (e: KeyboardEvent) => {
      e.stopPropagation();
      keyRef.current(e);
    };
    el.addEventListener("keydown", k);
    return () => el.removeEventListener("keydown", k);
  }, [open]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(".cb-item.is-sel")?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const pick = (e: Entry | undefined) => {
    if (!e || (e.game && locked)) return;
    setOpen(false);
    try {
      const r = [e.id, ...recent.filter((x) => x !== e.id)].slice(0, 4);
      localStorage.setItem(RECENT, JSON.stringify(r));
    } catch {}
    window.setTimeout(e.run, 30);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => (results.length ? (s + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => (results.length ? (s - 1 + results.length) % results.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(results[sel]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab" && results[sel] && q) {
      // Tab completes the word.
      e.preventDefault();
      setQ(fr ? results[sel].fr : results[sel].en);
    }
  };

  if (!open || typeof document === "undefined") return null;
  const KIND: Record<Kind, [string, string]> = { game: ["Game", "Jeu"], machine: ["Machine", "Machine"], screen: ["Screen", "Écran"], action: ["Action", "Action"] };
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  return createPortal(
    <div className="cb-wrap app-sheet safe-y fixed inset-0 z-[190] flex items-start justify-center px-4" role="dialog" aria-modal="true" aria-label={fr ? "Rechercher" : "Search"} translate="no">
      <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="backdrop-in absolute inset-0 cursor-default bg-black/65" />
      <div className="cb">
        <div className="cb-field">
          <svg viewBox="0 0 24 24" className="cb-field__i" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.5 4.5" />
          </svg>
          <input
            ref={input}
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={fr ? "Rechercher un jeu, une machine, un écran…" : "Search a game, a machine, a screen…"}
            className="cb-input"
            spellCheck={false}
            autoComplete="off"
            aria-autocomplete="list"
            aria-controls="cb-list"
            aria-activedescendant={results[sel] ? `cb-${results[sel].id}` : undefined}
          />
          <kbd className="cb-kbd">Esc</kbd>
        </div>
        <p className="cb-sec">{qn ? (fr ? "Suggestions" : "Suggestions") : recent.length ? (fr ? "Récents et populaires" : "Recent and popular") : fr ? "Populaires" : "Popular"}</p>
        <ul ref={listRef} id="cb-list" className="cb-list" role="listbox">
          {results.map((e, i) => {
            const off = e.game && locked;
            return (
              <li key={e.id} id={`cb-${e.id}`} role="option" aria-selected={i === sel}>
                <button type="button" className={`cb-item ${i === sel ? "is-sel" : ""} ${off ? "is-off" : ""}`} onMouseMove={() => setSel(i)} onClick={() => pick(e)}>
                  <span className={`cb-item__k is-${e.kind}`}>{fr ? KIND[e.kind][1] : KIND[e.kind][0]}</span>
                  <span className="min-w-0 flex-1 truncate">
                    <Mark text={fr ? e.fr : e.en} q={qn} />
                  </span>
                  {off ? <span className="cb-item__note">{fr ? "manche en cours" : "round in progress"}</span> : i === sel && <span className="cb-item__go">↵</span>}
                </button>
              </li>
            );
          })}
          {!results.length && <li className="cb-none">{fr ? `Rien pour « ${q} »` : `Nothing for “${q}”`}</li>}
        </ul>
        <div className="cb-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> {fr ? "choisir" : "move"}
          </span>
          <span>
            <kbd>↵</kbd> {fr ? "ouvrir" : "open"}
          </span>
          <span>
            <kbd>Tab</kbd> {fr ? "compléter" : "complete"}
          </span>
          <span className="ml-auto">
            <kbd>{mac ? "⌘" : "Ctrl"}</kbd>
            <kbd>F</kbd>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
