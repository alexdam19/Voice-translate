import { HttpService, Workspace } from '@rbxts/services';

/** What the browser build gets from the page: the dev switch and somewhere to keep a save. */

/** Set the attribute IRONCRAWL_DEV on Workspace to unlock everything (see game/devFlag.ts). */
export function devFlag(): boolean {
	return Workspace.GetAttribute('IRONCRAWL_DEV') === true;
}

/** Where saves go, as text. In memory until the server gives it a DataStore. */
export interface SaveStore {
	get: (key: string) => string | undefined;
	set: (key: string, text: string) => void;
	drop: (key: string) => void;
}

const memory = new Map<string, string>();
let store: SaveStore = {
	get: (key) => memory.get(key),
	set: (key, text) => void memory.set(key, text),
	drop: (key) => void memory.delete(key),
};

export function useSaveStore(s: SaveStore): void {
	store = s;
}

export function storeSave(key: string, d: unknown): void {
	store.set(key, HttpService.JSONEncode(d));
}

export function readSave(key: string): unknown {
	const text = store.get(key);
	return text === undefined ? undefined : HttpService.JSONDecode(text);
}

export function dropSave(key: string): void {
	store.drop(key);
}
