import type { Gunner } from '../shared/sim/game/systems/gunner';

/** Someone aboard. */
export interface Mate {
	/** The gun they're on, and the seat they took it from (none: they're standing at it on the roof). */
	gun?: Gunner;
	seat?: Seat;
	companions: string[];
	/** When their rivet gun can fire again. */
	shotAt: number;
}

export const mates = new Map<Player, Mate>();
