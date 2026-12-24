# IRONCRAWL for Roblox

The browser game's world, enemies, waves, story and economy, played in 3D from inside the Titan. You walk her decks,
take the helm in the captain's cabin, man her guns and read the 2D map on the cabin's screens. Up to a whole crew can
share one Titan.

## Play it

1. `npm install`, then `npm run place`. That writes `Ironcrawl.rbxlx`.
2. Open the file in Roblox Studio (Windows or Mac) and press Play.
3. Saving: publish the place, then turn on **Game Settings > Security > Enable Studio Access to API Services** if you
   want saves to work inside Studio too. Without it the game runs, but starts afresh each time.

On a Mac, `bash roblox/studio-mac.sh` does the building and opening, connects Claude Code to Studio and starts it testing
the game there.

With Rojo, `rojo serve` syncs the same tree from `default.project.json`.

## Controls

| Where | Keys |
| --- | --- |
| Anywhere | E use, M map and course, B shipyard, P crew and companions, N next radio line, 1-4 battle cards, 6-9 pick an offer |
| On foot | WASD walk, click to fire the rivet gun |
| Helm | W/S lever, A/D steer, X stop, G gate, R overdrive, H horn, F smoke, T sand, C halon, V drill, L lights |
| On a gun | Mouse to aim, click fire, R reload, Q/E change gun, wheel zoom, Space leave |

Taking the helm swaps your view for a fixed one over the prow, with the ship's console round it and the mouse free: click
a monitor (or its arrows) for its next page, the tabs to put a big page on the glass, the lever's notches, switches and
cards. LEAVE or Space gets you out of the seat.

Touch screens get buttons for the helm and the guns. A course set on the map drives her there by herself, out through
the Mega Hangar's gate and along the roads.

## Why build

Everything you build or upgrade raises the Titan's rating. Ten ranks come with it, each bringing a crate and a
companion with an effect of its own, and later ranks let more companions out at once. Rooms appear on the decks as
they are built; upgrading the Command Bridge opens the sealed decks and raises every limit.

## How it is made

- `src/shared/sim` is generated from the browser game's `../src` by `tools/port.mjs`, with the few differences in
  `tools/patches.mjs`. Change the rules of the game there, not here.
- `src/shared/play`: layout of the Titan, ranks and companions, the wire format.
- `src/server`: runs the simulation, checks everything players ask for, builds the hull (`hull.ts`), cabin
  (`cabin.ts`) and rooms, saves.
- `src/client`: the world round the Titan, creatures, guns, screens, panels, controls. `cockpit.ts` is the helm's console and
  `paint.ts` what it's drawn with.
- The Titan stays put and the world moves past her, so walking about on board is steady at any speed.

## Checking it without Studio

- `npm test` runs the browser game's tests on the converted code, in real Luau. One, "no town found" in `world_test`,
  fails in the browser game too.
- `tools/studio.luau` is a small stand-in for Roblox that runs the server and one player; `tools/look.mjs` draws what
  it built. They catch script errors and layout mistakes. They are no substitute for playing it in Studio.

## Placeholders

Sounds are a few stock Roblox ones, and everything is built from plain parts: Roblox's own materials, no meshes, image textures or animations yet.
