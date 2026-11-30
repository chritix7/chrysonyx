import { useEffect, useRef } from "react";

/**
 * Native-app gestures for phones.
 * - useEdgeSwipe: a swipe from the left edge goes back (like iOS).
 * - useSwipeDown: drag a sheet's handle down to close it.
 */
export function useEdgeSwipe(onBack: () => void, enabled = true) {
  const cb = useRef(onBack);
  cb.current = onBack;
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    let sx = -1;
    let sy = 0;
    const start = (e: TouchEvent) => {
      const t = e.touches[0];
      sx = e.touches.length === 1 && t.clientX < 22 ? t.clientX : -1;
      sy = t.clientY;
    };
    const move = (e: TouchEvent) => {
      if (sx < 0) return;
      const t = e.touches[0];
      const dx = t.clientX - sx;
      const dy = Math.abs(t.clientY - sy);
      if (dy > 50) sx = -1;
      else if (dx > 80) {
        sx = -1;
        cb.current();
      }
    };
    const end = () => (sx = -1);
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", end, { passive: true });
    return () => {
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
    };
  }, [enabled]);
}

/** Props for a sheet's drag handle: the sheet follows the finger and closes past 90 px. */
export function useSwipeDown(onClose: () => void) {
  const y0 = useRef<number | null>(null);
  const el = useRef<HTMLElement | null>(null);
  const reset = () => {
    if (el.current) {
      el.current.style.transition = "transform 0.2s ease";
      el.current.style.transform = "";
    }
    y0.current = null;
  };
  return {
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      y0.current = e.touches[0].clientY;
      el.current = (e.currentTarget.closest(".lb-detail") as HTMLElement | null) ?? null;
      if (el.current) el.current.style.transition = "none";
    },
    onTouchMove: (e: React.TouchEvent<HTMLElement>) => {
      if (y0.current === null || !el.current) return;
      const dy = Math.max(0, e.touches[0].clientY - y0.current);
      el.current.style.transform = `translateY(${dy}px)`;
    },
    onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
      if (y0.current === null) return;
      const dy = e.changedTouches[0].clientY - y0.current;
      if (dy > 90) {
        y0.current = null;
        onClose();
      } else reset();
    },
  };
}
