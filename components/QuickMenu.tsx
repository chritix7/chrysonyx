"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { album } from "../lib/album";
import { useFriends } from "../lib/friends";
import { useLang } from "../lib/i18n";
import { useBoard } from "../lib/leaderboard";
import { nav } from "../lib/nav";
import { useSwipeDown } from "../lib/swipe";
import { TOTAL, useTrophies } from "../lib/trophies";
import { AvatarBadge } from "./Avatar";
import { IconGift, usePending } from "./CollectAll";

type Item = { id: string; icon: React.ReactNode; en: string; fr: string; sub?: string; badge?: number; dot?: boolean; go: () => void };

const P = (d: React.ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);
const ICON = {
  profile: P(
    <>
      <circle cx="12" cy="8.2" r="3.6" />
      <path d="M4.8 20c.8-3.8 3.6-5.8 7.2-5.8s6.4 2 7.2 5.8" />
    </>,
  ),
  friends: P(
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5" />
      <circle cx="16.6" cy="9.4" r="2.6" />
      <path d="M15.6 14.6c2.6-.2 4.4 1.3 4.9 4" />
    </>,
  ),
  rank: P(
    <>
      <path d="M8 4h8v4.5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H5.2c.2 2.6 1.4 3.9 3.2 4.3M16 6h2.8c-.2 2.6-1.4 3.9-3.2 4.3M12 12.5V16M8.5 20h7l-.8-4h-5.4l-.8 4Z" />
    </>,
  ),
  album: P(
    <>
      <rect x="4" y="5" width="9" height="13" rx="1.8" transform="rotate(-8 8.5 11.5)" />
      <rect x="11" y="5" width="9" height="13" rx="1.8" transform="rotate(8 15.5 11.5)" />
    </>,
  ),
  trophies: P(
    <>
      <circle cx="12" cy="14.5" r="5" />
      <path d="M9 3.5 10.8 9.6M15 3.5l-1.8 6.1M12 12.3l.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2Z" />
    </>,
  ),
  season: P(<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />),
  challenges: P(
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="12" cy="12" r="0.8" />
    </>,
  ),
  rewards: P(
    <>
      <rect x="4" y="9" width="16" height="11" rx="1.5" />
      <path d="M3 9h18M12 9v11M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9Zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9Z" />
    </>,
  ),
  shop: P(
    <>
      <path d="M5 8h14l-1.2 11.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3L5 8z" />
      <path d="M9 10V6.5a3 3 0 0 1 6 0V10" />
    </>,
  ),
  settings: P(
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8" />
    </>,
  ),
};

const ev = (name: string, detail?: unknown) => window.dispatchEvent(new CustomEvent(name, { detail }));

/**
 * "My space": one button in the header, on every screen (lobby and games,
 * phone and computer), opening a small menu to everything about the player —
 * profile, friends, ranking, album, achievements, season, challenges, rewards.
 */
