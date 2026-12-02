import { useSyncExternalStore } from "react";
import { onRound } from "./career";
import { today } from "./clock";
import { maxMap, registerMerge, union } from "./cloudMerge";
import { shop } from "./shop";
import { wallet } from "./wallet";

/**
 * The card album: 45 illustrated cards on 5 pages. A card can drop on any
 * staked round (5%), and a free pack of 3 waits every day. Doubles sell for
 * chips; a full page pays a prize, the full album gives an exclusive avatar
 * and title. Rarer cards drop less often. Synced with the cloud save.
 */
export type CardRarity = "common" | "rare" | "epic" | "legendary";
export type AlbumCard = { id: string; page: number; en: string; fr: string; glyph: string; rarity: CardRarity };
export type AlbumPage = { id: number; en: string; fr: string; prize: number };

export const PAGES: AlbumPage[] = [
  { id: 1, en: "Aces & Kings", fr: "As et Rois", prize: 40_000 },
  { id: 2, en: "The tables", fr: "Les tables", prize: 60_000 },
  { id: 3, en: "The machines", fr: "Les machines", prize: 80_000 },
  { id: 4, en: "The casino", fr: "Le casino", prize: 100_000 },
  { id: 5, en: "Legends", fr: "Les légendes", prize: 250_000 },
];

const c = (id: string, page: number, en: string, fr: string, glyph: string, rarity: CardRarity): AlbumCard => ({ id, page, en, fr, glyph, rarity });
export const CARDS: AlbumCard[] = [
  c("ace-s", 1, "Ace of spades", "As de pique", "♠", "common"),
  c("ace-h", 1, "Ace of hearts", "As de cœur", "♥", "common"),
  c("ace-d", 1, "Ace of diamonds", "As de carreau", "♦", "common"),
  c("ace-c", 1, "Ace of clubs", "As de trèfle", "♣", "common"),
  c("king-s", 1, "King of spades", "Roi de pique", "♚", "rare"),
  c("queen-h", 1, "Queen of hearts", "Dame de cœur", "♛", "rare"),
  c("jack-d", 1, "Jack of diamonds", "Valet de carreau", "♞", "rare"),
  c("joker", 1, "The Joker", "Le Joker", "☺", "epic"),
  c("royal-flush", 1, "Royal flush", "Quinte flush royale", "♤", "legendary"),
  c("t-bj", 2, "Blackjack", "Blackjack", "21", "common"),
  c("t-roulette", 2, "Roulette", "Roulette", "◎", "common"),
  c("t-craps", 2, "Craps", "Craps", "⚃", "common"),
  c("t-poker", 2, "Hold'em", "Hold'em", "♠♥", "common"),
  c("t-penalty", 2, "Penalty", "Penalty", "⚽", "rare"),
  c("t-sports", 2, "Sports betting", "Paris sportifs", "🏆", "rare"),
  c("t-baccarat", 2, "Baccarat", "Baccarat", "9", "rare"),
  c("t-video", 2, "Video poker", "Vidéo poker", "▦", "epic"),
  c("t-hilo", 2, "Hi-Lo", "Hi-Lo", "⇅", "legendary"),
  c("m-miami", 3, "Miami Kingpin", "Miami Kingpin", "🌴", "common"),
  c("m-gold", 3, "Gold Rush", "Ruée vers l'or", "⛏", "common"),
  c("m-winter", 3, "Winter Royale", "Winter Royale", "❄", "common"),
  c("m-dragon", 3, "Jade Dragon", "Dragon de jade", "🐉", "common"),
  c("m-viking", 3, "Viking Treasure", "Trésor viking", "⚔", "rare"),
  c("m-egypt", 3, "Golden Egypt", "Égypte dorée", "𓂀", "rare"),
  c("m-samurai", 3, "Samurai", "Samouraï", "⛩", "rare"),
  c("m-vault", 3, "The vault", "Le coffre-fort", "🔐", "epic"),
  c("m-kingpin", 3, "Kingpin jackpot", "Jackpot Kingpin", "7", "legendary"),
  c("c-dealer", 4, "The dealer", "Le croupier", "🎩", "common"),
  c("c-chips", 4, "Chip stack", "Pile de jetons", "◈", "common"),
  c("c-dice", 4, "Golden dice", "Dés d'or", "⚅", "common"),
  c("c-cocktail", 4, "Cocktail", "Cocktail", "🍸", "common"),
  c("c-felt", 4, "Green felt", "Tapis vert", "▬", "rare"),
  c("c-chandelier", 4, "Chandelier", "Lustre", "✺", "rare"),
  c("c-vip", 4, "VIP card", "Carte VIP", "▭", "rare"),
  c("c-chest", 4, "Royal chest", "Coffre royal", "🎁", "epic"),
  c("c-wheel", 4, "Golden wheel", "Roue d'or", "☸", "legendary"),
  c("l-monaco", 5, "Monaco", "Monaco", "⚓", "rare"),
  c("l-vegas", 5, "Las Vegas", "Las Vegas", "✦", "rare"),
  c("l-macao", 5, "Macau", "Macao", "🏮", "rare"),
  c("l-phoenix", 5, "Phoenix", "Phénix", "🔥", "epic"),
  c("l-diamond", 5, "Black diamond", "Diamant noir", "◆", "epic"),
  c("l-crown", 5, "Onyx crown", "Couronne d'Onyx", "♔", "epic"),
  c("l-royal", 5, "Royal Jackpot", "Jackpot Royal", "♛", "legendary"),
  c("l-founder", 5, "The founder", "Le fondateur", "✦", "legendary"),
  c("l-chrysonyx", 5, "Chrysonyx", "Chrysonyx", "C", "legendary"),
];

