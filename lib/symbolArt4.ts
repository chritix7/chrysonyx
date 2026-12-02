import type { Sym } from "./slots";

/**
 * Symbols of the four new machines — Jade Dragon, Viking Treasure, Golden
 * Egypt and Samurai — drawn in SVG (data: URIs), our own designs. Same
 * recipe as the others: flat shapes, a few gradients, a dark outline.
 */
const wrap = (defs: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${defs}</defs>${body}</svg>`;
const lin = (id: string, a: string, b: string, mid?: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/>${mid ? `<stop offset=".5" stop-color="${mid}"/>` : ""}<stop offset="1" stop-color="${b}"/></linearGradient>`;
const rad = (id: string, a: string, b: string) => `<radialGradient id="${id}" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
const toSrc = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
const art = (m: Record<Sym, string>) => Object.fromEntries((Object.keys(m) as Sym[]).map((s) => [s, toSrc(m[s])])) as Record<Sym, string>;

const K = "#120c06";
const GOLD = lin("g", "#fff4c2", "#a87a2c", "#e6bd5c");
const SW = `stroke="${K}" stroke-width="3" stroke-linejoin="round"`;

/* ───────── Jade Dragon ───────── */
const JADE = lin("j", "#9ff0c4", "#127a4c", "#3fbf84");
const RED = lin("r", "#ff7a6b", "#9a1020", "#d8323a");
export const DRAGON_ART = art({
  // Lucky coin
  cherry: wrap(GOLD, `<circle cx="50" cy="52" r="34" fill="url(#g)" ${SW}/><circle cx="50" cy="52" r="26" fill="none" stroke="${K}" stroke-width="1.5" opacity=".5"/><rect x="40" y="42" width="20" height="20" fill="#3a2a0c" ${SW}/><g fill="#6b4a12"><rect x="47" y="24" width="6" height="10" rx="1"/><rect x="47" y="70" width="6" height="10" rx="1"/><rect x="22" y="49" width="10" height="6" rx="1"/><rect x="68" y="49" width="10" height="6" rx="1"/></g>`),
  // Red lantern
  lemon: wrap(RED + GOLD, `<path d="M50 6 V16" stroke="url(#g)" stroke-width="3"/><rect x="38" y="14" width="24" height="8" rx="2" fill="url(#g)" ${SW}/><ellipse cx="50" cy="52" rx="32" ry="30" fill="url(#r)" ${SW}/><path d="M34 26 Q26 52 34 78 M50 22 V82 M66 26 Q74 52 66 78" stroke="#7a0c18" stroke-width="2.5" fill="none"/><rect x="38" y="80" width="24" height="7" rx="2" fill="url(#g)" ${SW}/><path d="M44 88 V96 M50 88 V98 M56 88 V96" stroke="url(#g)" stroke-width="2.5"/><ellipse cx="38" cy="40" rx="6" ry="9" fill="#fff" opacity=".3"/>`),
  // Bamboo
  grape: wrap(JADE, `${[28, 50, 72].map((x, i) => `<rect x="${x - 8}" y="${10 + i * 6}" width="16" height="${82 - i * 6}" rx="5" fill="url(#j)" ${SW}/><path d="M${x - 8} ${36 + i * 4} H${x + 8} M${x - 8} ${62 + i * 3} H${x + 8}" stroke="${K}" stroke-width="2.5"/>`).join("")}<path d="M58 30 Q70 20 82 22 Q72 30 60 32 Z" fill="#3fbf84" ${SW}/>`),
  // Gold ingot
  bell: wrap(GOLD, `<path d="M12 62 Q18 40 30 44 Q50 28 70 44 Q82 40 88 62 Q50 82 12 62 Z" fill="url(#g)" ${SW}/><ellipse cx="50" cy="50" rx="18" ry="9" fill="#ffe9a8" ${SW}/><path d="M22 66 Q50 76 78 66" stroke="#6b4a12" stroke-width="2" fill="none"/><ellipse cx="44" cy="47" rx="6" ry="2.5" fill="#fff" opacity=".7"/>`),
  // Jade pearl
  gem: wrap(rad("p", "#e8fff3", "#127a4c") + GOLD, `<path d="M22 78 Q50 96 78 78 L70 70 Q50 82 30 70 Z" fill="url(#g)" ${SW}/><circle cx="50" cy="46" r="28" fill="url(#p)" ${SW}/><ellipse cx="40" cy="34" rx="9" ry="6" fill="#fff" opacity=".6" transform="rotate(-25 40 34)"/>`),
  // Golden koi
  seven: wrap(GOLD + RED, `<path d="M14 54 Q34 22 66 40 L86 26 Q80 50 86 74 L66 60 Q34 82 14 54 Z" fill="url(#g)" ${SW}/><path d="M30 44 Q38 40 46 46 Q38 50 30 44 Z M40 56 Q48 52 56 58 Q48 62 40 56 Z" fill="url(#r)"/><circle cx="24" cy="50" r="3.2" fill="${K}"/><path d="M14 56 Q8 64 4 62 M18 60 Q14 70 10 70" stroke="url(#g)" stroke-width="2" fill="none"/>`),
  // Dragon head (wild)
  wild: wrap(JADE + GOLD + RED, `<path d="M16 70 Q10 40 34 24 L28 10 L44 20 Q60 12 74 22 L86 14 L82 32 Q94 46 86 64 Q80 82 56 84 L40 92 L42 80 Q24 80 16 70 Z" fill="url(#j)" ${SW}/><path d="M44 58 Q60 52 78 60 Q66 72 50 70 Z" fill="url(#r)" ${SW}/><path d="M52 62 L56 66 L60 62 L64 66 L68 62" stroke="#fff" stroke-width="2" fill="none"/><circle cx="62" cy="40" r="7" fill="url(#g)" ${SW}/><circle cx="62" cy="40" r="2.6" fill="${K}"/><path d="M30 46 Q22 54 12 52 M34 62 Q24 70 14 72" stroke="url(#g)" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M40 30 Q46 22 54 28" stroke="${K}" stroke-width="2" fill="none"/>`),
  // Jade seal (scatter)
  scatter: wrap(JADE + RED, `<rect x="20" y="40" width="60" height="46" rx="6" fill="url(#j)" ${SW}/><path d="M34 40 Q34 18 50 14 Q66 18 66 40 Z" fill="url(#j)" ${SW}/><circle cx="50" cy="28" r="6" fill="#127a4c" ${SW}/><rect x="30" y="50" width="40" height="28" rx="3" fill="url(#r)" ${SW}/><path d="M38 58 H62 M50 54 V74 M40 68 H60" stroke="#ffe9a8" stroke-width="3" stroke-linecap="round"/>`),
});

