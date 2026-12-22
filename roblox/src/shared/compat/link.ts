/**
 * An import that waits. The browser build's modules import each other in circles, which `require` won't do; the
 * converter turns just enough of those imports into links to break every circle. The module is required the first time
 * something in it is used, by when everything has loaded.
 */
export function link<T extends object>(path: string): T {
	return setmetatable({} as T, {
		__index: (t: T, key: unknown) => {
			let at = script.Parent!.Parent!.WaitForChild('sim') as Instance;
			for (const p of path.split('/')) at = at.WaitForChild(p);
			const m = require(at as ModuleScript) as Map<unknown, unknown>;
			setmetatable(t, { __index: m as never });
			return m.get(key);
		},
	} as never) as T;
}
