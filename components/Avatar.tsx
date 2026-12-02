"use client";

import { itemOf, useShop } from "../lib/shop";

/** The player's avatar: an emblem in a gold ring, coloured by the item. */
/**
 * With no `id`, this player's own avatar and frame. With an `id` (someone
 * else, or a shop preview), only the `frame` given.
 */
export function AvatarBadge({ id, frame, size = "md", className = "" }: { id?: string; frame?: string; size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const st = useShop();
  const it = itemOf(id ?? st.avatar) ?? itemOf("av:ace")!;
  const [a, b, c] = it.swatch;
  const fr = (frame ?? (id === undefined ? st.frame : "")).replace(/^frame:/, "");
  const framed = !!fr && fr !== "none" && !!itemOf(`frame:${fr}`);
  return (
    <span
      className={`av-badge av-badge--${size} ${framed ? `has-frame fr-${fr}` : ""} ${className}`}
      style={{ background: `radial-gradient(circle at 35% 28%, ${b}, ${a} 70%)`, color: c }}
      aria-hidden="true"
    >
      <span className="av-badge__glyph">{it.glyph}{"︎"}</span>
    </span>
  );
}

/** The equipped title (nothing for the starter one). */
export function useTitle(): string | null {
  const st = useShop();
  if (st.title === "title:newcomer") return null;
  return itemOf(st.title)?.glyph ?? null;
}