/* ───────── Viking Treasure ───────── */
const IRON = lin("i", "#e8edf2", "#4a5563", "#a7b2bf");
const WOOD = lin("w", "#c98a4a", "#5a3416");
const BLUE = lin("b", "#7fb8ff", "#183f8a");
export const VIKING_ART = art({
  // Drinking horn
  cherry: wrap(GOLD + lin("h", "#fff2d6", "#b98a55"), `<path d="M14 26 Q54 30 84 76 Q86 84 78 84 Q40 60 14 44 Z" fill="url(#h)" ${SW}/><path d="M14 26 L14 44" stroke="url(#g)" stroke-width="7"/><path d="M40 34 L36 52 M62 50 L56 66" stroke="url(#g)" stroke-width="5"/><ellipse cx="14" cy="35" rx="5" ry="10" fill="#5a3416" ${SW}/>`),
  // Round shield
  lemon: wrap(WOOD + IRON + BLUE, `<circle cx="50" cy="50" r="38" fill="url(#w)" ${SW}/><path d="M50 12 V88 M12 50 H88" stroke="url(#b)" stroke-width="10"/><circle cx="50" cy="50" r="38" fill="none" stroke="url(#i)" stroke-width="6"/><circle cx="50" cy="50" r="11" fill="url(#i)" ${SW}/>${[0, 60, 120, 180, 240, 300].map((a) => `<circle cx="${50 + 30 * Math.cos((a * Math.PI) / 180)}" cy="${50 + 30 * Math.sin((a * Math.PI) / 180)}" r="2.4" fill="#e8edf2"/>`).join("")}`),
  // Axe
  grape: wrap(WOOD + IRON, `<rect x="46" y="14" width="9" height="78" rx="3" fill="url(#w)" ${SW} transform="rotate(18 50 52)"/><path d="M40 16 Q22 22 16 42 Q34 40 46 46 Q60 30 56 18 Q48 12 40 16 Z" fill="url(#i)" ${SW}/><path d="M18 40 Q26 30 40 26" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>`),
  // Rune stone
  bell: wrap(lin("s", "#a7b2bf", "#3d4652"), `<path d="M26 90 L22 40 Q24 12 50 10 Q76 12 78 40 L74 90 Z" fill="url(#s)" ${SW}/><path d="M42 26 V60 M42 32 L56 44 M58 30 L50 40 L58 52 M40 70 L50 80 L60 70" stroke="#7fd0ff" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M18 90 H82" stroke="${K}" stroke-width="4"/>`),
  // Gold torc
  gem: wrap(GOLD, `<path d="M20 54 Q20 18 50 18 Q80 18 80 54" fill="none" stroke="${K}" stroke-width="15" stroke-linecap="round"/><path d="M20 54 Q20 18 50 18 Q80 18 80 54" fill="none" stroke="url(#g)" stroke-width="10" stroke-linecap="round"/><path d="M26 40 Q30 26 44 24 M74 40 Q70 26 56 24" stroke="#6b4a12" stroke-width="2" fill="none" stroke-dasharray="3 3"/><circle cx="20" cy="62" r="10" fill="url(#g)" ${SW}/><circle cx="80" cy="62" r="10" fill="url(#g)" ${SW}/>`),
  // Hammer
  seven: wrap(IRON + WOOD + GOLD, `<rect x="44" y="42" width="12" height="50" rx="4" fill="url(#w)" ${SW}/><path d="M44 80 H56 M44 70 H56" stroke="url(#g)" stroke-width="3"/><rect x="16" y="14" width="68" height="32" rx="6" fill="url(#i)" ${SW}/><path d="M24 22 H76" stroke="#fff" stroke-width="2.5" opacity=".7"/><path d="M38 24 L46 36 L54 24 L62 36" stroke="#7fd0ff" stroke-width="2.5" fill="none"/>`),
  // Jarl (wild)
  wild: wrap(IRON + GOLD + lin("f", "#ffd9b0", "#c98a5a") + lin("br", "#ffb35a", "#9a4a12"), `<path d="M24 50 Q24 20 50 18 Q76 20 76 50 Z" fill="url(#i)" ${SW}/><path d="M50 18 V50" stroke="url(#g)" stroke-width="6"/><path d="M24 50 H76" stroke="url(#g)" stroke-width="6"/><path d="M46 50 V64 H54 V50" fill="url(#i)" ${SW}/><path d="M30 52 Q30 66 36 70 L36 52 Z M70 52 Q70 66 64 70 L64 52 Z" fill="url(#f)" ${SW}/><path d="M30 66 Q34 92 50 94 Q66 92 70 66 Q60 74 50 72 Q40 74 30 66 Z" fill="url(#br)" ${SW}/><path d="M42 80 L44 92 M58 80 L56 92" stroke="#6b2a08" stroke-width="2"/><circle cx="40" cy="60" r="2.4" fill="${K}"/><circle cx="60" cy="60" r="2.4" fill="${K}"/>`),
  // Treasure chest (scatter)
  scatter: wrap(WOOD + GOLD, `<path d="M14 46 Q14 22 50 22 Q86 22 86 46 Z" fill="url(#w)" ${SW}/><rect x="14" y="46" width="72" height="38" rx="3" fill="url(#w)" ${SW}/><path d="M14 46 H86 M30 24 V84 M70 24 V84" stroke="url(#g)" stroke-width="6"/><rect x="42" y="42" width="16" height="18" rx="3" fill="url(#g)" ${SW}/><circle cx="50" cy="51" r="2.6" fill="${K}"/><g fill="#fff4c2"><circle cx="40" cy="20" r="4"/><circle cx="52" cy="16" r="5"/><circle cx="64" cy="20" r="4"/></g>`),
});

