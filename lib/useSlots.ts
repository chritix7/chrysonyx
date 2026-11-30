"use client";

import { duel, duelRandom, useDuel } from "./duel";
import { slotBonuses } from "./slotBonuses";
import { useEffect, useRef, useState } from "react";
import {
  BET_LEVELS,
  BONUS_PRICE_MULT,
  FS_AWARD,
  FS_MULT,
  PAYLINES,
  REELS,
  ROWS,
  STRIPS,
  reelTimings,
  playSequence,
  freeSpin,
  freshFs,
  noSticky,
  MACHINES,
  BELL_BUY_MULT,
  BELL_RESPINS,
  BELL_TRIGGER,
  bellPay,
  bellMult,
  BOOST_VALUE,
  BELL_X3_AT,
  CELLS,
  boughtBoard,
  playBells,
  startBoard,
  type BellBoard,
  type FsState,
  type MachineId,
  type Paying,
  type Sticky,
  retriggerSpins,
  type LineWin,
  type Sym,
} from "./slots";
import { track } from "./events";
import { BELLS_GAMBLE, GAMBLE_MAX_ROUNDS, canGamble, drawGambleCard, type CardColor } from "./gamble";
import { HAPTIC, haptic } from "./haptics";
import { brag } from "./brag";
import { SKINS } from "./skins";
import { JACKPOTS, foldLive, growPools, resetPool, sanitizePools, freshPools, type JackpotTier, type Pools } from "./jackpot";
import { VAULT_PICKS, VAULT_TRIGGER, drawVault, settleVault, type VaultPrize } from "./vault";
import { music } from "./music";
import type { SlotLabels } from "./skins";
import { sfx } from "./sound";
import { runAutoSpins } from "./autoSpin";
import { useBalance, wallet } from "./wallet";
import { winHistory } from "./winHistory";
import { collectionStore } from "./collection";
import { sessionStore } from "./sessionStore";

export type SlotStats = { spins: number; wagered: number; won: number; biggest: number; freeSpinRounds: number; vaults: number; jackpotWins: number };
export type FreeSpins = { left: number; played: number; total: number; win: number };
export type Tier = "" | "big" | "mega" | "epic";
export type VaultState = { prizes: VaultPrize[]; picks: number[]; done: boolean; bet: number; pools: Pools };
export type GambleState = {
  amount: number;
  rounds: number;
  /** Most rounds in a row on this machine. */
  max?: number;
  phase: "choose" | "flip" | "result";
  guess?: CardColor;
  card: { color: CardColor; suit: string } | null;
  won: boolean | null;
};

type S = {
  grid: Sym[][];
  target: Sym[][];
  spinId: number;
  stopAt: number[];
  landMs: number;
  anticipate: boolean[];
  held: boolean[];
  expanding: number[];
  /** Penthouse Spins: wilds that stay on the reels until the last free spin. */
  sticky: Sticky | null;
  /** Wilds that just locked (for their animation). */
  stickyNew: Sticky | null;
  /** Chrysonyx Gold: multiplier shown on each wild cell. */
  mults: number[][] | null;
  /** Pharaoh's free spins: the expanding symbol, and the reels it fills now. */
  book: Paying | null;
  bookReels: number[];
  /** Royal Bells: the bell bonus in progress. */
  bells: { board: BellBoard; added: number[]; left: number; spinning: boolean; stopped: number; total: number | null; mult: number; boost: boolean } | null;
  /** Royal Bells: the value shown on each bell of the reels (base game). */
  bellVals: BellBoard | null;
  winBanner: { label: string; amount: number; tier: Tier } | null;
  pools: Pools;
  vault: VaultState | null;
  gamble: GambleState | null;
  confirmBuy: boolean;
  spinning: boolean[];
  cells: boolean[][];
  lineWins: LineWin[];
  betIdx: number;
  busy: boolean;
  turbo: boolean;
  message: string;
  lastWin: number;
  autoLeft: number;
  fs: FreeSpins | null;
  bonusResult: { win: number; spins: number; label: string; bet: number; retriggers: number; best: number; bought: boolean } | null;
  autoStopBonus: boolean;
  autoStopBig: boolean;
  banner: string | null;
  celebrate: number;
  stats: SlotStats;
  history: number[];
  collectionRewardOpen: boolean;
};

const KEY = "royalace:slots";
const EMPTY_STATS: SlotStats = { spins: 0, wagered: 0, won: 0, biggest: 0, freeSpinRounds: 0, vaults: 0, jackpotWins: 0 };
const emptyCells = () => Array.from({ length: REELS }, () => Array<boolean>(ROWS).fill(false));
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const INITIAL: S = {
  // The first screen: no scatter, so it fits every machine (Royal Bells has none).
  grid: STRIPS.map((strip) => Array.from({ length: ROWS }, (_, r): Sym => (strip[r] === "scatter" ? "seven" : strip[r]))),
  target: STRIPS.map((strip) => Array.from({ length: ROWS }, (_, r): Sym => (strip[r] === "scatter" ? "seven" : strip[r]))),
  spinId: 0,
  stopAt: Array(REELS).fill(0),
  landMs: 560,
  anticipate: Array(REELS).fill(false),
  held: Array(REELS).fill(false),
  expanding: [],
  sticky: null,
  stickyNew: null,
  mults: null,
  book: null,
  bookReels: [],
  bells: null,
  bellVals: null,
  winBanner: null,
  pools: freshPools(),
  vault: null,
  gamble: null,
  confirmBuy: false,
  spinning: Array(REELS).fill(false),
  cells: emptyCells(),
  lineWins: [],
  betIdx: 1,
  busy: false,
  turbo: false,
  message: "Choose your bet and spin.",
  lastWin: 0,
  autoLeft: 0,
  fs: null,
  bonusResult: null,
  banner: null,
  celebrate: 0,
  stats: EMPTY_STATS,
  history: [],
  collectionRewardOpen: false,
  autoStopBonus: true,
  autoStopBig: true,
};

