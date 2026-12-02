/**
 * Friends, gifts and duels: rules shared by the browser and the server.
 */
import { MAX_RETURN } from "./board";

/** A duel: this many paid spins, same machine, same bet, same draws. */
export const DUEL_SPINS = 30;
/** Bets a duel can be played at. */
export const DUEL_BETS = [100, 1000, 10000] as const;
/** The house pays the winner this many times the duel bet (the loser keeps whatever they won). */
export const DUEL_PRIZE_MULT = 10;
/** Machines a duel can be played on. */
export const DUEL_MACHINES = ["classic", "miami", "gold", "pharaoh", "winter", "dragon", "viking", "egypt", "samurai"] as const;

/** The daily gift a friend can send (paid by the house, never taken from the sender). */
export const GIFT_AMOUNT = 2_500;
/** Most gifts a player can collect per day. */
export const GIFT_CLAIM_MAX = 20;
export const MAX_FRIENDS = 200;

/** Highest believable total for a duel (gambles included, ×2 a few times). */
export const maxDuelTotal = (bet: number, spins = DUEL_SPINS) => bet * spins * MAX_RETURN.slots;
