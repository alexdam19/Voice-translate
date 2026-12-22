import { ReplicatedStorage } from '@rbxts/services';

const f = ReplicatedStorage.WaitForChild('Net');
const ev = (n: string): RemoteEvent => f.WaitForChild(n) as RemoteEvent;
export const snapE = ev('Snap'), fxE = ev('Fx'), stateE = ev('State'), baseE = ev('Base'), groundE = ev('Ground'), saysE = ev('Says');
const actE = ev('Act');
const askF = f.WaitForChild('Ask') as RemoteFunction;

export const act = (name: string, a?: unknown, b?: unknown, c?: unknown): void => actE.FireServer(name, a, b, c);
export const ask = <T>(what: string): T | undefined => {
	const [ok, v] = pcall(() => askF.InvokeServer(what) as T | undefined);
	return ok ? (v as T | undefined) : undefined;
};