/** Croupier-style lines so the strip doesn't repeat the same sentence. */
const LINES = {
  idle: ["No win this time. Spin again!", "The reels keep their secrets… for now.", "Close one. The next spin could be it.", "Nothing this round. Fortune favours the bold.", "Quiet reels. The next one could pay."],
  luck: ["Good luck…", "Here we go…", "Reels are rolling…", "Fortune, show your hand…"],
  win: ["Winner! ◈ {n}", "Nice hit: ◈ {n}", "The house pays ◈ {n}", "Cash on the reels: ◈ {n}"],
};
const line = (k: keyof typeof LINES, n?: string) => {
  const l = LINES[k];
  return l[Math.floor(Math.random() * l.length)].replace("{n}", n ?? "");
};

const DEFAULT_LABELS: SlotLabels = { big: "BIG WIN", mega: "MEGA WIN", epic: "EPIC WIN", freeSpins: "FREE SPINS" };
function debugFlag(v: string) {
  try {
    return localStorage.getItem("royalace:debug") === v;
  } catch {}
  return false;
}
function debugVault() {
  try {
    return localStorage.getItem("royalace:debug") === "vault";
  } catch {}
  return false;
}

const tierOf = (ratio: number): Tier => (ratio >= 100 ? "epic" : ratio >= 50 ? "mega" : ratio >= 20 ? "big" : "");
const fmt = (n: number) => n.toLocaleString("en-US");

