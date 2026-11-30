import { describe, expect, it } from "vitest";
import { duel, duelRandom } from "../lib/duel";
import { MACHINES, playSequence } from "../lib/slots";

const run = (seed: number) => {
  duel.start({ id: "t", opp: "o", machine: "miami", bet: 100, spins: 30, seed });
  const out = Array.from({ length: 30 }, () => playSequence(duelRandom, 100, 1, MACHINES.miami).map((s) => s.total).join("+"));
  duel.clear();
  return out.join(",");
};

describe("duels", () => {
  it("gives both players the very same draws for one seed", () => {
    expect(run(12345)).toBe(run(12345));
    expect(run(12345)).not.toBe(run(999));
  });
  it("counts only the duel machine at the duel bet, up to the duel's spins", () => {
    duel.start({ id: "t", opp: "o", machine: "classic", bet: 1000, spins: 2, seed: 1 });
    duel.onSpin("miami", 1000, 500);
    duel.onSpin("classic", 100, 500);
    duel.onSpin("classic", 1000, 700);
    duel.onGamble(700);
    duel.onSpin("classic", 1000, 0);
    duel.onSpin("classic", 1000, 9999);
    expect(duel.get().done).toBe(2);
    expect(duel.get().total).toBe(1400);
    duel.clear();
  });
});