/* ───────── Golden Egypt ───────── */
const LAPIS = lin("l", "#6fa4ff", "#132f7a");
const SAND = lin("sa", "#fff0c8", "#c9a060");
export const EGYPT_ART = art({
  // Papyrus scroll
  cherry: wrap(SAND + GOLD, `<rect x="22" y="20" width="56" height="60" fill="url(#sa)" ${SW}/><rect x="14" y="14" width="72" height="12" rx="6" fill="url(#g)" ${SW}/><rect x="14" y="74" width="72" height="12" rx="6" fill="url(#g)" ${SW}/><path d="M32 36 H52 M32 46 H68 M32 56 H60 M32 66 H48" stroke="#8a5a20" stroke-width="3" stroke-linecap="round"/><circle cx="62" cy="36" r="4" fill="#132f7a"/>`),
  // Alabaster jar
  lemon: wrap(lin("al", "#ffffff", "#c9b89a") + GOLD, `<rect x="36" y="10" width="28" height="12" rx="3" fill="url(#g)" ${SW}/><path d="M38 22 Q14 38 22 70 Q28 90 50 90 Q72 90 78 70 Q86 38 62 22 Z" fill="url(#al)" ${SW}/><path d="M24 50 H76" stroke="url(#g)" stroke-width="5"/><path d="M40 62 Q50 72 60 62" stroke="#8a5a20" stroke-width="2.5" fill="none"/>`),
  // Feather of truth
  grape: wrap(lin("fe", "#ffffff", "#9fc7ea") + GOLD, `<path d="M50 92 Q48 50 52 10 Q80 30 70 60 Q64 78 52 92 Z" fill="url(#fe)" ${SW}/><path d="M50 92 Q50 50 52 12" stroke="url(#g)" stroke-width="3" fill="none"/><path d="M54 30 L66 26 M54 44 L70 42 M54 58 L68 58 M54 72 L62 74" stroke="#5a7aa0" stroke-width="2"/>`),
  // Cobra
  bell: wrap(GOLD + LAPIS, `<path d="M50 92 Q20 88 30 70 Q38 58 50 64 Q62 58 70 70 Q80 88 50 92 Z" fill="url(#g)" ${SW}/><path d="M30 46 Q30 14 50 12 Q70 14 70 46 Q60 58 50 64 Q40 58 30 46 Z" fill="url(#g)" ${SW}/><path d="M42 30 Q50 22 58 30 L56 50 Q50 54 44 50 Z" fill="url(#l)" ${SW}/><circle cx="44" cy="24" r="2.6" fill="${K}"/><circle cx="56" cy="24" r="2.6" fill="${K}"/>`),
  // Sun disk
  gem: wrap(rad("su", "#fff4c2", "#d9631f") + LAPIS, `<path d="M8 56 Q20 30 40 40 L50 50 L60 40 Q80 30 92 56 Q74 50 64 58 L50 62 L36 58 Q26 50 8 56 Z" fill="url(#l)" ${SW}/><circle cx="50" cy="42" r="22" fill="url(#su)" ${SW}/><path d="M42 74 L50 92 L58 74 Z" fill="url(#l)" ${SW}/>`),
  // Sphinx
  seven: wrap(SAND + LAPIS, `<path d="M10 86 V70 Q10 60 24 58 L60 56 Q66 40 62 28 Q60 14 74 12 Q88 14 88 28 V86 Z" fill="url(#sa)" ${SW}/><path d="M62 28 Q60 14 74 12 Q88 14 88 28 L90 46 Q74 40 60 46 Z" fill="url(#l)" ${SW}/><path d="M66 22 H84 M64 30 H86 M62 38 H88" stroke="#ffd98a" stroke-width="2.5"/><circle cx="72" cy="50" r="2" fill="${K}"/><path d="M24 74 H50 M10 86 H88" stroke="${K}" stroke-width="2.5"/>`),
  // Golden mask (wild)
  wild: wrap(GOLD + LAPIS, `<path d="M20 30 Q20 8 50 8 Q80 8 80 30 L86 72 Q70 70 64 80 L50 94 L36 80 Q30 70 14 72 Z" fill="url(#l)" ${SW}/>${[0, 1, 2, 3].map((i) => `<path d="M${18 + i} ${40 + i * 9} H${82 - i}" stroke="url(#g)" stroke-width="4"/>`).join("")}<path d="M32 24 Q32 12 50 12 Q68 12 68 24 L68 56 Q60 74 50 74 Q40 74 32 56 Z" fill="url(#g)" ${SW}/><path d="M38 38 Q42 34 46 38 M54 38 Q58 34 62 38" stroke="${K}" stroke-width="3" fill="none"/><path d="M50 42 L46 56 H54 Z" fill="#a87a2c"/><path d="M44 64 Q50 68 56 64" stroke="${K}" stroke-width="2.5" fill="none"/><path d="M46 74 L50 92 L54 74" fill="url(#l)" ${SW}/>`),
  // Obelisk (scatter)
  scatter: wrap(SAND + GOLD, `<path d="M38 88 L42 22 L50 10 L58 22 L62 88 Z" fill="url(#sa)" ${SW}/><path d="M42 22 L50 10 L58 22 Z" fill="url(#g)" ${SW}/><path d="M47 32 H53 M46 42 L54 48 M50 54 V66 M46 72 H54" stroke="#8a5a20" stroke-width="2.5"/><path d="M26 88 H74" stroke="${K}" stroke-width="5" stroke-linecap="round"/><g fill="#fff4c2"><circle cx="24" cy="24" r="3"/><circle cx="78" cy="30" r="2.4"/><circle cx="74" cy="14" r="2"/></g>`),
});

