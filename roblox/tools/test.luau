--!nocheck
-- Runs compiled roblox-ts output outside Roblox: a small stand-in for the instance tree, `require` and the few
-- services the simulation touches. Usage: luaurun tools/test.luau <out dir> <include dir> <script> [args...]
local OUT, INCLUDE, MAIN = ...
local rest = { select(4, ...) }

local Inst = {}
local methods = {}
Inst.__index = function(t, k)
	return methods[k] or rawget(t, "kids")[k]
end
Inst.__tostring = function(t)
	return t.path
end
local function inst(name, parent, class, path)
	local o = setmetatable({ Name = name, Parent = parent, ClassName = class, path = path or name, kids = {}, attrs = {} }, Inst)
	if parent then parent.kids[name] = o end
	return o
end
function methods.FindFirstChild(t, n) return t.kids[n] end
function methods.IsA(t, c) return t.ClassName == c end
function methods.GetAttribute(t, n) return t.attrs[n] end
function methods.SetAttribute(t, n, v) t.attrs[n] = v end
function methods.FindFirstAncestorWhichIsA() return nil end
function methods.IsDescendantOf() return false end
function methods.GetChildren(t)
	local out = {}
	for _, k in t.kids do table.insert(out, k) end
	return out
end

local game = inst("game", nil, "DataModel")
local rs = inst("ReplicatedStorage", game, "ReplicatedStorage")

-- A module is there if its file is.
local function module(parent, name, base)
	local function try(p, class)
		local src = readfile(p)
		if src then
			local m = inst(name, parent, class or "ModuleScript", p)
			m.src = src
			return m
		end
	end
	return try(base .. ".luau") or try(base .. ".lua")
end
function methods.WaitForChild(t, n)
	local k = t.kids[n]
	if k then return k end
	if t.dir then
		k = module(t, n, t.dir .. "/" .. n) or inst(n, t, "Folder", t.dir .. "/" .. n)
		if k.ClassName == "Folder" then k.dir = t.dir .. "/" .. n end
		return k
	end
	error("no " .. n .. " in " .. t.path, 2)
end

local ts = inst("TS", rs, "Folder", "TS")
ts.dir = OUT .. "/shared"
local inc = inst("rbxts_include", rs, "Folder", "include")
module(inc, "RuntimeLib", INCLUDE .. "/RuntimeLib")
module(inc, "Promise", INCLUDE .. "/Promise")

local services = {}
local clockT = 0
local JSON = {}
local signal = { Connect = function() return { Disconnect = function() end } end }
services.RunService = { IsStudio = function() return false end, IsServer = function() return true end, IsClient = function() return false end, IsRunning = function() return true end, Heartbeat = signal, Stepped = signal, RenderStepped = signal }
services.Workspace = inst("Workspace", game, "Workspace")
services.HttpService = { JSONEncode = function(_, d) return d end, JSONDecode = function(_, d) return d end }
function methods.GetService(_, n)
	services[n] = services[n] or inst(n, game, n)
	return services[n]
end
services.ReplicatedStorage = rs

local env = setmetatable({}, { __index = getfenv() })
env._G = {}
env.game = game
env.workspace = services.Workspace
env.typeof = typeof or type
env.warn = print
env.tick = clock
env.shared = {}
env.DateTime = { now = function() return { UnixTimestampMillis = os.time() * 1000 } end }
local timers = {}
env.task = {
	delay = function(s, f) table.insert(timers, f) end,
	spawn = function(f, ...) f(...) end,
	defer = function(f, ...) f(...) end,
	wait = function() end,
}
local cache = {}
local loading = {}
function env.require(m)
	if type(m) ~= "table" then error("require: not a module") end
	local c = cache[m]
	if c then return c[1] end
	if loading[m] then error("circular require of " .. m.path) end
	loading[m] = true
	-- @rbxts/services
	if m.fake then cache[m] = { m.fake } return m.fake end
	local e = setmetatable({ script = m }, { __index = env })
	local f = compile(m.src, "=" .. m.path:gsub("^.*/shared/", ""), e)
	local r = f()
	cache[m] = { r }
	loading[m] = nil
	return r
end
-- node_modules/@rbxts/services
local nm = inst("node_modules", inc, "Folder")
local scope = inst("@rbxts", nm, "Folder")
local sv = inst("services", scope, "ModuleScript")
sv.fake = setmetatable({}, { __index = function(_, k) return game:GetService(k) end })

env.at = function(path)
	local n = ts
	for p in path:gmatch("[^/]+") do n = n:WaitForChild(p) end
	return n
end
env.load = function(path) return env.require(env.at(path)) end
env.clock = clock
env.readfile = readfile
env.args = rest
compile(readfile(MAIN), "=" .. MAIN, env)()
