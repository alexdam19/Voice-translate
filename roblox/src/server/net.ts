import { ReplicatedStorage } from '@rbxts/services';

/** The wires to the players' machines. */
const f = new Instance('Folder');
f.Name = 'Net';
const event = (name: string): RemoteEvent => {
	const e = new Instance('RemoteEvent');
	e.Name = name;
	e.Parent = f;
	return e;
};
/** Ten times a second: where everything is. */
export const snapE = event('Snap');
/** Shots, blasts and the like, as they happen. */
export const fxE = event('Fx');
/** Twice a second: the numbers on the dials. */
export const stateE = event('State');
/** What's aboard, when it changes. */
export const baseE = event('Base');
export const groundE = event('Ground');
/** Words: toasts, the radio, choices to make, sounds. */
export const saysE = event('Says');
/** What a player does. */
export const actE = event('Act');
export const askF = new Instance('RemoteFunction');
askF.Name = 'Ask';
askF.Parent = f;
f.Parent = ReplicatedStorage;
