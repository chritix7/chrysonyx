"use client";

import { useEffect } from "react";
import { useFriends } from "../lib/friends";
import { useBoard } from "../lib/leaderboard";
import { nav, useNav, type NavView } from "../lib/nav";

const I = {
  lobby: (
    <path d="M3.5 10.5 12 4l8.5 6.5M6 9v10.5h4.5V14h3v5.5H18V9" />
  ),
  rank: (
    <>
      <path d="M8 4h8v4.5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H5.2c.2 2.6 1.4 3.9 3.2 4.3M16 6h2.8c-.2 2.6-1.4 3.9-3.2 4.3M12 12.5V16M8.5 20h7l-.8-4h-5.4l-.8 4Z" />
    </>
  ),
  friends: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5" />
      <circle cx="16.6" cy="9.4" r="2.6" />
      <path d="M15.6 14.6c2.6-.2 4.4 1.3 4.9 4" />
    </>
  ),
  shop: (
    <>
      <path d="M5 8h14l-1.2 11.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3L5 8z" />
      <path d="M9 10V6.5a3 3 0 0 1 6 0V10" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8.2" r="3.6" />
      <path d="M4.8 20c.8-3.8 3.6-5.8 7.2-5.8s6.4 2 7.2 5.8" />
    </>
  ),
} satisfies Record<NavView, React.ReactNode>;

const TABS: { id: NavView; en: string; fr: string }[] = [
  { id: "lobby", en: "Lobby", fr: "Lobby" },
  { id: "rank", en: "Ranking", fr: "Classement" },
  { id: "friends", en: "Friends", fr: "Amis" },
  { id: "shop", en: "Shop", fr: "Boutique" },
  { id: "profile", en: "Profile", fr: "Profil" },
];

/** Phones: the app's tab bar, on the lobby and the screens it opens. */
export default function AppTabBar({ fr }: { fr: boolean }) {
  const view = useNav();
  const f = useFriends();
  const me = useBoard().me;
  const badge: Partial<Record<NavView, number>> = {
    friends: f.incoming.length + (f.gifts.length ? 1 : 0) + f.duels.filter((d) => d.state === "open" && d.me === null).length + f.duels.filter((d) => d.prize > 0).length,
    rank: me?.prize ? 1 : 0,
  };
  // Sheets and pages leave room for the bar while it shows.
  useEffect(() => {
    document.documentElement.classList.add("has-tabbar");
    return () => document.documentElement.classList.remove("has-tabbar");
  }, []);
  return (
    <nav className="app-tabbar lg:hidden" aria-label={fr ? "Navigation" : "Navigation"}>
      {TABS.map((t) => {
        const on = view === t.id;
        const n = badge[t.id] ?? 0;
        return (
          <button key={t.id} type="button" onClick={() => nav.go(on && t.id !== "lobby" ? "lobby" : t.id)} className={`app-tab ${on ? "is-on" : ""}`} aria-current={on ? "page" : undefined} translate="no">
            <span className="app-tab__icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {I[t.id]}
              </svg>
              {n > 0 && <span className="app-tab__badge">{n > 9 ? "9+" : n}</span>}
            </span>
            <span className="app-tab__label">{fr ? t.fr : t.en}</span>
          </button>
        );
      })}
    </nav>
  );
}
