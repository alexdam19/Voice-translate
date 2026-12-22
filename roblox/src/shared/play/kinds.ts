import { partBoss, PARTS } from '../sim/game/campaign';
import { ENEMIES } from '../sim/game/enemyDefs';

/** Every kind of thing that moves, numbered the same way on the server and every player's machine. */
export const KINDS: string[] = [];
const index = new Map<string, number>();

// The stronghold bosses are made the first time someone asks after them.
for (const p of PARTS) partBoss(p);
for (const [k] of pairs(ENEMIES as Record<string, object>)) KINDS.push(k);
for (const k of ['marine', 'heavy', 'drone', 'jet', 'mech', 'dragon', 'mine', 'buggy', 'minitank']) KINDS.push(`ally:${k}`);
for (const k of ['raider', 'outpost', 'rival', 'outrider', 'remote']) KINDS.push(`tank:${k}`);
for (const k of ['behemoth', 'leviathan', 'hivemother', 'stormwalker']) KINDS.push(`colossus:${k}`);
KINDS.push('weak', 'guard', 'gunship:home', 'car', 'walker:home');
KINDS.sort((a, b) => a < b);
KINDS.forEach((k, i) => index.set(k, i));

export const kindIndex = (k: string): number => index.get(k) ?? 0;

/** Building styles, numbered (unknown ones look like ruins). */
export const STYLES: string[] = ['ruin', 'gutted', 'barn', 'hall', 'raidshack', 'shack', 'shop', 'tanks', 'chimney', 'obelisk', 'silo', 'stack', 'tower'];
