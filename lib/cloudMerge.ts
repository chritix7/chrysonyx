/**
 * Keys that must never go backwards when two copies of a save meet (cloud
 * save from another device, a second tab, a pasted save code): bought items,
 * album cards, unlocked achievements... Each store registers how to merge its
 * own key; everything else keeps the incoming copy as before.
 */
type Merger = (incoming: unknown, local: unknown) => unknown;
const MERGERS = new Map<string, Merger>();

export function registerMerge(key: string, fn: Merger) {
  MERGERS.set(key, fn);
}

const parse = (s: string | undefined | null) => {
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};

/** The incoming save, with the registered keys merged with this device's copy. */
export function mergeSave(incoming: Record<string, string>, local: Record<string, string>) {
  const out = { ...incoming };
  for (const [key, fn] of MERGERS) {
    const a = parse(incoming[key]);
    const b = parse(local[key]);
    if (a === null && b === null) continue;
    if (a === null) out[key] = local[key];
    else if (b !== null) out[key] = JSON.stringify(fn(a, b));
  }
  return out;
}

/** Union of two string lists, order kept (first list first). */
export const union = (a: unknown, b: unknown) => [...new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])])].filter((x) => typeof x === "string") as string[];
/** Merges two { id: number } maps keeping the larger value of each id. */
export function maxMap(a: unknown, b: unknown) {
  const out: Record<string, number> = {};
  for (const m of [a, b]) if (m && typeof m === "object") for (const [k, v] of Object.entries(m)) out[k] = Math.max(out[k] ?? 0, Number(v) || 0);
  return out;
}
