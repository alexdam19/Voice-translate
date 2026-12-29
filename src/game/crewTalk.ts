import type { Act } from './aboard';
import { crewName, ROLES, type CrewMember } from './crew';
import type { Game } from './game';
import { STATION } from './stations';

/** Who everyone aboard is, what they're up to, and what they say when you stop to talk. */

const rngFor = (id: number): (() => number) => {
  let s = Math.imul(id + 11, 2654435761) >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return (s >>> 8) / 16777216;
  };
};
/** A crew hand's name, always the same one. */
export const handName = (id: number, robot = false): string => (robot ? `UNIT ${String.fromCharCode(65 + (id % 26))}-${10 + (id % 89)}` : crewName(rngFor(id)));

const JOB: Record<Act, string> = {
  work: 'Shipwright', gun: 'Gunner', soldier: 'Rifleman', engine: 'Stoker', console: 'Operator', medic: 'Orderly', cook: 'Cook', weld: 'Fabricator', haul: 'Stevedore', mechanic: 'Mechanic', build: 'Builder', sleep: 'Off watch', eat: 'Off watch', idle: 'Off watch', drill: 'Driller', hose: 'Damage control', pump: 'Damage control', fix: 'Damage control', carry: 'Work crew',
};
export const jobName = (a: Act): string => JOB[a];

const DOING: Record<string, string> = {
  console: 'watching the board', helm: 'on the helm', chart: 'plotting the course', bigscreen: 'reading the big board', servers: 'nursing the computer core', switchgear: 'balancing the load', mess: 'eating', sofa: 'putting their feet up', galley: 'cooking', bar: 'having a drink', bed: 'seeing to a patient', cabinet: 'counting the medicines',
  planter: 'tending the plants', locker: 'at their locker', shelfbooks: 'looking something up', bench: 'lifting', treadmill: 'running', bag: 'working the bag', washer: 'doing the wash', workbench: 'at the bench', lathe: 'turning a shaft', forge: 'at the forge', press: 'working the press', shelves: 'checking the stores', ammo: 'loading shells', engine: 'minding the diesel', turbine: 'minding the turbine',
  reactor: 'watching the core', shieldgen: 'tuning the shield', crystal: 'talking to the crystal', boiler: 'on the boiler', pump: 'on the pumps', tank: 'checking the levels', refinery: 'running the still', drillrig: 'drilling', labtable: 'on an experiment', gunrack: 'cleaning rifles', desk: 'doing paperwork', board: 'studying the board', jukebox: 'picking a song', crates: 'shifting crates', bunk: 'asleep',
};
export function doing(at: string | undefined, act: Act | undefined, walking: boolean, carry?: string | null): string {
  if (walking) return carry ? `carrying ${carry} to a job` : act === 'hose' ? 'running to a fire' : act === 'fix' || act === 'pump' ? 'on the way to a repair' : act === 'build' ? 'off to build' : 'on the way somewhere';
  if (act === 'hose') return 'fighting a fire';
  if (act === 'fix') return 'welding up the damage';
  if (act === 'build') return 'building';
  if (at?.startsWith('veh_')) return 'working on a machine';
  return at ? DOING[at] ?? 'at work' : act === 'idle' || act === undefined ? 'passing the time' : 'at their post';
}

const AT: Record<string, string[]> = {
  console: ['Contacts on the edge of the scope. Nothing closing yet.', 'I hear the wasteland in this headset, Captain. It hums.', 'Eight hours on, eight off, and the dots never stop.'],
  helm: ['She pulls to port in soft sand. I let her.', 'A hundred metres of steel and she answers to two fingers.'],
  galley: ['It is stew. It is always stew. Today it has a carrot in it.', 'You want to know what is in the stew? No, you do not.', 'Feed them hot and they will follow you anywhere.'],
  engine: ['Hear that knock? Neither do I. That is the good news.', 'Put your hand on her. Go on. That is a heartbeat, that is.', 'She drinks like a sailor and pulls like a god.'],
  boiler: ['Mind the pipe, Captain, it bites.', 'Pressure is good. Pressure is *too* good.'],
  turbine: ['Three thousand turns a minute and you could stand a coin on her.'], reactor: ['It glows when it is happy. It also glows when it is not.', 'My teeth have stopped tingling. Is that good?'],
  bench: ['One more. Then... one more.', 'If a hulk gets up the side I want to lift it back over.'], treadmill: ['Four kilometres today! I have not gone anywhere.'], bag: ['This one is called Warlord.'],
  mess: ['Best seat aboard. Nobody shoots at it.', 'Sit down, Captain. You look like you have been outside.'], sofa: ['Off watch. Do not tell the bosun you saw me.', 'You can feel her rock, sitting here. Better than any cradle.'], bar: ['To the ones we left behind. And to the ones we ran over.', 'One drink. I am on in the morning. This is the one drink.'],
  planter: ['Tomatoes! On a tank! My mother would weep.', 'Talk to them. They like the deep voices.'], ammo: ['Kiss the shell, load the shell. Always in that order.', 'Every one of these has a name written on it. Some of the names are rude.'], workbench: ['Give me an hour and some scrap and I will give you a miracle.', 'Everything aboard was something else once. So was I.'],
  forge: ['Hotter! There, now she is listening.', 'Bring me something rare and I will make it sing.'], bed: ['Two burns, a broken rib and one who fainted at the needle.', 'Bring them back whole next time, Captain.'], board: ['All the threads go to the same place. I do not like the place.'], gunrack: ['Clean gun, clean conscience.', 'Stripped, oiled and counted. All of them.'],
  crystal: ['Shh. It is telling me about you.'], drillrig: ['Forty metres down and it is still sand.'], servers: ['It knows the way home. It just will not say.'], pump: ['If I stop, your feet get wet.'], jukebox: ['They only ever play the sad one.'], washer: ['There is always one sock left. Always.'], desk: ['Reports, Captain. Somebody has to spell "decapitated".'], tank: ['Three quarters full, and I am an optimist.'],
};
const IDLE = ['Captain on deck!', 'Quiet, isn\'t it? I hate quiet.', 'They say there is green land past the rim.', 'I was born on the road. This is the longest I have had a bed.', 'She\'s a good ship.', 'Did you see the size of the last one?', 'My brother is on Deck Seven. I have not seen him in a week.'];
const pick = (a: readonly string[], n: number): string => a[Math.abs(Math.floor(n)) % a.length];

