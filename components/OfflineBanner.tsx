"use client";

import { useEffect, useState } from "react";
import { useLang } from "../lib/i18n";

/** A slim bar under the status bar when the network drops (the games keep working). */
export default function OfflineBanner() {
  const fr = useLang() === "fr";
  const [off, setOff] = useState(false);
  const [back, setBack] = useState(false);
  useEffect(() => {
    let t = 0;
    const down = () => {
      window.clearTimeout(t);
      setBack(false);
      setOff(true);
    };
    const up = () => {
      setOff(false);
      setBack(true);
      t = window.setTimeout(() => setBack(false), 2500);
    };
    if (!navigator.onLine) setOff(true);
    window.addEventListener("offline", down);
    window.addEventListener("online", up);
    return () => {
      window.removeEventListener("offline", down);
      window.removeEventListener("online", up);
      window.clearTimeout(t);
    };
  }, []);
  if (!off && !back) return null;
  return (
    <div className={`net-bar ${back ? "is-back" : ""}`} role="status" translate="no">
      <span className="net-bar__dot" aria-hidden="true" />
      {back
        ? fr
          ? "Connexion rétablie ✓"
          : "Back online ✓"
        : fr
          ? "Pas de connexion · tes jetons sont en sécurité, tu peux continuer à jouer"
          : "No connection · your chips are safe, you can keep playing"}
    </div>
  );
}
