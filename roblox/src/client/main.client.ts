import { Players, RunService, StarterGui, SoundService } from '@rbxts/services';
import { readSnap } from '../shared/play/wire';
import * as bodies from './bodies';
import * as cockpit from './cockpit';
import * as controls from './controls';
import * as fx from './fx';
import * as guns from './guns';
import * as hud from './hud';
import { act, ask, baseE, fxE, groundE, saysE, snapE, stateE } from './net';
import * as panels from './panels';
import * as people from './people';
import * as pose from './pose';
import * as screens from './screens';
import { now, type Base, type Places, type State } from './state';
import { C } from './ui';
import * as world from './world';

/** A player's machine: draws the wasteland round the ship and works the controls. */

/* ---------------- sounds ---------------- */
/** Roblox's own stock sounds stand in for now: swap in any asset ids you like. */
const SOUND: Record<string, [string, number, number]> = {
	hit: ['rbxasset://sounds/snap.mp3', 0.15, 0.7], levelup: ['rbxasset://sounds/electronicpingshort.wav', 0.6, 0.8], finish: ['rbxasset://sounds/electronicpingshort.wav', 0.4, 1.2], chest: ['rbxasset://sounds/electronicpingshort.wav', 0.4, 1.5],
	alarm: ['rbxasset://sounds/electronicpingshort.wav', 0.5, 0.5],
};
let lastSound = 0;
function sound(name: string): void {
	const s = SOUND[name];
	if (!s || os.clock() - lastSound < 0.06) return;
	lastSound = os.clock();
	const q = new Instance('Sound');
	q.SoundId = s[0];
	q.Volume = s[1];
	q.PlaybackSpeed = s[2];
	q.PlayOnRemove = true;
	q.Parent = SoundService;
	q.Destroy();
}

/* ---------------- what the server says ---------------- */
snapE.OnClientEvent.Connect((b) => pose.push(readSnap(b as buffer)));
let caughtUp = false;
groundE.OnClientEvent.Connect((b) => world.receive(b as buffer));
fxE.OnClientEvent.Connect((l) => fx.receive(l as unknown[]));
stateE.OnClientEvent.Connect((s) => {
	now.s = s as State;
	hud.show(now.s);
	screens.state(now.s);
	cockpit.state(now.s);
});
baseE.OnClientEvent.Connect((b) => {
	now.base = b as Base;
	guns.sync(now.base.rooms);
	controls.syncGuns();
	people.sync(now.base.rooms, now.base.crew, now.base.robots);
	screens.base(now.base);
	panels.refresh();
});
saysE.OnClientEvent.Connect((what: unknown, a: unknown, b: unknown, c: unknown, d: unknown) => {
	if (what === 'toast') hud.toast(a as string, b as string);
	else if (what === 'gun') controls.onGun(a as number | undefined);
	else if (what === 'offer') hud.offer(a as hud.Offer | undefined);
	else if (what === 'sound') sound(a as string);
	else if (what === 'rank') hud.headline(`RANK ${(a as number) + 1}: ${(b as string).upper()}`, c !== '' ? `${c} joins the crew. ${d} Bring them along from the crew console.` : '');
	else if (what === 'level') {
		const all = [...(b as string[]), ...(c as string[])];
		hud.headline(`COMMANDER LEVEL ${a}`, all.size() > 0 ? `Unlocked: ${all.join(', ')}` : 'More hull, more fight.', C.cyan);
	} else if (what === 'died') hud.headline('HULL LOST', 'The Titan is being towed home. Your rooms and crew are safe.', C.red);
	else if (what === 'victory') hud.headline('VICTORY', 'The World Eater is dead. The Crater is yours to roam.', C.green);
});

task.spawn(() => {
	for (const t of [Enum.CoreGuiType.Backpack, Enum.CoreGuiType.Health]) {
		for (let i = 0; i < 10; i++) {
			const [ok] = pcall(() => StarterGui.SetCoreGuiEnabled(t, false));
			if (ok) break;
			task.wait(0.5);
		}
	}
});
screens.setCourse((x, y) => act('course', x, y));
screens.setClear(() => act('course'));
task.spawn(() => {
	screens.build();
	if (now.base) screens.base(now.base);
	screens.ready();
});
task.spawn(() => {
	for (;;) {
		now.places = ask<Places>('places') ?? now.places;
		task.wait(4);
	}
});

Players.LocalPlayer.CameraMaxZoomDistance = 40;
let mood = 0;
RunService.BindToRenderStep('Ironcrawl', Enum.RenderPriority.Camera.Value + 1, (dt: number) => {
	pose.tick(dt);
	controls.tick(dt);
	world.tick(dt);
	bodies.tick(dt, os.clock());
	guns.tick(dt);
	people.tick(dt, os.clock());
	fx.tick(dt);
	screens.tick(dt);
	cockpit.tick(dt);
	hud.tick(dt);
	mood += dt;
	if (mood > 0.2 && now.s) {
		world.mood(now.s.zi, now.s.storm === 'active', mood);
		mood = 0;
	}
});
// Asked again until the server answers: it may still be building the world.
saysE.OnClientEvent.Connect((what: unknown) => {
	if (what === 'welcome') caughtUp = true;
});
task.spawn(() => {
	while (!caughtUp) {
		act('ready');
		task.wait(2);
	}
});