const WEIGHT: Record<CardRarity, number> = { common: 60, rare: 28, epic: 10, legendary: 2 };
/** Chips for one double sold. */
export const DOUBLE_PRICE: Record<CardRarity, number> = { common: 1_000, rare: 3_000, epic: 10_000, legendary: 40_000 };
export const DROP_CHANCE = 0.05;
export const PACK_SIZE = 3;
export const ALBUM_ITEMS = ["av:collector", "title:collector"];

type State = { cards: Record<string, number>; claimed: string[]; pack: string };
const KEY = "royalace:album";
const EMPTY: State = { cards: {}, claimed: [], pack: "" };
let state: State = EMPTY;
let loaded = false;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<State> | null;
    if (s) state = { cards: maxMap(s.cards, {}), claimed: union(s.claimed, []), pack: typeof s.pack === "string" ? s.pack : "" };
  } catch {}
}
function save(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
  emit();
}
registerMerge(KEY, (a, b) => {
  const x = (a ?? {}) as Partial<State>;
  const y = (b ?? {}) as Partial<State>;
  return { cards: maxMap(x.cards, y.cards), claimed: union(x.claimed, y.claimed), pack: [String(x.pack ?? ""), String(y.pack ?? "")].sort().pop() };
});
if (typeof window !== "undefined")
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    loaded = false;
    load();
    emit();
  });

function draw(): AlbumCard {
  const total = CARDS.reduce((t, k) => t + WEIGHT[k.rarity], 0);
  let r = Math.random() * total;
  for (const k of CARDS) {
    r -= WEIGHT[k.rarity];
    if (r <= 0) return k;
  }
  return CARDS[0];
}
function add(cards: AlbumCard[]) {
  const next = { ...state.cards };
  cards.forEach((k) => (next[k.id] = (next[k.id] ?? 0) + 1));
  save({ ...state, cards: next });
}

export const album = {
  get: () => {
    load();
    return state;
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** Once, in the browser: a card can drop on any staked round. */
  start() {
    if (started || typeof window === "undefined") return;
    started = true;
    load();
    onRound((_g, wagered) => {
      if (wagered <= 0 || Math.random() >= DROP_CHANCE) return;
      const k = draw();
      const isNew = !state.cards[k.id];
      add([k]);
      window.dispatchEvent(new CustomEvent("royal-ace:album-card", { detail: { id: k.id, isNew } }));
    });
  },
  owned: () => CARDS.filter((k) => (album.get().cards[k.id] ?? 0) > 0).length,
  packReady: () => album.get().pack !== today(),
  /** Today's free pack of three. */
  openPack(): AlbumCard[] | null {
    load();
    if (state.pack === today()) return null;
    const got = Array.from({ length: PACK_SIZE }, draw);
    state = { ...state, pack: today() };
    add(got);
    return got;
  },
  pageDone: (page: number) => CARDS.filter((k) => k.page === page).every((k) => (album.get().cards[k.id] ?? 0) > 0),
  claimPage(page: number) {
    load();
    const p = PAGES.find((x) => x.id === page);
    const key = `page-${page}`;
    if (!p || state.claimed.includes(key) || !album.pageDone(page)) return 0;
    save({ ...state, claimed: [...state.claimed, key] });
    wallet.add(p.prize);
    return p.prize;
  },
  claimAlbum() {
    load();
    if (state.claimed.includes("album") || album.owned() < CARDS.length) return false;
    save({ ...state, claimed: [...state.claimed, "album"] });
    ALBUM_ITEMS.forEach((i) => shop.grant(i));
    return true;
  },
  /** Doubles: every copy beyond the first. */
  doubles() {
    const s = album.get();
    return CARDS.reduce((t, k) => t + Math.max(0, (s.cards[k.id] ?? 0) - 1) * DOUBLE_PRICE[k.rarity], 0);
  },
  sellDoubles() {
    load();
    const chips = album.doubles();
    if (!chips) return 0;
    const next: Record<string, number> = {};
    Object.entries(state.cards).forEach(([id, n]) => (next[id] = Math.min(1, n)));
    save({ ...state, cards: next });
    wallet.add(chips);
    return chips;
  },
};
export const useAlbum = () => useSyncExternalStore(album.subscribe, album.get, () => EMPTY);
export const cardOf = (id: string) => CARDS.find((k) => k.id === id);
