/**
 * Gives every drawn slot symbol a finished, "cut and lit" look: a soft
 * shadow under it, a light rim along its top edge and a touch more colour.
 * The effect is baked into the SVG itself, so the browser renders it once
 * per image (no CSS filter recomputed while the reels spin — lighter on
 * phones than the old drop-shadow).
 */
const PREFIX = "data:image/svg+xml;utf8,";

const FILTER = `<filter id="pxf" x="-15%" y="-15%" width="130%" height="140%" color-interpolation-filters="sRGB">
<feColorMatrix in="SourceGraphic" type="saturate" values="1.12" result="col"/>
<feOffset in="SourceAlpha" dy="2.6" result="drop"/>
<feGaussianBlur in="drop" stdDeviation="2.4" result="dropb"/>
<feComponentTransfer in="dropb" result="shadow"><feFuncA type="linear" slope="0.6"/></feComponentTransfer>
<feOffset in="SourceAlpha" dy="2.2" result="down"/>
<feComposite in="SourceAlpha" in2="down" operator="out" result="rim"/>
<feGaussianBlur in="rim" stdDeviation="0.9" result="rimb"/>
<feFlood flood-color="#fff6dc" flood-opacity="0.5"/>
<feComposite in2="rimb" operator="in" result="rimc"/>
<feComposite in="rimc" in2="SourceAlpha" operator="in" result="light"/>
<feMerge><feMergeNode in="shadow"/><feMergeNode in="col"/><feMergeNode in="light"/></feMerge>
</filter>`;

const cache = new Map<string, string>();

export function polish(src: string): string {
  if (!src.startsWith(PREFIX)) return src;
  const hit = cache.get(src);
  if (hit) return hit;
  let svg: string;
  try {
    svg = decodeURIComponent(src.slice(PREFIX.length));
  } catch {
    return src;
  }
  const open = svg.match(/<svg[^>]*>/);
  const end = svg.lastIndexOf("</svg>");
  if (!open || end < 0) return src;
  const vb = (open[0].match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 100 100").split(/[\s,]+/).map(Number);
  const [x, y, w, h] = vb.length === 4 && vb.every(Number.isFinite) ? vb : [0, 0, 100, 100];
  // Shrink a little around the centre so the shadow has room inside the box.
  const k = 0.93;
  const tx = x + (w * (1 - k)) / 2;
  const ty = y + (h * (1 - k)) / 2 - h * 0.015;
  const body = svg.slice(open.index! + open[0].length, end);
  const out = `${open[0]}<defs>${FILTER}</defs><g filter="url(#pxf)" transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${k})">${body}</g></svg>`;
  const res = PREFIX + encodeURIComponent(out);
  cache.set(src, res);
  return res;
}

export function polishArt<T extends string>(art: Record<T, string>): Record<T, string> {
  return Object.fromEntries(Object.entries(art).map(([k, v]) => [k, polish(v as string)])) as Record<T, string>;
}
