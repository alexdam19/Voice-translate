import type { Built, Lod } from './kit';
import { quad, serpent } from './beasts';
import { biped } from './biped';
import { bug } from './bugs';
import { mech, rotor, treadbot, vehicle } from './machines';
import { bat, brain, crystal, elemental, maw, wraith } from './spirits';

export type { Built, Lod } from './kit';

/**
 * The Crater's creatures and machines as jointed 3D models, each with a walk (or crawl, slither, flap, roll) cycle and
 * an attack. A model is built in units of the creature's footprint radius (1 = how wide it stands), facing +X, Y up,
 * and posed by `pose(phase, attack)`: phase runs 0-1 round its gait, attack 0-1 through its blow.
 *
 * - Bipeds: the dead shuffling with their arms out, raiders and cyborgs with rifles, bare-boned skeletons, robed
 *   necromancers, hulking brutes and stone guardians, knuckle-walkers.
 * - Quadrupeds: rats, dogs and wolves, boars with tusks, spined stalkers, chrome hounds, goats, lizards, and the
 *   behemoths under their shells of plate.
 * - Bugs: beetles, spiders, scorpions with their tails up, leapers on great hind legs, spitters with a glowing sac,
 *   the brood queen with her egg sac.
 * - Serpents: worms with ring mouths, finned wyrms, leviathans, fish.
 * - Flyers: bats and dragons on beating wings, drones and gunships on spinning rotors; wraiths floating in tattered
 *   cloaks; the overmind's brain on its tentacles.
 * - Machines: buggies, bikes, trucks, war rigs and barges on turning wheels, tanks, tracked sentry bots, reverse-
 *   jointed walker mechs.
 * - Elementals: a burning core in a ring of orbiting shards, two shard fists; the Spire's crystal eye; the Devourer.
 */

export type Rig = 'biped' | 'quad' | 'bug' | 'serpent' | 'bat' | 'rotor' | 'dragon' | 'wraith' | 'vehicle' | 'mech' | 'treadbot' | 'elemental' | 'brain' | 'maw' | 'crystal';

export interface Spec {
  rig: Rig;
  body: string;
  dark: string;
  accent: string;
  glow: string;
  skin: string;
  build: 'thin' | 'normal' | 'hulk' | 'knuckle';
  head: 'human' | 'skull' | 'helmet' | 'hood' | 'visor' | 'horned' | 'mohawk' | 'crown' | 'gasmask' | 'stone';
  weapon: 'rifle' | 'blade' | 'staff' | 'axe' | 'cannon' | 'hammer' | 'claws' | 'none' | 'plasma' | 'rocket' | 'bow' | 'flamer';
  zombie: boolean;
  bones: boolean;
  robe: boolean;
  armor: 'none' | 'light' | 'heavy' | 'chrome' | 'stone' | 'fur';
  spikes: boolean;
  heads: number;
  shield: boolean;
  quad: 'dog' | 'boar' | 'beast' | 'rat' | 'goat' | 'behemoth' | 'hound' | 'lizard';
  bug: 'beetle' | 'spider' | 'scorpion' | 'leaper' | 'spitter' | 'queen' | 'crawler';
  serpent: 'worm' | 'wyrm' | 'fish' | 'eel';
  veh: 'buggy' | 'bike' | 'truck' | 'rig' | 'barge' | 'tank';
  rotor: 'drone' | 'gunship' | 'reaver';
  /** Elemental flavour: fire, frost, storm, water, sand. */
  elem: string;
  /** How many walk frames its cycle reads best in, and whether it floats (no ground contact). */
  float: boolean;
  /** One of ours: what they wear to work, and their hair. */
  kit?: 'crew' | 'soldier' | 'officer' | 'medic' | 'engineer' | 'cook' | 'scientist' | 'robot';
  hair?: string;
  cut?: 'short' | 'bun' | 'long' | 'bald' | 'beard' | 'crop';
}

export function buildRig(s: Spec, lod: Lod = 1): Built {
  switch (s.rig) {
    case 'biped': return biped(s, lod);
    case 'quad': return quad(s, lod);
    case 'bug': return bug(s, lod);
    case 'serpent': return serpent(s, lod);
    case 'bat': return bat(s, false, lod);
    case 'dragon': return bat(s, true, lod);
    case 'rotor': return rotor(s, lod);
    case 'wraith': return wraith(s, lod);
    case 'vehicle': return vehicle(s, lod);
    case 'treadbot': return treadbot(s, lod);
    case 'mech': return mech(s, lod);
    case 'elemental': return elemental(s, lod);
    case 'brain': return brain(s, lod);
    case 'maw': return maw(s, lod);
    case 'crystal': return crystal(s, lod);
  }
}