export default function QuickMenu() {
  const fr = useLang() === "fr";
  const [open, setOpen] = useState(false);
  const f = useFriends();
  const me = useBoard().me;
  const tro = useTrophies();
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useSwipeDown(() => setOpen(false));
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (!phone && wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open, phone]);

  const social = f.incoming.length + (f.gifts.length ? 1 : 0) + f.duels.filter((d) => d.state === "open" && d.me === null).length + f.duels.filter((d) => d.prize > 0).length;
  const pack = typeof window !== "undefined" && album.packReady();
  const go = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const items: Item[] = [
    { id: "profile", icon: ICON.profile, en: "Profile", fr: "Profil", go: go(() => nav.go("profile")) },
    { id: "friends", icon: ICON.friends, en: "Friends & duels", fr: "Amis et duels", badge: social, go: go(() => nav.go("friends")) },
    { id: "rank", icon: ICON.rank, en: "Ranking", fr: "Classement", dot: !!me?.prize, go: go(() => nav.go("rank")) },
    { id: "album", icon: ICON.album, en: "Card album", fr: "Album", sub: pack ? (fr ? "paquet prêt" : "pack ready") : undefined, dot: pack, go: go(() => ev("royal-ace:album-open")) },
    { id: "trophies", icon: ICON.trophies, en: "Achievements", fr: "Succès", sub: `${Object.keys(tro.unlocked).length}/${TOTAL}`, go: go(() => ev("royal-ace:trophies-open")) },
    { id: "season", icon: ICON.season, en: "Season pass", fr: "Pass de saison", go: go(() => ev("royal-ace:season-open")) },
    { id: "challenges", icon: ICON.challenges, en: "Challenges", fr: "Défis", go: go(() => ev("royal-ace:open-challenges")) },
    { id: "rewards", icon: ICON.rewards, en: "Rewards", fr: "Récompenses", go: go(() => ev("royal-ace:open-rewards")) },
    { id: "shop", icon: ICON.shop, en: "Shop", fr: "Boutique", go: go(() => ev("royal-ace:settings", { tab: "shop" })) },
    { id: "settings", icon: ICON.settings, en: "Settings", fr: "Réglages", go: go(() => ev("royal-ace:settings", { tab: "settings" })) },
  ];
  const pending = usePending().filter((p) => !p.play);
  const pendingChips = pending.reduce((a, p) => a + p.chips, 0);
  const alert = pending.length > 0 || social > 0 || !!me?.prize || pack;

  const grid = (
    <>
    {pending.length > 0 && (
      <button type="button" className="qm-collect" onClick={go(() => ev("royal-ace:collect-open"))}>
        <span className="qm-collect__i">{IconGift}</span>
        <span className="min-w-0 flex-1 text-left">
          <span className="qm-collect__t">{fr ? "Tout récupérer" : "Collect all"}</span>
          <span className="qm-collect__s">{fr ? `${pending.length} en attente` : `${pending.length} waiting`}</span>
        </span>
        {pendingChips > 0 && <span className="qm-collect__v">+{pendingChips.toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")}</span>}
      </button>
    )}
    <div className="qm-grid" role="menu">
      {items.map((it) => (
        <button key={it.id} type="button" role="menuitem" onClick={it.go} className={`qm-item ${it.id === "shop" || it.id === "settings" ? "is-minor" : ""}`}>
          <span className="qm-item__i">
            {it.icon}
            {it.badge ? <span className="qm-badge">{it.badge > 9 ? "9+" : it.badge}</span> : it.dot ? <span className="qm-dot" /> : null}
          </span>
          <span className="min-w-0">
            <span className="qm-item__t">{fr ? it.fr : it.en}</span>
            {it.sub && <span className="qm-item__s">{it.sub}</span>}
          </span>
        </button>
      ))}
    </div>
    {!phone && (
      <button type="button" className="qm-search" onClick={go(() => ev("royal-ace:search-open"))}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <span className="flex-1 text-left">{fr ? "Rechercher…" : "Search…"}</span>
        <kbd>Ctrl F</kbd>
      </button>
    )}
    </>
  );

  return (
    <div ref={wrap} className="relative" translate="no">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu" aria-label={fr ? "Mon espace" : "My space"} className={`ui-pill qm-btn ${open ? "is-on" : ""}`}>
        <span className="qm-btn__av">
          <AvatarBadge size="sm" />
          {alert && <span className="qm-dot is-btn" />}
        </span>
        <span className="hidden lg:inline">{fr ? "Mon espace" : "My space"}</span>
        <span className="hidden text-[9px] opacity-70 lg:inline" aria-hidden="true">
          ▾
        </span>
      </button>
      {open && !phone && <div className="qm-pop">{grid}</div>}
      {open &&
        phone &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="app-sheet safe-y fixed inset-0 z-[158] flex items-end justify-center" role="dialog" aria-modal="true" translate="no">
            <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="backdrop-in absolute inset-0 cursor-default bg-black/70" />
            <div className="lb-detail relative w-full max-w-md overflow-hidden">
              <div className="sheet-handle" {...drag} aria-hidden="true">
                <span />
              </div>
              <div className="px-4 pb-4" {...drag}>
                <p className="mb-2 text-center text-[10px] font-black uppercase tracking-[0.3em] text-[#d7b45b]/80">{fr ? "Mon espace" : "My space"}</p>
                {grid}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