/* ───────── Samurai ───────── */
const LACQ = lin("lq", "#3a3a44", "#0b0b10");
const CRIM = lin("cr", "#ff6b6b", "#8a0f1c", "#c9202e");
export const SAMURAI_ART = art({
  // Sakura
  cherry: wrap(rad("sk", "#ffffff", "#f27fa8"), `${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="50" cy="28" rx="14" ry="20" fill="url(#sk)" ${SW} transform="rotate(${a} 50 52)"/>`).join("")}<circle cx="50" cy="52" r="9" fill="#ffd36a" ${SW}/>`),
  // Sake bottle
  lemon: wrap(lin("sb", "#ffffff", "#c9d6e3") + CRIM, `<rect x="42" y="8" width="16" height="10" rx="2" fill="url(#cr)" ${SW}/><path d="M44 18 V30 Q24 44 26 70 Q28 92 50 92 Q72 92 74 70 Q76 44 56 30 V18 Z" fill="url(#sb)" ${SW}/><rect x="36" y="52" width="28" height="22" rx="2" fill="url(#cr)" ${SW}/><circle cx="50" cy="63" r="6" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M40 57 H44 M56 69 H60" stroke="#ffd36a" stroke-width="2"/>`),
  // Folding fan
  grape: wrap(CRIM + GOLD, `<path d="M50 84 L8 40 Q50 0 92 40 Z" fill="url(#cr)" ${SW}/>${[-40, -20, 0, 20, 40].map((a) => `<path d="M50 84 L${50 + 52 * Math.sin((a * Math.PI) / 180)} ${84 - 52 * Math.cos((a * Math.PI) / 180)}" stroke="url(#g)" stroke-width="2.5"/>`).join("")}<circle cx="50" cy="44" r="10" fill="#fff" ${SW}/><circle cx="50" cy="84" r="5" fill="url(#g)" ${SW}/>`),
  // Shuriken
  bell: wrap(lin("st", "#e8edf2", "#4a5563", "#a7b2bf"), `<path d="M50 6 L58 42 L94 50 L58 58 L50 94 L42 58 L6 50 L42 42 Z" fill="url(#st)" ${SW}/><circle cx="50" cy="50" r="8" fill="${K}"/><path d="M50 12 L54 40" stroke="#fff" stroke-width="2" opacity=".7"/>`),
  // Katana
  gem: wrap(lin("bl", "#ffffff", "#8a97a6") + LACQ + GOLD, `<path d="M20 86 L76 12 Q82 10 80 18 L28 90 Z" fill="url(#bl)" ${SW}/><path d="M30 78 L22 70 M36 82 L26 72" stroke="url(#g)" stroke-width="5" stroke-linecap="round"/><path d="M22 84 L8 96" stroke="${K}" stroke-width="9" stroke-linecap="round"/><path d="M22 84 L8 96" stroke="url(#lq)" stroke-width="6" stroke-linecap="round"/><ellipse cx="30" cy="77" rx="10" ry="4" fill="url(#g)" ${SW} transform="rotate(-50 30 77)"/>`),
  // Kabuto helmet
  seven: wrap(LACQ + GOLD + CRIM, `<path d="M14 66 Q14 30 50 26 Q86 30 86 66 Z" fill="url(#lq)" ${SW}/><path d="M50 26 L30 6 Q42 10 50 20 Q58 10 70 6 Z" fill="url(#g)" ${SW}/><circle cx="50" cy="40" r="7" fill="url(#cr)" ${SW}/><path d="M8 66 H92 L84 82 H16 Z" fill="url(#cr)" ${SW}/><path d="M24 74 H76" stroke="url(#g)" stroke-width="3"/>`),
  // Oni mask (wild)
  wild: wrap(CRIM + GOLD, `<path d="M18 30 L10 8 L30 20 Q50 12 70 20 L90 8 L82 30 Q90 60 76 80 Q64 94 50 94 Q36 94 24 80 Q10 60 18 30 Z" fill="url(#cr)" ${SW}/><path d="M28 42 L44 48 L30 52 Z M72 42 L56 48 L70 52 Z" fill="#ffd36a" ${SW}/><path d="M34 70 Q50 60 66 70 Q60 82 50 82 Q40 82 34 70 Z" fill="${K}"/><path d="M38 70 L40 76 L44 70 M56 70 L60 76 L62 70" stroke="#fff" stroke-width="2.5" fill="none"/><path d="M28 36 Q36 30 44 36 M72 36 Q64 30 56 36" stroke="${K}" stroke-width="3" fill="none"/><path d="M50 50 L46 60 H54 Z" fill="#6b0a14"/>`),
  // Torii gate (scatter)
  scatter: wrap(CRIM + LACQ, `<circle cx="50" cy="58" r="30" fill="#ff8a4a" opacity=".55"/><path d="M8 20 Q50 30 92 20 L90 30 Q50 38 10 30 Z" fill="url(#lq)" ${SW}/><rect x="16" y="34" width="68" height="9" fill="url(#cr)" ${SW}/><rect x="24" y="30" width="10" height="62" fill="url(#cr)" ${SW}/><rect x="66" y="30" width="10" height="62" fill="url(#cr)" ${SW}/><rect x="44" y="43" width="12" height="12" fill="url(#lq)" ${SW}/>`),
});