export function useSlots(
  active: boolean,
  labels: SlotLabels = DEFAULT_LABELS,
  gambleScreen = false,
  machineId: MachineId = "miami",
) {
  const machineRef = useRef(MACHINES[machineId]);
  machineRef.current = MACHINES[machineId];
  const idRef = useRef(machineId);
  idRef.current = machineId;
  const fsState = useRef<FsState | null>(null);
  const labelsRef = useRef(labels);
  labelsRef.current = labels;
  const ref = useRef<S>(INITIAL);
  const [s, setS] = useState<S>(INITIAL);
  const [hydrated, setHydrated] = useState(false);
  const stopRef = useRef(false);
  const gambleResolving = useRef(false);
  const bonusDone = useRef<(() => void) | null>(null);
  const collectionChoice = useRef<
  ((kind: "spins" | "chips") => void) | null
>(null);

function bonusContinue() {
  const resolve = bonusDone.current;
  if (!resolve) return;

  bonusDone.current = null;
  set({ bonusResult: null });
  resolve();
}
  const balance = useBalance();
  // A duel plays at its own bet: show it as soon as the duel starts.
  const duelBet = useDuel().active?.bet ?? 0;
  useEffect(() => {
    const di = duelBet ? BET_LEVELS.indexOf(duelBet) : -1;
    if (di >= 0 && di !== ref.current.betIdx && !ref.current.busy) set({ betIdx: di });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duelBet, hydrated]);

  const set = (patch: Partial<S>) => {
    ref.current = { ...ref.current, ...patch };
    setS(ref.current);
  };
  const speed = () => (ref.current.turbo ? 0.5 : 1);

  useEffect(() => {
    wallet.hydrate();
    collectionStore.hydrate();

    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        set({
          stats: { ...EMPTY_STATS, ...d.stats },
          betIdx: Math.min(Math.max(0, d.betIdx ?? 1), BET_LEVELS.length - 1),
          turbo: !!d.turbo,
          autoStopBonus: d.autoStopBonus ?? true,
          autoStopBig: d.autoStopBig ?? true,
          pools: sanitizePools(d.pools),
        });
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ stats: s.stats, betIdx: s.betIdx, turbo: s.turbo, pools: s.pools, autoStopBonus: s.autoStopBonus, autoStopBig: s.autoStopBig }));
    } catch {}
  }, [hydrated, s.stats, s.betIdx, s.turbo, s.pools, s.autoStopBonus, s.autoStopBig]);

  const bet = BET_LEVELS[s.betIdx];

  /** One Penthouse Spin: the wilds that land stay where they are. */
  async function runStickySpin() {
    const b = BET_LEVELS[ref.current.betIdx];
    const m = machineRef.current;
    if (!fsState.current) fsState.current = freshFs(m, duelRandom);
    const before = fsState.current.sticky;
    const st = freeSpin(duelRandom, b, FS_MULT, fsState.current, m);
    fsState.current = st.state;
    const held = before.map((col) => col.every(Boolean));
    const { stopAt, anticipate, landMs } = reelTimings(st.raw, ref.current.turbo, held);
    set({
      target: st.raw.map((col, k) => (held[k] ? ref.current.grid[k] : col)),
      spinId: ref.current.spinId + 1,
      stopAt,
      landMs,
      anticipate,
      held,
      expanding: [],
      stickyNew: null,
      bookReels: [],
      spinning: held.map((h) => !h),
      cells: emptyCells(),
      lineWins: [],
      winBanner: null,
      lastWin: 0,
      message: "Free spin…",
    });
    sfx.spin();
    const t0 = performance.now();
    let scatters = 0;
    for (let k = 0; k < REELS; k++) {
      if (held[k]) continue;
      if (anticipate[k] && !anticipate[k - 1]) sfx.tension();
      await sleep(Math.max(0, stopAt[k] - (performance.now() - t0)));
      set({
        grid: ref.current.grid.map((col, r) => (r === k ? st.raw[k] : col)),
        spinning: ref.current.spinning.map((v, r) => (r === k ? false : v)),
      });
      sfx.reelStop();
      if (st.landed.some(([r]) => r === k)) sfx.wildLand();
      const sc = st.raw[k].filter((x, row) => x === "scatter" && !before[k][row]).length;
      if (sc > 0) {
        scatters += sc;
        sfx.scatterLand(scatters);
      }
      if (!duel.active()) collectionStore.addCrowns(b, sc);
    }
    await sleep(220 * speed());
    // The new wilds count on this very spin: their wins show while they lock
    // in place (and they stay for the rest of the free spins).
    const total = st.total;
    const patch: Partial<S> = m.mults ? { mults: st.state.mults } : {};
    // Pharaoh's tomb spins: the Pharaoh fills his reel first…
    if (st.wildReels?.length) {
      track("wildExpand");
      sfx.wildExpand();
      haptic(HAPTIC.big);
      set({ expanding: st.wildReels, grid: st.grid, message: "THE PHARAOH EXPANDS!" });
      await sleep(650 * speed());
      set({ expanding: [] });
    }
    // …then the symbol fills its reels before the win shows.
    if (st.bookReels.length) {
      sfx.wildExpand();
      haptic(HAPTIC.big);
      set({ bookReels: st.bookReels, message: "EXPANDING SYMBOL!" });
      await sleep(750 * speed());
    }
    if (st.landed.length > 0) {
      const fresh = noSticky();
      for (const [r, row] of st.landed) fresh[r][row] = true;
      track("wildExpand");
      sfx.wildExpand();
      haptic(HAPTIC.big);
      Object.assign(patch, { sticky: st.sticky, stickyNew: fresh });
    }
    const label = st.landed.length > 1 ? `${st.landed.length} sticky wilds!` : st.landed.length ? "Sticky wild!" : st.bookReels.length ? "Expanding symbol!" : st.wildReels?.length ? "The Pharaoh expands!" : "";
    if (total > 0) {
      wallet.add(total);
      const ratio = total / b;
      const fs = ref.current.fs;
      // The bonus total moves with the win (the WIN meter shows it).
      set({ ...patch, ...(fs ? { fs: { ...fs, win: fs.win + total } } : {}), cells: st.cells, lineWins: st.lineWins, lastWin: total, message: label ? `${label} · +◈ ${fmt(total)}` : `You won ◈ ${fmt(total)}` });
      if (ratio >= 20) sfx.bigWin();
      else sfx.win();
      haptic(ratio >= 20 ? HAPTIC.big : HAPTIC.win);
    } else if (label) set({ ...patch, message: label });
    else if (patch.mults) set(patch);
    if (st.landed.length > 0) await sleep(700 * speed());
    else if (st.bookReels.length && total > 0) await sleep(600 * speed());
    return { total, scatters: st.scatters, freeSpins: st.freeSpins, bells: 0, raw: st.raw, bellVals: null };
  }

  async function runSpin(free: boolean, mult: number) {
    if (free) return runStickySpin();
    const b = BET_LEVELS[ref.current.betIdx];
    if (!free) {
      wallet.add(-b);
      // In a duel the jackpots pay their seed values (the same for both players).
      if (!duel.active()) set({ pools: growPools(foldLive(ref.current.pools)) });
    }
    const steps = playSequence(duelRandom, b, mult, machineRef.current);
    let spinTotal = 0;

    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      const respin = i > 0;
      if (respin) {
  // Pause longue si le tour précédent (wild) a donné un gain, courte sinon
  const prevWin = steps[i - 1].total > 0;
  await sleep((prevWin ? 1300 : 400) * speed());

  track("respin");
  sfx.respin();
  set({ message: `Re-spin ${i}!` });
}
      const { stopAt, anticipate, landMs } = reelTimings(st.raw, ref.current.turbo, st.held, respin);
      set({
        target: st.raw,
        spinId: ref.current.spinId + 1,
        stopAt,
        landMs,
        anticipate,
        held: st.held,
        expanding: [],
        mults: null,
        ...(respin ? {} : { bellVals: st.bellVals ?? null }),
        spinning: st.held.map((h) => !h),
        cells: emptyCells(),
        lineWins: [],
        winBanner: null, 
        ...(respin ? {} : { lastWin: 0 }),
        message: respin ? `Re-spin ${i}!` : free ? "Free spin…" : line("luck"),
      });
      sfx.spin();

      const t0 = performance.now();
      let scatters = 0;
      for (let k = 0; k < REELS; k++) {
        if (st.held[k]) continue;
        if (anticipate[k] && !anticipate[k - 1]) sfx.tension();
        await sleep(Math.max(0, stopAt[k] - (performance.now() - t0)));
        set({
          grid: ref.current.grid.map((col, r) => (r === k ? st.raw[k] : col)),
          spinning: ref.current.spinning.map((v, r) => (r === k ? false : v)),
        });
        sfx.reelStop();
        if (st.raw[k].includes("wild")) sfx.wildLand();
        const sc = st.raw[k].filter((x) => x === "scatter").length;
        if (sc > 0) {
          scatters += sc;
          sfx.scatterLand(scatters);
        }
        // Royal Bells has no crown collection (its star only pays).
        if (!machineRef.current.link && !duel.active()) collectionStore.addCrowns(b, sc);
      }
      await sleep(250 * speed());
      // Chrysonyx Gold: the multiplier of each wild shows once the reels stop.
      if (st.mults && st.raw.some((col) => col.includes("wild"))) {
        const top = Math.max(...st.raw.flatMap((col, k) => col.map((x, row) => (x === "wild" ? st.mults![k][row] : 1))));
        set({ mults: st.mults, message: `Golden wild ×${top}!` });
        haptic(HAPTIC.tick);
        await sleep(350 * speed());
      }

      if (st.expanded.length > 0) {
  // Pause pour bien voir le wild avant qu'il s'étende
  await sleep(300 * speed());

  track("wildExpand");
  sfx.wildExpand();
  haptic(HAPTIC.big);
  set({ expanding: st.expanded, message: "WILD EXPANDS!" });

  // Laisse l'animation d'extension (600 ms) se terminer
  await sleep(600 * speed());

  // Le rouleau est maintenant rempli de wilds
  set({ grid: st.grid });

  // Pause pour admirer le rouleau complet avant le respin
  await sleep(450 * speed());

  set({ expanding: [] });
}

      if (st.total > 0) {
  wallet.add(st.total);
  // No flying chips: the WIN / CREDIT jewels pop and glow on their own.

  spinTotal += st.total;
  const ratio = st.total / b;
  set({ cells: st.cells, lineWins: st.lineWins, lastWin: spinTotal, message: `You won ◈ ${fmt(spinTotal)}` });
  if (ratio >= 20) sfx.bigWin();
  else sfx.win();
  haptic(ratio >= 20 ? HAPTIC.big : HAPTIC.win);
}
    }
    return { total: spinTotal, scatters: steps[0].scatters, freeSpins: steps[0].freeSpins, bells: steps[0].bells ?? 0, raw: steps[0].raw, bellVals: steps[0].bellVals ?? null };
  }

  async function runFreeSpins(initial: number, bought = false) {
    sfx.freeSpins();
    set({
      banner: `${initial} ${labelsRef.current.freeSpins}!`,
      fs: { left: initial, played: 0, total: initial, win: 0 },
      sticky: machineRef.current.fs === "sticky" ? noSticky() : null,
      stickyNew: null,
      mults: null,
      bookReels: [],
      book: null,
      message: machineRef.current.fs === "expand" ? "One symbol expands on every free spin" : machineRef.current.mults ? "Every wild stays as a ×2 until the last spin" : "Sticky wilds: every wild stays until the last spin",
    });
    fsState.current = freshFs(machineRef.current, duelRandom);
    if (fsState.current.book) {
      // The Pharaoh picks the symbol for the whole bonus.
      await sleep(1100 * speed());
      set({ banner: null });
      await sleep(150);
      set({ book: fsState.current.book, banner: "EXPANDING SYMBOL" });
      sfx.wildExpand();
      await sleep(1500 * speed());
    }
    await sleep(1900 * speed());
    set({ banner: null });

    let left = initial;
    let granted = initial;
    let used = 0;
    let fsWin = 0;
    let retriggers = 0;
    let best = 0;
    while (left > 0) {
      left--;
      used++;
      set({ fs: { left, played: used, total: granted, win: fsWin } });
      const r = await runSpin(true, FS_MULT);
      fsWin += r.total;
      best = Math.max(best, r.total);

      const add = retriggerSpins(r.scatters, used, left);
      if (add > 0) {
        retriggers++;
        left += add;
        granted += add;
        sfx.freeSpins();
        set({ banner: `+${add} ${labelsRef.current.freeSpins}!` });
        await sleep(1500 * speed());
        set({ banner: null });
      }
      set({ fs: { left, played: used, total: granted, win: fsWin } });
    }
    await new Promise<void>((resolve) => {
  bonusDone.current = resolve;

  slotBonuses.add({ at: Date.now(), win: fsWin, spins: used, bet: BET_LEVELS[ref.current.betIdx], retriggers, best, bought });
  fsState.current = null;
  set({
    fs: null,
    sticky: null,
    stickyNew: null,
    mults: null,
    book: null,
    bookReels: [],
    bonusResult: {
      win: fsWin,
      spins: used,
      label: labelsRef.current.freeSpins,
      bet: BET_LEVELS[ref.current.betIdx],
      retriggers,
      best,
      bought,
    },
    message: `Bonus complete: ◈ ${fmt(fsWin)}`,
  });
});

return fsWin;
  }

  /** Royal Bells: the bells stay, 3 respins, each new bell resets them. */
  async function runBells(b: number, start: BellBoard) {
    const sp = speed();
    sfx.freeSpins();
    music.duck(2500);
    haptic(HAPTIC.big);
    const boost = start.some((x) => x?.boost);
    const multOf = (board: BellBoard) => bellMult(board.filter(Boolean).length, boost);
    set({ banner: "BELL BONUS", lineWins: [], cells: emptyCells(), bells: { board: start, added: [], left: BELL_RESPINS, spinning: false, stopped: REELS, total: null, mult: multOf(start), boost } });
    await sleep(1700 * sp);
    set({ banner: null, message: boost ? `Slot Reels · ×2 from ${BELL_X3_AT} bells, ×4 on a full screen` : `${start.filter(Boolean).length} bells · ${BELL_RESPINS} respins` });
    await sleep(900 * sp);
    const steps = playBells(Math.random, start);
    for (const st of steps) {
      // The empty cells spin, then stop reel by reel, left to right.
      set({ bells: { ...ref.current.bells!, spinning: true, stopped: -1, added: [] } });
      sfx.spin();
      await sleep(520 * sp);
      const prev = ref.current.bells!.board;
      for (let r = 0; r < REELS; r++) {
        const board = prev.map((x, i) => (Math.floor(i / ROWS) <= r ? st.board[i] : x));
        const added = st.added.filter((i) => Math.floor(i / ROWS) <= r);
        const landed = st.added.some((i) => Math.floor(i / ROWS) === r);
        set({ bells: { ...ref.current.bells!, board, added, stopped: r, spinning: r < REELS - 1, mult: multOf(board) } });
        if (landed) {
          sfx.wildLand();
          haptic(HAPTIC.tick);
        } else sfx.reelStop();
        await sleep((landed ? 260 : 140) * sp);
      }
      const count = st.board.filter(Boolean).length;
      const before = ref.current.bells!.mult;
      const mult = multOf(st.board);
      set({ bells: { board: st.board, added: st.added, left: st.left, spinning: false, stopped: REELS, total: null, mult, boost } });
      if (st.added.length) {
        haptic(HAPTIC.win);
        set({ message: count >= CELLS ? `Full screen · every value ×${mult}!` : mult > 1 && before === 1 ? `${count} bells · every value ×${mult}!` : `${count} bells · respins back to ${BELL_RESPINS}` });
        await sleep(650 * sp);
      } else {
        set({ message: st.left ? `${st.left} respin${st.left > 1 ? "s" : ""} left` : "Last respin…" });
        await sleep(300 * sp);
      }
    }
    // The bells are counted: values, jackpots (the progressive pools) and the Grand.
    const board = steps.length ? steps[steps.length - 1].board : start;
    const inDuel = !!duel.active();
    let pools = inDuel ? freshPools() : foldLive(ref.current.pools);
    const pay = bellPay(board, pools);
    const amount = Math.round(pay.total * b);
    const wins: { tier: JackpotTier; amount: number }[] = [];
    for (const j of pay.jps) {
      wins.push({ tier: j, amount: Math.round(pools[j] * b) });
      pools = resetPool(pools, j);
    }
    if (pay.grands && !pay.grandWon) {
      set({ message: `${pay.grands}/3 Grand bells · they pay their value` });
      await sleep(1100 * sp);
    }
    set({ ...(inDuel ? {} : { pools }), bells: { ...ref.current.bells!, total: amount, mult: pay.mult }, message: pay.grandWon ? "GRAND JACKPOT!" : pay.full ? `Full screen · ×${pay.mult} · ◈ ${fmt(amount)}` : `Bell bonus · ◈ ${fmt(amount)}` });
    sfx.bigWin();
    await sleep(1600 * sp);
    wallet.add(amount);
    set({ bells: null });
    return { total: amount, wins };
  }

  const vaultDone = useRef<(() => void) | null>(null);
  async function runVault(b: number) {
    sfx.vault();
    music.duck(2500);
    set({ banner: "VAULT BONUS!" });
    await sleep(1700 * speed());
    set({ banner: null, vault: { prizes: drawVault(duelRandom), picks: [], done: false, bet: b, pools: duel.active() ? freshPools() : ref.current.pools } });
    await new Promise<void>((resolve) => {
      vaultDone.current = resolve;
    });
    const v = ref.current.vault!;
    const res = settleVault(v.prizes, v.picks, v.pools, b);
    let pools = ref.current.pools;
    const wins: { tier: JackpotTier; amount: number }[] = [];
    res.items.forEach((it) => {
      if (it.prize.kind === "jackpot") {
        wins.push({ tier: it.prize.tier, amount: it.value });
        pools = resetPool(pools, it.prize.tier);
      }
    });
    wallet.add(res.total);
    set(duel.active() ? { vault: null } : { vault: null, pools });
    return { total: res.total, wins };
  }
  function vaultPick(i: number) {
    const v = ref.current.vault;
    if (!v || v.done || v.picks.includes(i) || v.picks.length >= VAULT_PICKS) return;
    const picks = [...v.picks, i];
    sfx.caseOpen();
    haptic(HAPTIC.tick);
    set({ vault: { ...v, picks, done: picks.length >= VAULT_PICKS } });
  }
  function vaultCollect() {
    if (ref.current.vault?.done) vaultDone.current?.();
  }

  const JP_TIER: Record<JackpotTier, Tier> = { mini: "big", minor: "mega", major: "epic", kingpin: "epic" };

  async function oneRound() {
    const b = BET_LEVELS[ref.current.betIdx];
    const base = await runSpin(false, 1);
    let total = base.total;
    let triggered = base.freeSpins > 0;
    let bonusRounds = triggered ? 1 : 0;
    let vaultHit = false;
    let jackpots: { tier: JackpotTier; amount: number }[] = [];

    if (debugVault() || duelRandom() < VAULT_TRIGGER) {
  vaultHit = true;
  const v = await runVault(b);
  total += v.total;
  jackpots = v.wins;
  winHistory.record({ game: "slots", kind: "vault", amount: v.total });
}

if (triggered) total += await runFreeSpins(base.freeSpins);

const forceBoost = debugFlag("boost");
const forceBells = debugFlag("bells") || forceBoost;
if (machineRef.current.link && (base.bells >= BELL_TRIGGER || forceBells)) {
  triggered = true;
  bonusRounds += 1;
  let start = base.bellVals ?? startBoard(base.raw, duelRandom);
  if (forceBells) {
    const extra = boughtBoard(Math.random, 5);
    start = start.map((x, i) => x ?? extra[i]);
    if (forceBoost && !start.some((x) => x?.boost)) {
      const i = start.findIndex(Boolean);
      start[i] = { v: BOOST_VALUE, boost: true };
    }
  }
  const r = await runBells(b, start);
  total += r.total;
  jackpots = [...jackpots, ...r.wins];
}

if (!duel.active() && collectionStore.isReady(b)) {
  const choice = await new Promise<"spins" | "chips">((resolve) => {
    collectionChoice.current = resolve;
    set({ collectionRewardOpen: true });
  });

  if (choice === "spins") {
    const spins = collectionStore.claimFreeSpins(b);

    if (spins > 0) {
      triggered = true;
      bonusRounds += 1;
      total += await runFreeSpins(spins);
    }
  } else {
    const chips = collectionStore.claimChips(b);

    set({
      message: `Crown reward: ◈ ${fmt(chips)} added!`,
    });
    sfx.win();
  }
}

    const ratio = total / b;
    const tier = tierOf(ratio);
    const st = ref.current.stats;
    set({
      stats: {
        spins: st.spins + 1,
        wagered: st.wagered + b,
        won: st.won + total,
        biggest: Math.max(st.biggest, total),
        freeSpinRounds: st.freeSpinRounds + bonusRounds,
        vaults: st.vaults + (vaultHit ? 1 : 0),
        jackpotWins: st.jackpotWins + jackpots.length,
      },
      history: [...ref.current.history, ratio].slice(-14),
      lastWin: total,
      message: total > 0 ? line("win", fmt(total)) : line("idle"),
    });

    sessionStore.recordSlots(b, total - b);
    duel.onSpin(idRef.current, b, total);

    track("spin");
    if (total > 0) track("slotWin");
    if (ratio >= 20) {
      track("bigWin");
      winHistory.record({ game: "slots", kind: "bigWin", amount: total });
    }
    if (triggered) track("bonus");
    if (vaultHit) track("vault");
    track("jackpot", jackpots.length);
    for (const jackpot of jackpots) {
      winHistory.record({ game: "slots", kind: "jackpot", amount: jackpot.amount });
    }
    {
      const game = SKINS[idRef.current]?.title ?? "Chrysonyx slots";
      const top = [...jackpots].sort((a, c) => c.amount - a.amount)[0];
      if (top) brag({ game, amount: Math.max(total, top.amount), mult: ratio, jackpot: JACKPOTS[top.tier].label });
      else if (ratio >= 20) brag({ game, amount: total, mult: ratio });
    }

    if (jackpots.length > 0) {
      for (const j of jackpots) {
        sfx.jackpot();
        sfx.coin(20);
        music.duck(5200);
        haptic(HAPTIC.epic);
        set({ winBanner: { label: `${JACKPOTS[j.tier].label} JACKPOT`, amount: j.amount, tier: JP_TIER[j.tier] }, celebrate: Date.now() });
        window.setTimeout(() => {
  if (ref.current.winBanner?.label.includes(JACKPOTS[j.tier].label)) {
    set({ winBanner: null });
  }
}, 5400 * speed());
      }
    } else if (tier) {
  sfx.bigWin();
  sfx.coin(tier === "epic" ? 14 : 8);
  music.duck(2200);
  haptic(HAPTIC.epic);
  set({
    winBanner: { label: labelsRef.current[tier], amount: total, tier },
    celebrate: Date.now(),
  });

  window.setTimeout(() => {
    if (ref.current.winBanner?.tier === tier) {
      set({ winBanner: null });
    }
  }, (tier === "epic" ? 2600 : 1800) * speed());
}
    return { total, triggered, vault: vaultHit, ratio, jackpots };
  }

  async function play(count = 1) {
    if (
  !active ||
  ref.current.busy ||
  gambleScreen ||
  gambleResolving.current
) {
  return;
}
    // A duel: its machine and bet only, and no more than its spins.
    const dl = duel.active();
    if (dl) {
      if (dl.machine !== idRef.current) return;
      const left = duel.left();
      if (left <= 0) return set({ message: "Duel finished: send your result." });
      const di = BET_LEVELS.indexOf(dl.bet);
      if (di >= 0 && di !== ref.current.betIdx) set({ betIdx: di });
      count = Math.min(count, left);
    }
    stopRef.current = false;
    set({ busy: true, autoLeft: count > 1 ? count : 0, celebrate: 0, banner: null, gamble: null, confirmBuy: false });
    wallet.setLocked(true);
    sfx.lever();

    const b0 = BET_LEVELS[ref.current.betIdx];
    await runAutoSpins(
      count,
      async () => {
        const r = await oneRound();
        const link = !!machineRef.current.link;
        if (count === 1 && canGamble(r.total, b0, r.triggered || r.vault, link ? BELLS_GAMBLE.maxMult : undefined)) {
          set({ gamble: { amount: r.total, rounds: 0, max: link ? BELLS_GAMBLE.rounds : GAMBLE_MAX_ROUNDS, phase: "choose", card: null, won: null } });
        }
        const c = ref.current;
        return { stop: (c.autoStopBonus && (r.triggered || r.vault)) || (c.autoStopBig && r.ratio >= 20) };
      },
      {
        shouldStop: () => stopRef.current,
        canAfford: () => wallet.getBalance() >= BET_LEVELS[ref.current.betIdx],
        onInsufficientFunds: () => set({ message: "Not enough chips for this bet. Lower it or refill." }),
        onProgress: (remaining) => set({ autoLeft: remaining > 0 ? remaining : 0 }),
        pause: () => sleep(180 * speed()),
      },
    );

    wallet.setLocked(false);
    set({ busy: false, autoLeft: 0 });
  }

  async function gambleChoose(guess: CardColor) {
    const g = ref.current.gamble;

if (
  !active ||
  !gambleScreen ||
  !g ||
  g.phase !== "choose" ||
  ref.current.busy ||
  gambleResolving.current
) {
  return;
}

gambleResolving.current = true;

try {
    set({ gamble: { ...g, phase: "flip", guess } });
    sfx.card();
    await sleep(900 * speed());
    const draw = drawGambleCard(duelRandom, guess);
    const st = ref.current.stats;
    const card = { color: draw.color, suit: draw.suit };
    if (draw.won) {
      track("gambleWin");
      wallet.add(g.amount);
      sessionStore.recordSlotAdjustment(g.amount);
      duel.onGamble(g.amount);
      const rounds = g.rounds + 1;
      const amount = g.amount * 2;
      sfx.win();
      haptic(HAPTIC.win);
      set({
        gamble: { amount, rounds, max: g.max, phase: "result", card, won: true, guess },
        lastWin: amount,
        message: `Doubled! ◈ ${fmt(amount)}`,
        stats: { ...st, won: st.won + g.amount, biggest: Math.max(st.biggest, amount) },
      });
      await sleep(1600 * speed());
      if (rounds < (g.max ?? GAMBLE_MAX_ROUNDS)) {
        set({ gamble: { amount, rounds, max: g.max, phase: "choose", card, won: true, guess } });
      }
    } else {
      const lost = Math.min(g.amount, wallet.getBalance());
      wallet.add(-lost);
      sessionStore.recordSlotAdjustment(-lost);
      duel.onGamble(-lost);
      sfx.lose();
      set({
        gamble: { amount: 0, rounds: g.rounds + 1, phase: "result", card, won: false, guess },
        lastWin: 0,
        message: "Wrong color. The win is lost.",
        stats: { ...st, won: st.won - lost },
      });
    }
  } finally {
    gambleResolving.current = false;
  }
} 
  const gambleCollect = () => {
  if (gambleResolving.current) return;

  set({ gamble: null });
};

  const gamblePanelOpen = gambleScreen && s.gamble !== null;

