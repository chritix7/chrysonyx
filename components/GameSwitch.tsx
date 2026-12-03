"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";

type G = { id: string; label: string; Icon: (p: { className?: string }) => ReactElement };

/**
 * The game's name in the header, as a switch: touching it lists the other
 * games, to change without going back to the lobby. Kept shut while a
 * round is in progress (nothing is lost mid-hand).
 */
export default function GameSwitch({ games, current, locked, onPick }: { games: G[]; current: string; locked: boolean; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const T = games.find((g) => g.id === current) ?? games[0];
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const d = (e: PointerEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", k);
    window.addEventListener("pointerdown", d);
    return () => {
      window.removeEventListener("keydown", k);
      window.removeEventListener("pointerdown", d);
    };
  }, [open]);
  useEffect(() => {
    if (locked) setOpen(false);
  }, [locked]);

  return (
    <div ref={wrap} className="gs relative min-w-0 shrink">
      <button
        type="button"
        onClick={() => !locked && setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={locked ? "Finish the round in progress first" : "Change game"}
        className={`ui-game-name gs-btn min-w-0 ${open ? "is-on" : ""} ${locked ? "is-locked" : ""}`}
      >
        <T.Icon className="h-4 w-4 shrink-0" />
        <span className="min-w-0 truncate max-sm:hidden">{T.label}</span>
        <svg viewBox="0 0 12 12" className="gs-caret" aria-hidden="true">
          <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="gs-pop" role="menu">
          <p className="gs-pop__h">Change game</p>
          {games.map((g) => (
            <button
              key={g.id}
              type="button"
              role="menuitem"
              className={`gs-item ${g.id === current ? "is-cur" : ""}`}
              onClick={() => {
                setOpen(false);
                if (g.id !== current) onPick(g.id);
              }}
            >
              <span className="gs-item__i">
                <g.Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate">{g.label}</span>
              {g.id === current && <span className="gs-item__cur">●</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
