"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { album, CARDS, DOUBLE_PRICE, PAGES, useAlbum, type AlbumCard } from "../lib/album";
import { useLang } from "../lib/i18n";
import { useSwipeDown } from "../lib/swipe";

const fmt = (n: number) => n.toLocaleString("en-US");
const RAR: Record<AlbumCard["rarity"], [string, string]> = { common: ["Common", "Commune"], rare: ["Rare", "Rare"], epic: ["Epic", "Épique"], legendary: ["Legendary", "Légendaire"] };

/** One collectible card (face up when owned, a silhouette otherwise). */
export function AlbumCardFace({ k, n, fr, big = false }: { k: AlbumCard; n: number; fr: boolean; big?: boolean }) {
  return (
    <div className={`ab-card is-${k.rarity} ${n ? "" : "is-missing"} ${big ? "is-big" : ""}`}>
      <span className="ab-card__glyph" aria-hidden="true">
        {n ? k.glyph : "?"}
      </span>
      <span className="ab-card__name">{n ? (fr ? k.fr : k.en) : RAR[k.rarity][fr ? 1 : 0]}</span>
      {n > 1 && <span className="ab-card__n">×{n}</span>}
    </div>
  );
}

/** The card album: five pages, a free pack a day, prizes for full pages. */
export default function AlbumSheet({ onClose }: { onClose: () => void }) {
  const fr = useLang() === "fr";
  const st = useAlbum();
  const drag = useSwipeDown(onClose);
  const [page, setPage] = useState(1);
  const [pack, setPack] = useState<AlbumCard[] | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const owned = CARDS.filter((k) => (st.cards[k.id] ?? 0) > 0).length;
  const p = PAGES.find((x) => x.id === page)!;
  const cards = CARDS.filter((k) => k.page === page);
  const pageOwned = cards.filter((k) => (st.cards[k.id] ?? 0) > 0).length;
  const pageDone = pageOwned === cards.length;
  const pageClaimed = st.claimed.includes(`page-${page}`);
  const doubles = album.doubles();
  const packReady = album.packReady();
  const allDone = owned === CARDS.length;
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="app-sheet safe-y fixed inset-0 z-[155] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" translate="no">
      <button type="button" aria-label="Close" onClick={onClose} className="backdrop-in absolute inset-0 cursor-default bg-black/75" />
      <div className="lb-detail relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden">
        <div className="sheet-handle sm:hidden" {...drag} aria-hidden="true">
          <span />
        </div>
        <div className="flex items-start justify-between px-5 pt-4 max-sm:pt-1" {...drag}>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#d7b45b]/80">{fr ? `${owned} / ${CARDS.length} cartes` : `${owned} / ${CARDS.length} cards`}</p>
            <h2 className="font-display gold-text mt-0.5 text-2xl font-bold tracking-[0.08em]">{fr ? "ALBUM" : "ALBUM"}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rl-icon-key">
            ✕
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          <div className="ab-actions">
            <button type="button" className="pr-btn" disabled={!packReady} onClick={() => setPack(album.openPack())}>
              {packReady ? (fr ? "🎁 Ouvrir le paquet du jour" : "🎁 Open today's pack") : fr ? "Paquet ouvert · reviens demain" : "Pack opened · back tomorrow"}
            </button>
            <button
              type="button"
              className="pr-btn is-ghost"
              disabled={!doubles}
              onClick={() => {
                const c = album.sellDoubles();
                if (c) setMsg(fr ? `Doublons vendus : ◈ ${fmt(c)}` : `Doubles sold: ◈ ${fmt(c)}`);
              }}
            >
              {fr ? `Vendre les doublons · ◈ ${fmt(doubles)}` : `Sell doubles · ◈ ${fmt(doubles)}`}
            </button>
          </div>
          {msg && <p className="mt-1.5 text-center text-[11px] text-[#f5d778]">{msg}</p>}
          <div className="ab-tabs" role="tablist">
            {PAGES.map((x) => {
              const n = CARDS.filter((k) => k.page === x.id && (st.cards[k.id] ?? 0) > 0).length;
              return (
                <button key={x.id} type="button" role="tab" aria-selected={page === x.id} onClick={() => setPage(x.id)} className={`ab-tab ${page === x.id ? "is-on" : ""} ${n === 9 ? "is-full" : ""}`}>
                  <span>{fr ? x.fr : x.en}</span>
                  <small>{n}/9</small>
                </button>
              );
            })}
          </div>
          <div className="ab-grid">
            {cards.map((k) => (
              <AlbumCardFace key={k.id} k={k} n={st.cards[k.id] ?? 0} fr={fr} />
            ))}
          </div>
          <div className="ab-prize">
            <span>{fr ? `Page complète : ◈ ${fmt(p.prize)}` : `Full page: ◈ ${fmt(p.prize)}`}</span>
            {pageClaimed ? (
              <span className="lux-tag is-equipped">✓ {fr ? "Récupéré" : "Claimed"}</span>
            ) : (
              <button type="button" className="pr-btn is-sm" disabled={!pageDone} onClick={() => album.claimPage(page)}>
                {pageDone ? (fr ? "Récupérer" : "Claim") : `${pageOwned}/9`}
              </button>
            )}
          </div>
          <div className="ab-prize is-album">
            <span>{fr ? "Album complet : avatar « Collector » + titre « Grand Collector »" : "Full album: “Collector” avatar + “Grand Collector” title"}</span>
            {st.claimed.includes("album") ? (
              <span className="lux-tag is-equipped">✓</span>
            ) : (
              <button type="button" className="pr-btn is-sm" disabled={!allDone} onClick={() => album.claimAlbum()}>
                {allDone ? (fr ? "Récupérer" : "Claim") : `${owned}/${CARDS.length}`}
              </button>
            )}
          </div>
          <p className="mt-3 text-center text-[10.5px] leading-snug text-white/40">
            {fr
              ? `Une carte peut tomber à chaque manche jouée (5 %), plus un paquet de 3 offert chaque jour. Doublons : ◈ ${fmt(DOUBLE_PRICE.common)} à ◈ ${fmt(DOUBLE_PRICE.legendary)} selon la rareté.`
              : `A card can drop on any round played (5%), plus a free pack of 3 every day. Doubles: ◈ ${fmt(DOUBLE_PRICE.common)} to ◈ ${fmt(DOUBLE_PRICE.legendary)} by rarity.`}
          </p>
        </div>
        {pack && (
          <div className="ab-pack" role="dialog" aria-label="Pack">
            <p className="ab-pack__t">{fr ? "TON PAQUET DU JOUR" : "TODAY'S PACK"}</p>
            <div className="ab-pack__row">
              {pack.map((k, i) => (
                <div key={i} className="ab-pack__card" style={{ animationDelay: `${i * 0.18}s` }}>
                  <AlbumCardFace k={k} n={1} fr={fr} big />
                </div>
              ))}
            </div>
            <button type="button" className="pr-btn mt-4 w-full max-w-xs" onClick={() => setPack(null)}>
              {fr ? "Super !" : "Great!"}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
