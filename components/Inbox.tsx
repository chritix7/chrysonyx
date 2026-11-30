"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useCloud } from "../lib/cloud";
import { useLang } from "../lib/i18n";
import { inbox, useInbox, type InboxItem } from "../lib/inbox";
import { nav } from "../lib/nav";
import { push, usePush } from "../lib/push";
import { useSwipeDown } from "../lib/swipe";

const ICON: Record<string, string> = { request: "👋", friend: "🤝", gift: "🎁", duel: "⚔️", "duel-done": "🏁", trophy: "🏆", referral: "🎉", bonus: "💰", advent: "🎄", prize: "🏆" };

function line(kind: string, text: string, fr: boolean): string {
  const L: Record<string, [string, string]> = {
    request: [`${text} wants to be your friend`, `${text} veut devenir ton ami`],
    friend: [`${text} is now your friend`, `${text} est maintenant ton ami`],
    gift: [`${text} sent you a gift`, `${text} t'a envoyé un cadeau`],
    duel: [`${text} challenges you to a duel`, `${text} te défie en duel`],
    "duel-done": [`Your duel with ${text} is over: see who won`, `Ton duel contre ${text} est fini : regarde qui a gagné`],
    referral: [`${text} joined with your link: ◈ 50,000 for you`, `${text} a rejoint avec ton lien : ◈ 50 000 pour toi`],
    trophy: [`Top ${text} last week: a new trophy is yours`, `Top ${text} la semaine dernière : un nouveau trophée est à toi`],
    bonus: ["Your daily bonus is ready", "Ton bonus du jour est prêt"],
    advent: [`${text} advent door${text === "1" ? "" : "s"} to open`, `${text} porte${text === "1" ? "" : "s"} de l'Avent à ouvrir`],
    prize: ["Your podium prize is waiting", "Ta prime du podium t'attend"],
  };
  const t = L[kind] ?? [text, text];
  return fr ? t[1] : t[0];
}

function ago(at: number, fr: boolean) {
  const m = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (m < 1) return fr ? "à l'instant" : "just now";
  if (m < 60) return fr ? `il y a ${m} min` : `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return fr ? `il y a ${h} h` : `${h} h ago`;
  const d = Math.round(h / 24);
  return fr ? `il y a ${d} j` : `${d} d ago`;
}

function act(kind: string, close: () => void) {
  close();
  if (kind === "bonus") {
    nav.go("lobby");
    window.setTimeout(() => window.dispatchEvent(new CustomEvent("royal-ace:claim-bonus")), 250);
  } else if (kind === "advent") {
    nav.go("lobby");
    window.setTimeout(() => window.dispatchEvent(new CustomEvent("royal-ace:advent")), 250);
  } else if (kind === "prize" || kind === "trophy") nav.go("rank");
  else nav.go("friends");
}

/** The bell in the top bar, with its unread count. */
export function InboxBell() {
  const { unread } = useInbox();
  const [open, setOpen] = useState(false);
  const fr = useLang() === "fr";
  useEffect(() => inbox.start(), []);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={fr ? "Notifications" : "Notifications"} title="Notifications" className="ui-pill relative">
        <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2H4.5l1.5-2Z" />
          <path d="M10 20.5a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && <span className="app-tab__badge !right-[-4px] !top-[-4px]">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && <InboxSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function InboxSheet({ onClose }: { onClose: () => void }) {
  const fr = useLang() === "fr";
  const { list, local } = useInbox();
  const linked = useCloud().linked;
  const p = usePush();
  const drag = useSwipeDown(onClose);
  const [readAt] = useState(inbox.readAt());
  useEffect(() => {
    void inbox.refresh();
    inbox.markRead();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  const row = (it: InboxItem | { kind: string; text: string; at?: number }, i: number, fresh: boolean) => (
    <li key={`${it.kind}-${it.at ?? "l"}-${i}`}>
      <button type="button" onClick={() => act(it.kind, onClose)} className={`nt-row ${fresh ? "is-new" : ""}`}>
        <span className="nt-row__icon" aria-hidden="true">
          {ICON[it.kind] ?? "✦"}
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="nt-row__t">{line(it.kind, it.text, fr)}</span>
          {it.at ? <span className="nt-row__s">{ago(it.at, fr)}</span> : <span className="nt-row__s">{fr ? "À faire" : "To do"}</span>}
        </span>
        <span className="text-[#d7b45b]/60" aria-hidden="true">
          ›
        </span>
      </button>
    </li>
  );
  return createPortal(
    <div className="app-sheet safe-y fixed inset-0 z-[150] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Notifications" translate="no">
      <button type="button" aria-label="Close" onClick={onClose} className="backdrop-in absolute inset-0 cursor-default bg-black/70" />
      <div className="lb-detail relative flex max-h-[min(88dvh,40rem)] w-full max-w-md flex-col overflow-hidden">
        <div className="sheet-handle sm:hidden" {...drag} aria-hidden="true">
          <span />
        </div>
        <div className="flex items-center justify-between px-5 pb-1 pt-4 max-sm:pt-1" {...drag}>
          <h2 className="font-display gold-text text-xl font-bold tracking-[0.1em]">{fr ? "NOTIFICATIONS" : "NOTIFICATIONS"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rl-icon-key">
            ✕
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-2">
          {p.supported && p.state !== "on" && linked && (
            <div className="rk-prize !mb-3">
              <span className="text-2xl" aria-hidden="true">
                🔔
              </span>
              <div className="min-w-0 flex-1">
                <p className="rk-prize__t !text-[13px]">{fr ? "Reste au courant" : "Stay in the loop"}</p>
                <p className="rk-prize__s">
                  {p.state === "denied"
                    ? fr
                      ? "Les notifications sont bloquées dans les réglages de ton appareil."
                      : "Notifications are blocked in your device settings."
                    : fr
                      ? "Cadeaux, duels et bonus, même appli fermée."
                      : "Gifts, duels and bonuses, even with the app closed."}
                </p>
              </div>
              {p.state !== "denied" && (
                <button type="button" className="rk-admin__btn !px-3" onClick={() => void push.enable()}>
                  {fr ? "Activer" : "Turn on"}
                </button>
              )}
            </div>
          )}
          {p.needsInstall && (
            <p className="mb-3 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-[11px] leading-snug text-white/55">
              {fr
                ? "Sur iPhone, ajoute d'abord Chrysonyx à l'écran d'accueil (Partager → Sur l'écran d'accueil) pour recevoir les notifications."
                : "On iPhone, first add Chrysonyx to your home screen (Share → Add to Home Screen) to get notifications."}
            </p>
          )}
          <ul className="space-y-1.5">
            {local.map((x, i) => row(x, i, true))}
            {list.map((x, i) => row(x, i, x.at > readAt))}
          </ul>
          {!local.length && !list.length && (
            <p className="py-10 text-center text-[12px] text-white/45">{linked ? (fr ? "Rien de neuf pour l'instant." : "Nothing new for now.") : fr ? "Connecte-toi pour recevoir les nouvelles de tes amis." : "Sign in to get news from your friends."}</p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
