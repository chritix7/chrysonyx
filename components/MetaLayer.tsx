"use client";

import { useEffect, useState } from "react";
import { cardOf } from "../lib/album";
import { useLang } from "../lib/i18n";
import { badgeInfo, TIER_NAME } from "../lib/trophies";
import AlbumSheet from "./AlbumSheet";
import { toast } from "./GameToasts";
import TrophiesSheet from "./TrophiesSheet";

/**
 * Mounted once: the album and achievements sheets (opened from anywhere with
 * "royal-ace:album-open" / "royal-ace:trophies-open"), and their toasts.
 */
export default function MetaLayer() {
  const fr = useLang() === "fr";
  const [open, setOpen] = useState<"album" | "trophies" | null>(null);
  useEffect(() => {
    const onCard = (e: Event) => {
      const d = (e as CustomEvent).detail as { id: string; isNew: boolean };
      const k = cardOf(d.id);
      if (!k) return;
      toast({ kind: "badge", eyebrow: fr ? (d.isNew ? "Nouvelle carte !" : "Doublon") : d.isNew ? "New card!" : "Double", title: `${k.glyph}  ${fr ? k.fr : k.en}`, open: "royal-ace:album-open", ms: 3400 });
    };
    const onTrophy = (e: Event) => {
      const b = badgeInfo(String((e as CustomEvent).detail?.id ?? ""), fr);
      if (!b) return;
      toast({ kind: "badge", eyebrow: fr ? "Succès débloqué" : "Achievement unlocked", title: `${b.icon}  ${b.name} · ${TIER_NAME[b.tier][fr ? 1 : 0]}`, open: "royal-ace:trophies-open", ms: 4200 });
    };
    const onAlbum = () => setOpen("album");
    const onTrophies = () => setOpen("trophies");
    window.addEventListener("royal-ace:album-card", onCard);
    window.addEventListener("royal-ace:trophy", onTrophy);
    window.addEventListener("royal-ace:album-open", onAlbum);
    window.addEventListener("royal-ace:trophies-open", onTrophies);
    return () => {
      window.removeEventListener("royal-ace:album-card", onCard);
      window.removeEventListener("royal-ace:trophy", onTrophy);
      window.removeEventListener("royal-ace:album-open", onAlbum);
      window.removeEventListener("royal-ace:trophies-open", onTrophies);
    };
  }, [fr]);
  if (open === "album") return <AlbumSheet onClose={() => setOpen(null)} />;
  if (open === "trophies") return <TrophiesSheet onClose={() => setOpen(null)} />;
  return null;
}