useEffect(() => {
  if (!active) return;

  wallet.setLocked(s.busy || gamblePanelOpen);
}, [active, s.busy, gamblePanelOpen]);

useEffect(() => {
  if (
    !active &&
    !ref.current.busy &&
    ref.current.gamble !== null
  ) {
    set({ gamble: null });
  }
}, [active]);

  const bonusPrice = (MACHINES[machineId].link ? BELL_BUY_MULT : BONUS_PRICE_MULT) * bet;
  async function runBuy(price: number) {
    const b = BET_LEVELS[ref.current.betIdx];
    set({ confirmBuy: false, gamble: null, busy: true, celebrate: 0, banner: null });
    wallet.setLocked(true);
    wallet.add(-price);
    sfx.lever();
    let win: number;
    if (machineRef.current.link) {
      const r = await runBells(b, boughtBoard(Math.random));
      win = r.total;
      for (const w of r.wins) winHistory.record({ game: "slots", kind: "jackpot", amount: w.amount });
      track("jackpot", r.wins.length);
    } else win = await runFreeSpins(FS_AWARD[3], true);
    sessionStore.recordSlots(price, win - price);
    track("bonus");
    const r = win / price;
    const tier: Tier = r >= 6 ? "epic" : r >= 3 ? "mega" : r >= 1.5 ? "big" : "";
    const st = ref.current.stats;
    set({
      stats: {
        ...st,
        spins: st.spins + 1,
        wagered: st.wagered + price,
        won: st.won + win,
        biggest: Math.max(st.biggest, win),
        freeSpinRounds: st.freeSpinRounds + 1,
      },
      history: [...ref.current.history, win / b].slice(-14),
      lastWin: win,
      message: win > 0 ? `Bonus paid ◈ ${fmt(win)}` : "The bonus paid nothing this time.",
    });
    if (tier) {
      sfx.bigWin();
      sfx.coin(tier === "epic" ? 14 : 8);
      music.duck(3400);
      haptic(HAPTIC.epic);
      set({ winBanner: { label: labelsRef.current[tier], amount: win, tier }, celebrate: Date.now() });
      await sleep((tier === "epic" ? 4600 : 3400) * speed());
      set({ winBanner: null });
    }
    wallet.setLocked(false);
    set({ busy: false });
  }
  function buyBonus(direct = false) {
    const c = ref.current;
    if (duel.active()) return;
    if (c.busy || c.fs || wallet.getBalance() < bonusPrice) return;
    if (direct) {
      void runBuy(bonusPrice);
      return;
    }
    if (!c.confirmBuy) {
      set({ confirmBuy: true });
      window.setTimeout(() => set({ confirmBuy: false }), 4000);
      return;
    }
    void runBuy(bonusPrice);
  }

  const stopAuto = () => {
    stopRef.current = true;
    set({ autoLeft: 0 });
  };

  function setBetIdx(i: number) {
    if (ref.current.busy || duel.active()) return;
    const next = Math.min(BET_LEVELS.length - 1, Math.max(0, i));
    if (next === ref.current.betIdx) return;
    set({ betIdx: next, confirmBuy: false });
    sfx.chip();
  }
  const changeBet = (delta: number) => setBetIdx(ref.current.betIdx + delta);
  function maxBet() {
    const b = wallet.getBalance();
    let idx = 0;
    BET_LEVELS.forEach((v, i) => {
      if (v <= b) idx = i;
    });
    setBetIdx(idx);
  }
  const toggleTurbo = () => set({ turbo: !ref.current.turbo });
  const setAutoStops = (patch: { autoStopBonus?: boolean; autoStopBig?: boolean }) => set(patch);
  function refill() {
    if (ref.current.busy || wallet.getBalance() >= BET_LEVELS[0]) return;
    wallet.add(1000);
    sfx.win();
    set({ message: "Refill: ◈ 1,000 added. Good luck!" });
  }

  const actions = useRef({ play, stopAuto, changeBet, toggleTurbo });
  actions.current = { play, stopAuto, changeBet, toggleTurbo };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!active || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      // Typing fields, menus and open dialogs keep their own keys.
      if (t && t.closest("input, textarea, select, [contenteditable], [role=dialog], [role=menu]")) return;
      if (document.querySelector("[role=dialog][aria-modal=true]")) return;
      // A focused button (the Slots tab, Max bet…) must not swallow Space:
      // Space always spins. Enter keeps activating the focused button.
      const onControl = !!t?.closest("button, a, [role=tab]");
      if (onControl && e.key === "Enter") return;
      if (onControl && e.key.startsWith("Arrow") && t?.closest("[role=tablist]")) return;
      const a = actions.current;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (onControl) t?.blur();
        if (ref.current.busy) {
          if (ref.current.autoLeft > 0) a.stopAuto();
        } else a.play(1);
      } else if (e.key === "f" || e.key === "F") {
        window.dispatchEvent(new CustomEvent("royal-ace:toggle-focus"));
      } else if (e.key === "t" || e.key === "T") {
        a.toggleTurbo();
      } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        a.changeBet(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        a.changeBet(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  useEffect(() => () => wallet.setLocked(false), []);

  const bonus = s.fs !== null;
  useEffect(() => {
    if (active) music.setMode(bonus ? "bonus" : "normal");
  }, [active, bonus]);

  const lineBet = bet / (MACHINES[machineId].lines ?? PAYLINES).length;
  const collectionRewardOpen = ref.current.collectionRewardOpen;
  const canSpin = !s.busy && balance >= bet;

  function claimCollectionReward(kind: "spins" | "chips") {
  const resolve = collectionChoice.current;

  if (!resolve || !ref.current.collectionRewardOpen) return;

  collectionChoice.current = null;
  set({ collectionRewardOpen: false });
  resolve(kind);
}

  return {
  s, balance, bet, lineBet, canSpin, play, stopAuto, setBetIdx, changeBet, maxBet, toggleTurbo, setAutoStops, refill,
  bonusPrice, buyBonus, vaultPick, vaultCollect, gambleChoose, gambleCollect,
  bonusContinue,
  collectionRewardOpen,
  claimCollectionReward,
  };
}

export type SlotsGame = ReturnType<typeof useSlots>;