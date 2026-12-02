import { careerStore } from "./career";
import { track } from "./events";
import { sfx } from "./sound";
import { wallet } from "./wallet";
import type { QuickId } from "./quick";

/**
 * The money side of a quick-game round, the same for all four: take the
 * stake (and lock the game switch), then pay what comes back and report the
 * round (career, ranking, season, album, Royal Jackpot all listen to it).
 */
export const quickPlay = {
  /** Takes the stake; false when the balance is short or a round is running. */
  start(stake: number) {
    if (stake <= 0 || wallet.getLocked() || wallet.getBalance() < stake) return false;
    wallet.add(-stake);
    wallet.setLocked(true);
    sfx.chip();
    return true;
  },
  /** Pays `back` (stake included) and closes the round. `vip`: XP ×1.5 in the VIP salon. */
  settle(game: QuickId, stake: number, back: number, vip = false) {
    if (back > 0) wallet.add(back);
    wallet.setLocked(false);
    careerStore.record(game, stake, back - stake);
    const k = vip ? 1.5 : 1;
    if (stake > 0) track("quickRound", k);
    if (back > stake) {
      track("quickWin", k);
      if (back >= stake * 20) track("quickBigWin", k);
      if (back >= stake * 20) sfx.bigWin();
      else sfx.win();
    } else if (stake > 0 && back === 0) sfx.lose();
  },
  /** A free ticket: nothing staked, the prize is paid as a gift. */
  gift(game: QuickId, amount: number) {
    if (amount > 0) {
      wallet.add(amount);
      careerStore.record(game, 0, amount);
      sfx.win();
    }
  },
};
