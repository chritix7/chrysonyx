"use client";

import { useEffect, useState } from "react";
import { useCloud } from "../lib/cloud";
import { useLang } from "../lib/i18n";
import { LIMITED_CAP, LIMITED_IDS } from "../lib/limited";
import { itemOf, priceLabel, shop, useShop } from "../lib/shop";
import { useBalance, useLocked } from "../lib/wallet";
import { ItemPreview } from "./ShopView";

const NAMES: Record<string, [string, string]> = {
  "av:onyxcrown": ["Onyx Crown", "Couronne d'Onyx"],
  "frame:sun": ["Solar crown", "Couronne solaire"],
  "title:immortal": ["Onyx Immortal", "Immortel d'Onyx"],
  "card:imperial": ["Imperial onyx", "Onyx impérial"],
};
const KIND: Record<string, [string, string]> = {
  "av:onyxcrown": ["Avatar", "Avatar"],
  "frame:sun": ["Animated frame", "Cadre animé"],
  "title:immortal": ["Title", "Titre"],
  "card:imperial": ["VIP card", "Carte VIP"],
};
export const limitedName = (id: string, fr: boolean) => NAMES[id]?.[fr ? 1 : 0] ?? id;

type Info = { sold: Record<string, number>; mine: Record<string, number>; signedIn: boolean };

/** The numbered series: 100 copies of each, the server hands out the numbers. */
export default function LimitedShop() {
  const fr = useLang() === "fr";
  const st = useShop();
  const balance = useBalance();
  const locked = useLocked();
  const linked = useCloud().linked;
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<Record<string, string>>({});

  const refresh = () =>
    fetch("/api/limited", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json())
      .then((j: Info) => {
        setInfo(j);
        // Bought on another device: the number follows the account.
        Object.entries(j.mine ?? {}).forEach(([id, n]) => {
          if (!shop.get().serials[id]) shop.ownLimited(id, n, false);
        });
      })
      .catch(() => setInfo({ sold: {}, mine: {}, signedIn: false }));
  useEffect(() => {
    void refresh();
  }, [linked]);

  async function buy(id: string) {
    const it = itemOf(id);
    if (!it || busy) return;
    if (locked) return setMsg((m) => ({ ...m, [id]: fr ? "Termine la manche en cours" : "Finish the round first" }));
    if (balance < it.price) return setMsg((m) => ({ ...m, [id]: fr ? "Pas assez de jetons" : "Not enough chips" }));
    setBusy(id);
    try {
      const r = await fetch("/api/limited", { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ id }) });
      const j = (await r.json().catch(() => ({}))) as { serial?: number; again?: boolean; error?: string };
      if (j.serial) {
        const ok = shop.ownLimited(id, j.serial, !j.again);
        setMsg((m) => ({ ...m, [id]: ok ? (fr ? `C'est à toi · n° ${j.serial}` : `It's yours · No. ${j.serial}`) : fr ? "Pas assez de jetons" : "Not enough chips" }));
      } else
        setMsg((m) => ({
          ...m,
          [id]: j.error === "sold-out" ? (fr ? "Épuisé, dommage !" : "Sold out, sorry!") : j.error === "signed-out" ? (fr ? "Connecte-toi d'abord" : "Sign in first") : fr ? "Réessaie dans un instant" : "Try again in a moment",
        }));
      void refresh();
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="lim">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="st-head !mb-0">✦ {fr ? "Séries limitées" : "Limited series"}</p>
        <p className="st-sub">{fr ? `${LIMITED_CAP} exemplaires numérotés de chaque, pour toujours.` : `${LIMITED_CAP} numbered copies of each, ever.`}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {LIMITED_IDS.map((id) => {
          const it = itemOf(id)!;
          const sold = info?.sold[id] ?? 0;
          const mine = st.serials[id];
          const out = sold >= LIMITED_CAP && !mine;
          return (
            <div key={id} id={`shop-${id}`} className={`lim-card ${mine ? "is-mine" : ""} ${out ? "is-out" : ""}`}>
              <div className="relative">
                <ItemPreview it={it} />
                <span className="lim-card__tag">{mine ? `${fr ? "n°" : "No."} ${mine}` : fr ? "Série limitée" : "Limited"}</span>
              </div>
              <p className="lim-card__kind">{KIND[id][fr ? 1 : 0]}</p>
              <p className="shop-item__name">{limitedName(id, fr)}</p>
              <div className="lim-meter" aria-label={`${sold} / ${LIMITED_CAP}`}>
                <span style={{ width: `${(sold / LIMITED_CAP) * 100}%` }} />
              </div>
              <p className="lim-card__count">
                {info ? (fr ? `${sold} / ${LIMITED_CAP} vendus · reste ${LIMITED_CAP - sold}` : `${sold} / ${LIMITED_CAP} sold · ${LIMITED_CAP - sold} left`) : "…"}
              </p>
              {mine ? (
                <span className="lux-tag is-equipped">
                  ✓ {fr ? `Le tien · n° ${mine} sur ${LIMITED_CAP}` : `Yours · No. ${mine} of ${LIMITED_CAP}`}
                </span>
              ) : out ? (
                <span className="lux-tag">{fr ? "Épuisé" : "Sold out"}</span>
              ) : !info?.signedIn ? (
                <>
                  <p className="lim-card__count">{fr ? "Compte requis pour ton numéro" : "An account keeps your number"}</p>
                  <button type="button" className="pr-btn is-ghost w-full" onClick={() => window.dispatchEvent(new CustomEvent("royal-ace:settings", { detail: { tab: "settings" } }))}>
                    {fr ? "Se connecter" : "Sign in"}
                  </button>
                </>
              ) : (
                <button type="button" className="pr-btn w-full" disabled={!!busy} onClick={() => void buy(id)}>
                  {busy === id ? "…" : `◈ ${priceLabel(it.price)}`}
                </button>
              )}
              {msg[id] && <p className="text-center text-[10px] text-[#f5d778]">{msg[id]}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