/** What a hand says to you now; `n` counts the times you've asked. */
export function talkLine(g: Game, at: string | undefined, robot: boolean, id: number, n: number): string {
  const t = g.titan, p = g.player;
  if (robot) return pick(['BEEP. ALL CARGO ACCOUNTED FOR.', 'THIS UNIT IS CONTENT.', 'PLEASE DO NOT STAND ON THE UNIT.', 'QUERY: IS THE STEW FOOD?', 'SWEEPING. ALWAYS SWEEPING.'], id + n);
  if (t.fire.some((f) => f > 0.05)) return pick(['Fire below! Grab an extinguisher, Captain!', 'Smell that? That is us burning!'], id + n);
  if (n === 0 || (id + n) % 3 === 0) {
    if (p.hp < p.stats.maxHp * 0.35) return pick(['She is coming apart, Captain. I can hear daylight.', 'One more hit like that and we will all be walking.'], id);
    if (g.wave.phase === 'surge') return pick(['They are all over the hull! Listen to them!', 'Hold the roof! Hold the roof!'], id);
    if (t.fuel < 300) return pick(['Tanks are ringing hollow, Captain. We need fuel.', 'If we stop out here we do not start again.'], id);
    if (p.cargo.count('rations') < 1) return pick(['No supper again?', 'I dreamed about bread last night.'], id);
    if (g.weather?.phase === 'active') return pick(['Listen to that storm chew on her.', 'Glad to be on this side of the plate tonight.'], id);
  }
  return pick((at && AT[at]) || IDLE, id * 3 + n);
}

/** What one of your officers says. */
export function officerLine(g: Game, c: CrewMember, n: number): string {
  if (c.injured > 0) return 'I will live, Captain. The medic says so, and I am too tired to argue.';
  if (c.fatigue > 0.6) return 'I can hardly keep my eyes open, Captain. Let somebody spell me.';
  if (c.hunger > 0.6) return 'I would trade my rank for a hot meal.';
  if (!c.station) return pick(['Rested and ready, Captain. Give me a station.', 'I am no use sitting down here. Put me to work.'], n + c.id);
  const s = STATION[c.station], good = s.roles.includes(c.role);
  const lines: Record<string, string[]> = {
    helm: ['Steady as she goes. Say the word and I will thread her through a needle.', 'I know every bolt that rattles above eighty.'], gunnery: ['Guns are hungry, Captain. Find them something big.', 'Mark a target and the whole roof will turn on it.'], engines: ['She will give you overdrive. Just do not make a habit of it.', 'Four toroids, one prayer. That is how she flies.'], damage: ['Teams are standing by. Try not to need them.', 'I have patched the patches.'],
    sensors: ['Something large is moving out there. It knows we are here.', 'Long scope is clear. That never lasts.'], medical: ['Everyone who walked in walked out. This week.', 'You look pale. Sit down when this is over.'], galley: ['An army marches on its stomach. Ours rolls.', 'I counted the rations twice. We are fine if nobody has seconds.'], logistics: ['Everything in its place, and I know every place.', 'Bring me salvage and I will make room.'],
  };
  return (n % 4 === 3 && !good ? `${s.name} is not my trade, Captain, but I am learning.` : pick(lines[c.station], n + c.id));
}
export const officerRole = (c: CrewMember): string => ROLES[c.role]?.name ?? c.role;
