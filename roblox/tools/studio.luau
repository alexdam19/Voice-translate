--!nocheck
-- A stand-in for Roblox good enough to run the whole game without Studio: instances, signals, CFrames, a scheduler and
-- remotes between one server and one player. It doesn't do physics or draw; it finds runtime errors and dumps what was
-- built so it can be looked at. Usage: luaurun tools/studio.luau <out> <include> <script> [args...]
local OUT, INCLUDE, MAIN = ...
local rest = { select(4, ...) }
local M = {} -- what the driving script gets
local problems = {}
M.problems = problems
local function problem(e)
	e = tostring(e)
	problems[e] = (problems[e] or 0) + 1
	if problems[e] == 1 then print("PROBLEM: " .. e) end
end

---------------------------------------------------------------- time
local vt, frame0 = 0, clock()
local function now() return vt + math.min(clock() - frame0, 1) end
local sleeping, tasks = {}, {}
local function resume(co, ...)
	local r = table.pack(coroutine.resume(co, ...))
	if not r[1] then problem(tostring(r[2]) .. "\n" .. debug.traceback(co)) return end
	if coroutine.status(co) ~= "dead" and r[2] == "wait" then table.insert(sleeping, { at = vt + r[3], co = co, from = vt }) end
end
local function spawn(f, ...)
	local co = type(f) == "thread" and f or coroutine.create(f)
	resume(co, ...)
	return co
end
local task = {
	spawn = spawn,
	defer = function(f, ...) local a = table.pack(...) table.insert(sleeping, { at = vt, co = coroutine.create(function() f(table.unpack(a, 1, a.n)) end), from = vt }) end,
	delay = function(s, f, ...) local a = table.pack(...) table.insert(sleeping, { at = vt + s, co = coroutine.create(function() f(table.unpack(a, 1, a.n)) end), from = vt }) end,
	wait = function(s) return coroutine.yield("wait", s or 0) end,
	cancel = function() end,
}

---------------------------------------------------------------- signals
local Signal = {}
Signal.__index = Signal
local function signal() return setmetatable({ list = {} }, Signal) end
function Signal:Connect(f)
	assert(type(f) == "function", "Connect wants a function")
	local c = { f = f, Connected = true }
	function c.Disconnect() c.Connected = false local i = table.find(self.list, c) if i then table.remove(self.list, i) end end
	table.insert(self.list, c)
	return c
end
function Signal:Once(f) local c c = self:Connect(function(...) c:Disconnect() f(...) end) return c end
function Signal:Fire(...) for _, c in table.clone(self.list) do if c.Connected then spawn(c.f, ...) end end end
function Signal:Wait() local co = coroutine.running() self:Once(function(...) resume(co, ...) end) return coroutine.yield("signal") end

---------------------------------------------------------------- maths
local V3, V2, C3, CF, UD, UD2 = {}, {}, {}, {}, {}, {}
local function vec(x, y, z) return setmetatable({ X = x or 0, Y = y or 0, Z = z or 0, kind = "Vector3" }, V3) end
V3.__add = function(a, b) return vec(a.X + b.X, a.Y + b.Y, a.Z + b.Z) end
V3.__sub = function(a, b) return vec(a.X - b.X, a.Y - b.Y, a.Z - b.Z) end
V3.__mul = function(a, b)
	if type(a) == "number" then return vec(a * b.X, a * b.Y, a * b.Z) end
	if type(b) == "number" then return vec(a.X * b, a.Y * b, a.Z * b) end
	return vec(a.X * b.X, a.Y * b.Y, a.Z * b.Z)
end
V3.__div = function(a, b) return vec(a.X / b, a.Y / b, a.Z / b) end
V3.__unm = function(a) return vec(-a.X, -a.Y, -a.Z) end
V3.__eq = function(a, b) return a.X == b.X and a.Y == b.Y and a.Z == b.Z end
V3.__index = function(t, k)
	if k == "Magnitude" then return math.sqrt(t.X * t.X + t.Y * t.Y + t.Z * t.Z) end
	if k == "Unit" then return t / t.Magnitude end
	return V3[k]
end
function V3:Dot(b) return self.X * b.X + self.Y * b.Y + self.Z * b.Z end
function V3:Cross(b) return vec(self.Y * b.Z - self.Z * b.Y, self.Z * b.X - self.X * b.Z, self.X * b.Y - self.Y * b.X) end
function V3:Lerp(b, k) return self + (b - self) * k end
local Vector3 = { new = vec, zero = vec(), one = vec(1, 1, 1) }
local function vec2(x, y) return setmetatable({ X = x or 0, Y = y or 0, kind = "Vector2" }, V2) end
V2.__add = function(a, b) return vec2(a.X + b.X, a.Y + b.Y) end
V2.__sub = function(a, b) return vec2(a.X - b.X, a.Y - b.Y) end
V2.__index = function(t, k) if k == "Magnitude" then return math.sqrt(t.X * t.X + t.Y * t.Y) end return V2[k] end

local function col(r, g, b) return setmetatable({ R = r or 0, G = g or 0, B = b or 0, kind = "Color3" }, C3) end
C3.__index = C3
C3.__eq = function(a, b) return a.R == b.R and a.G == b.G and a.B == b.B end
function C3:Lerp(o, k) return col(self.R + (o.R - self.R) * k, self.G + (o.G - self.G) * k, self.B + (o.B - self.B) * k) end
function C3:ToHex() return string.format("%02x%02x%02x", math.round(math.clamp(self.R, 0, 1) * 255), math.round(math.clamp(self.G, 0, 1) * 255), math.round(math.clamp(self.B, 0, 1) * 255)) end
local Color3 = { new = col, fromRGB = function(r, g, b) return col(r / 255, g / 255, b / 255) end, fromHex = function(h)
	assert(type(h) == "string", "fromHex wants text")
	h = h:gsub("#", "")
	assert(#h == 6 and tonumber(h, 16), "Unable to convert characters to hex value: " .. h)
	return col(tonumber(h:sub(1, 2), 16) / 255, tonumber(h:sub(3, 4), 16) / 255, tonumber(h:sub(5, 6), 16) / 255)
end }

-- p: position; r: 9 numbers, row by row
local function cf(p, r) return setmetatable({ p = p, r = r, kind = "CFrame" }, CF) end
local ID = { 1, 0, 0, 0, 1, 0, 0, 0, 1 }
local function rot(r, v) return vec(r[1] * v.X + r[2] * v.Y + r[3] * v.Z, r[4] * v.X + r[5] * v.Y + r[6] * v.Z, r[7] * v.X + r[8] * v.Y + r[9] * v.Z) end
local function mulr(a, b)
	local o = table.create(9)
	for i = 0, 2 do for j = 1, 3 do o[i * 3 + j] = a[i * 3 + 1] * b[j] + a[i * 3 + 2] * b[j + 3] + a[i * 3 + 3] * b[j + 6] end end
	return o
end
CF.__mul = function(a, b)
	if b.kind == "Vector3" then return a.p + rot(a.r, b) end
	assert(b.kind == "CFrame", "CFrame * " .. tostring(b.kind))
	return cf(a.p + rot(a.r, b.p), mulr(a.r, b.r))
end
CF.__add = function(a, b) return cf(a.p + b, a.r) end
CF.__sub = function(a, b) return cf(a.p - b, a.r) end
CF.__index = function(t, k)
	if k == "Position" then return t.p elseif k == "X" then return t.p.X elseif k == "Y" then return t.p.Y elseif k == "Z" then return t.p.Z
	elseif k == "LookVector" then return vec(-t.r[3], -t.r[6], -t.r[9]) elseif k == "RightVector" then return vec(t.r[1], t.r[4], t.r[7]) elseif k == "UpVector" then return vec(t.r[2], t.r[5], t.r[8]) end
	return CF[k]
end
function CF:Lerp(o, k)
	-- (Near enough: each axis eased and squared up again.)
	local a, b, m = self.r, o.r, {}
	for i = 1, 9 do m[i] = a[i] + (b[i] - a[i]) * k end
	local z = vec(m[3], m[6], m[9]).Unit
	local x = vec(m[2], m[5], m[8]):Cross(z).Unit
	local y = z:Cross(x)
	return cf(self.p:Lerp(o.p, k), { x.X, y.X, z.X, x.Y, y.Y, z.Y, x.Z, y.Z, z.Z })
end
function CF:Inverse()
	local r = self.r
	local t = { r[1], r[4], r[7], r[2], r[5], r[8], r[3], r[6], r[9] }
	return cf(-rot(t, self.p), t)
end
local function lookAt(a, b, up)
	local f = (b - a).Unit
	local s = f:Cross(up or vec(0, 1, 0))
	if s.Magnitude < 1e-4 then s = vec(1, 0, 0) else s = s.Unit end
	local u = s:Cross(f)
	return cf(a, { s.X, u.X, -f.X, s.Y, u.Y, -f.Y, s.Z, u.Z, -f.Z })
end
local CFrame = { lookAt = lookAt, identity = cf(vec(), ID) }
function CFrame.new(x, y, z, ...)
	if x == nil then return cf(vec(), ID) end
	if type(x) == "table" then if y then return lookAt(x, y) end return cf(x, ID) end
	return cf(vec(x, y, z), ID)
end
function CFrame.Angles(x, y, z)
	local cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
	return cf(vec(), mulr(mulr({ 1, 0, 0, 0, cx, -sx, 0, sx, cx }, { cy, 0, sy, 0, 1, 0, -sy, 0, cy }), { cz, -sz, 0, sz, cz, 0, 0, 0, 1 }))
end

UD.__index = UD
local function udim(s, o) return setmetatable({ Scale = s or 0, Offset = o or 0, kind = "UDim" }, UD) end
UD2.__index = UD2
local function udim2(a, b, c, d) return setmetatable({ X = udim(a, b), Y = udim(c, d), kind = "UDim2" }, UD2) end

---------------------------------------------------------------- enums
local Enum = setmetatable({}, { __index = function(E, t)
	local e = setmetatable({}, { __index = function(T, k)
		local i = { Name = k, Value = k == "Camera" and 200 or 0, EnumType = t, kind = "EnumItem" }
		rawset(T, k, i)
		return i
	end })
	rawset(E, t, e)
	return e
end })

---------------------------------------------------------------- instances
local Inst, I = {}, {}
local GUI = { Frame = 1, TextLabel = 1, TextButton = 1, ScrollingFrame = 1, ImageLabel = 1 }
local PART = { Part = 1, WedgePart = 1, Seat = 1, SpawnLocation = 1 }
local EVENTS = { MouseEnter = 1, MouseLeave = 1, InputBegan = 1, InputEnded = 1, InputChanged = 1, Activated = 1, Triggered = 1, Died = 1, CharacterAdded = 1, PlayerAdded = 1, PlayerRemoving = 1, OnServerEvent = 1, OnClientEvent = 1, Heartbeat = 1, RenderStepped = 1, Stepped = 1, ChildAdded = 1 }
local DEFAULT = {
	part = function() return { CFrame = CFrame.new(), Size = vec(4, 1, 2), Color = col(0.64, 0.64, 0.65), Transparency = 0, Reflectance = 0, Anchored = false, CanCollide = true, CanQuery = true, CastShadow = true, Material = Enum.Material.Plastic, Shape = Enum.PartType.Block, AssemblyLinearVelocity = vec() } end,
	gui = function() return { Position = udim2(), Size = udim2(), Visible = true, ZIndex = 1, Rotation = 0, AnchorPoint = vec2(), BackgroundColor3 = col(0.64, 0.64, 0.64), BackgroundTransparency = 0, CanvasPosition = vec2(), Text = "", TextSize = 14, TextTransparency = 0 } end,
	Humanoid = function() return { Health = 100, MaxHealth = 100, WalkSpeed = 16, Sit = false } end,
	Atmosphere = function() return { Color = col(1, 1, 1), Decay = col(1, 1, 1), Density = 0.3, Offset = 0, Glare = 0, Haze = 0 } end,
}
local count = 0
local function make(class, name, parent)
	local d = (PART[class] and DEFAULT.part or GUI[class] and DEFAULT.gui or DEFAULT[class] or function() return {} end)()
	count += 1
	local o = setmetatable({ kind = "Instance", d = d, kids = {}, attrs = {}, ev = {}, id = count }, Inst)
	d.ClassName = class
	d.Name = name or class
	if parent then o.Parent = parent end
	return o
end
local abs
Inst.__index = function(t, k)
	local d = rawget(t, "d")
	local v = d[k]
	if v ~= nil then return v end
	if I[k] then return I[k] end
	if EVENTS[k] then local e = rawget(t, "ev") e[k] = e[k] or signal() return e[k] end
	if k == "Position" and d.CFrame then return d.CFrame.Position end
	if k == "AbsoluteSize" or k == "AbsolutePosition" then local x, y, w, h = abs(t) return k == "AbsoluteSize" and vec2(w, h) or vec2(x, y) end
	for _, c in rawget(t, "kids") do if c.d.Name == k then return c end end
	return nil
end
Inst.__newindex = function(t, k, v)
	local d = rawget(t, "d")
	if d.dead and k == "Parent" and v ~= nil then error("The Parent property of " .. d.Name .. " is locked", 2) end
	if k == "Parent" then
		local old = d.Parent
		if old == v then return end
		if old then local i = table.find(old.kids, t) if i then table.remove(old.kids, i) end end
		d.Parent = v
		if v then
			assert(v.kind == "Instance", "Parent must be an Instance")
			table.insert(v.kids, t)
			v.ChildAdded:Fire(t)
		end
		return
	end
	if (k == "Size" or k == "Position") and type(v) == "table" then
		local want = GUI[d.ClassName] and "UDim2" or d.ClassName == "BillboardGui" and "UDim2" or PART[d.ClassName] and "Vector3"
		if want and v.kind ~= want then error(k .. " wants " .. want .. ", got " .. tostring(v.kind), 2) end
		if want == "UDim2" and (v.X.Scale ~= v.X.Scale or v.X.Offset ~= v.X.Offset or v.Y.Offset ~= v.Y.Offset) then problem("NaN " .. k .. " on " .. d.Name) end
	end
	if k == "CFrame" and (v.p.X ~= v.p.X or v.r[1] ~= v.r[1]) then problem("NaN CFrame on " .. d.Name .. "\n" .. debug.traceback()) end
	if k == "Text" and type(v) ~= "string" then error("Text wants text, got " .. type(v), 2) end
	local was = d[k]
	d[k] = v
	local s = rawget(t, "ev")["changed:" .. k]
	if s and was ~= v then s:Fire() end
	if k == "Sit" and v == false and d.SeatPart then local q = d.SeatPart d.SeatPart = nil q.Occupant = nil end
end
Inst.__tostring = function(t) return rawget(t, "d").Name end
function I:GetPropertyChangedSignal(k) local e = rawget(self, "ev") e["changed:" .. k] = e["changed:" .. k] or signal() return e["changed:" .. k] end
function I:FindFirstChild(n) for _, c in self.kids do if c.d.Name == n then return c end end end
function I:FindFirstChildOfClass(n) for _, c in self.kids do if c.d.ClassName == n then return c end end end
function I:FindFirstAncestorWhichIsA(n) local p = self.d.Parent while p do if p:IsA(n) then return p end p = p.d.Parent end end
function I:IsDescendantOf(a) local p = self.d.Parent while p do if p == a then return true end p = p.d.Parent end return false end
function I:WaitForChild(n, limit)
	local t0 = vt
	while true do
		local c = self:FindFirstChild(n)
		if c then return c end
		if vt - t0 > (limit or 60) then if not limit then problem("Infinite yield on " .. self.Name .. ":WaitForChild(" .. n .. ")") end return nil end
		task.wait()
	end
end
function I:GetChildren() return table.clone(self.kids) end
function I:IsA(c)
	local k = self.d.ClassName
	return k == c or c == "Instance" or (c == "BasePart" and PART[k] ~= nil) or (c == "GuiObject" and GUI[k] ~= nil) or (c == "PlayerGui" and k == "PlayerGui")
end
function I:Destroy()
	for _, c in table.clone(self.kids) do c:Destroy() end
	self.Parent = nil
	self.d.dead = true
end
function I:GetAttribute(k) return self.attrs[k] end
function I:SetAttribute(k, v) self.attrs[k] = v end
function I:PivotTo(c) local r = self:FindFirstChild("HumanoidRootPart") if r then r.CFrame = c end end
function I:EquipTool(t) t.Parent = self.Parent end
function I:Sit(h) self.d.Occupant = h h.d.SeatPart = self h.d.Sit = true local r = h.Parent:FindFirstChild("HumanoidRootPart") if r then r.CFrame = self.CFrame + vec(0, 2, 0) end end
function I:ViewportPointToRay(x, y) return { Origin = self.CFrame.Position, Direction = self.CFrame.LookVector } end
function I:BulkMoveTo(parts, frames)
	assert(#parts == #frames, "BulkMoveTo: lists differ")
	for i, p in parts do p.CFrame = frames[i] end
end
function I:SetCoreGuiEnabled() end
function I:GetFocusedTextBox() return nil end
function I:GetMouseDelta() return M.mouse or vec2() end
function I:GetMouseLocation() return vec2(640, 360) end

-- What goes over the wire: plain copies, as Roblox does it (and its refusals).
local bytes = 0
M.bytes = function() return bytes end
local function wire(v, depth)
	local t = type(v)
	if t == "function" then return nil end
	if t == "buffer" then bytes += buffer.len(v) local b = buffer.create(buffer.len(v)) buffer.copy(b, 0, v) return b end
	if t ~= "table" then bytes += t == "string" and #v + 2 or 9 return v end
	if v.kind and getmetatable(v) then return v end
	if (depth or 0) > 20 then error("tables cannot be cyclic") end
	local out, n, strings = {}, #v, 0
	for k, x in v do
		if type(k) == "string" then strings += 1 out[k] = wire(x, (depth or 0) + 1)
		elseif type(k) == "number" and k >= 1 and k <= n and k % 1 == 0 then out[k] = wire(x, (depth or 0) + 1)
		else problem("wire: a table key would be lost: " .. tostring(k)) end
	end
	if n > 0 and strings > 0 then problem("wire: mixed table") end
	return out
end
local function pack(...) local a = table.pack(...) for i = 1, a.n do a[i] = wire(a[i]) end return a end
function I:FireServer(...) local a = pack(...) self.OnServerEvent:Fire(M.player, table.unpack(a, 1, a.n)) end
function I:FireClient(p, ...) if not M.listening or (p and p ~= M.player) then return end local a = pack(...) self.OnClientEvent:Fire(table.unpack(a, 1, a.n)) end
function I:FireAllClients(...) self:FireClient(nil, ...) end
function I:InvokeServer(...) local a = pack(...) return wire(self.d.OnServerInvoke(M.player, table.unpack(a, 1, a.n))) end

---------------------------------------------------------------- services
local game = make("DataModel", "game")
game.PrivateServerId = ""
local svc = {}
local function service(n)
	if not svc[n] then svc[n] = make(n, n, game) end
	return svc[n]
end
function I:GetService(n) return service(n) end
function I:BindToClose(f) M.closing = f end
local ws = service("Workspace")
local cam = make("Camera", "Camera", ws)
cam.CFrame = CFrame.new(84, 100, 6) cam.FieldOfView = 70 cam.ViewportSize = vec2(1280, 720)
ws.CurrentCamera = cam
local run = service("RunService")
local steps = {}
run.d.IsStudio = function() return true end
run.d.IsServer = function() return true end
run.d.IsClient = function() return false end
run.d.IsRunning = function() return true end
run.d.BindToRenderStep = function(_, name, _, f) table.insert(steps, f) end
service("UserInputService").TouchEnabled = M.touch or false
service("UserInputService").MouseEnabled = true
local lighting = service("Lighting")
for _, k in { "Ambient", "OutdoorAmbient", "ColorShift_Top" } do lighting[k] = col() end
local stored = {}
M.stored = stored
service("DataStoreService").d.GetDataStore = function() return { GetAsync = function(_, k) return stored[k] end, SetAsync = function(_, k, v) assert(type(v) == "string") stored[k] = v end } end
local function json(v, at)
	if type(v) ~= "table" then return v end
	local out, n = {}, #v
	for k, x in v do
		if type(k) ~= "string" and not (type(k) == "number" and k <= n) then problem("json: key lost at " .. at .. "." .. tostring(k)) end
		out[k] = json(x, at .. "." .. tostring(k))
	end
	return out
end
local texts = {}
service("HttpService").d.JSONEncode = function(_, d) table.insert(texts, json(d, "")) return "json" .. #texts end
service("HttpService").d.JSONDecode = function(_, s) return json(texts[tonumber(s:sub(5))], "") end
local players = service("Players")
local here = {}
players.d.GetPlayers = function() return table.clone(here) end

---------------------------------------------------------------- code
local function folder(name, parent, dir) local f = make("Folder", name, parent) rawset(f, "dir", dir) return f end
local rs = service("ReplicatedStorage")
local shared = folder("TS", rs, OUT .. "/shared")
local inc = folder("rbxts_include", rs)
local function module(parent, name, path)
	for _, e in { ".luau", ".lua", ".server.luau", ".client.luau" } do
		local src = readfile(path .. e)
		if src then local m = make("ModuleScript", name, parent) rawset(m, "src", src) rawset(m, "path", path) return m end
	end
end
module(inc, "RuntimeLib", INCLUDE .. "/RuntimeLib")
module(inc, "Promise", INCLUDE .. "/Promise")
local sv = make("ModuleScript", "services", folder("@rbxts", folder("node_modules", inc)))
rawset(sv, "fake", setmetatable({}, { __index = function(_, k) return service(k) end }))
local find = I.WaitForChild
function I:WaitForChild(n, limit)
	local c = self:FindFirstChild(n)
	if c then return c end
	local dir = rawget(self, "dir")
	if dir then return module(self, n, dir .. "/" .. n) or folder(n, self, dir .. "/" .. n) end
	return find(self, n, limit)
end
local base = getfenv()
-- A sequence's keypoints, with Roblox's own rules: 2 to 20 of them, from 0 to 1, in order.
function M.keys(a, b, kind)
	if type(a) ~= "table" or a.kind == "Color3" then return { { Time = 0, Value = a }, { Time = 1, Value = if b == nil then a else b } } end
	if #a < 2 or #a > 20 then error(kind .. ": wants 2 to 20 keypoints, got " .. #a, 3) end
	if a[1].Time ~= 0 or a[#a].Time ~= 1 then error(kind .. ": must run from 0 to 1", 3) end
	for i, k in a do if k.kind ~= kind then error("wants " .. kind, 3) end if i > 1 and k.Time < a[i - 1].Time then error(kind .. ": out of order", 3) end end
	return a
end
local function side(name)
	local cache, loading = {}, {}
	local env = setmetatable({ _G = {}, game = game, workspace = ws, task = task, Vector3 = Vector3, Vector2 = { new = vec2 }, Color3 = Color3, CFrame = CFrame, UDim = { new = udim }, NumberRange = { new = function(a, b) return { Min = a, Max = b or a, kind = "NumberRange" } end },
		ColorSequenceKeypoint = { new = function(t, c) assert(c.kind == "Color3") return { Time = t, Value = c, kind = "ColorSequenceKeypoint" } end },
		NumberSequenceKeypoint = { new = function(t, v) return { Time = t, Value = v, kind = "NumberSequenceKeypoint" } end },
		ColorSequence = { new = function(a, b) return { Keypoints = M.keys(a, b, "ColorSequenceKeypoint"), kind = "ColorSequence" } end },
		NumberSequence = { new = function(a, b) return { Keypoints = M.keys(a, b, "NumberSequenceKeypoint"), kind = "NumberSequence" } end }, Enum = Enum, warn = function(...) problem("warn: " .. table.concat({ ... }, " ")) end, shared = {}, tick = now,
		UDim2 = { new = function(a, b, c, d) if type(a) == "table" then return udim2(a.Scale, a.Offset, b.Scale, b.Offset) end return udim2(a, b, c, d) end, fromScale = function(x, y) return udim2(x, 0, y, 0) end, fromOffset = function(x, y) return udim2(0, x, 0, y) end },
		Instance = { new = function(c, p) return make(c, nil, p) end }, DateTime = { now = function() return { UnixTimestampMillis = os.time() * 1000 } end },
		os = setmetatable({ clock = now }, { __index = os }), typeof = function(v) return type(v) == "table" and rawget(v, "kind") or type(v) end }, { __index = base })
	function env.require(m)
		if rawget(m, "fake") then return m.fake end
		if cache[m] then return cache[m][1] end
		if loading[m] then error("circular require of " .. m.path) end
		loading[m] = true
		local f = compile(m.src, "=" .. m.path:gsub("^" .. OUT .. "/", ""), setmetatable({ script = m }, { __index = env }))
		local r = f()
		cache[m] = { r }
		return r
	end
	return function(dir, file)
		local d = folder("TS", service(name), OUT .. "/" .. dir)
		local m = module(d, file, OUT .. "/" .. dir .. "/" .. file)
		spawn(function() env.require(m) end)
		return function(path) return env.require(d:WaitForChild(path)) end, env
	end
end

---------------------------------------------------------------- driving it
function M.frame(dt)
	vt += dt
	frame0 = clock()
	local due = {}
	for i = #sleeping, 1, -1 do if sleeping[i].at <= vt then table.insert(due, table.remove(sleeping, i)) end end
	for i = #due, 1, -1 do resume(due[i].co, vt - due[i].from) end
	local a = clock()
	run.Heartbeat:Fire(dt)
	local b = clock()
	for _, f in steps do local ok, e = xpcall(f, function(e) return tostring(e) .. "\n" .. debug.traceback() end, dt) if not ok then problem(e) end end
	return b - a, clock() - b
end
function M.server() M.srv, M.srvEnv = side("ServerScriptService")("server", "main") end
-- The server's own copy of a shared module, by path under shared/.
function M.mod(path)
	local n = shared
	for q in path:gmatch("[^/]+") do n = n:WaitForChild(q) end
	return M.srvEnv.require(n)
end
M.screen = { 1280, 720 }
function M.join(id)
	id = id or 1
	local p = make("Player", "Tester" .. id, players)
	p.UserId = id p.DisplayName = "Tester " .. id
	make("PlayerGui", "PlayerGui", p)
	function p.d.LoadCharacter()
		local c = make("Model", "Tester", ws)
		make("Humanoid", "Humanoid", c)
		local r = make("Part", "HumanoidRootPart", c)
		r.CFrame = CFrame.new(84, 91, 6)
		p.Character = c
		p.CharacterAdded:Fire(c)
	end
	-- The first is the one whose client runs here; the rest only act on the server.
	if id == 1 then M.player = p players.LocalPlayer = p end
	table.insert(here, p)
	players.PlayerAdded:Fire(p)
	return p
end
function M.quit(p) table.remove(here, table.find(here, p)) players.PlayerRemoving:Fire(p) end
function M.actAs(p, ...) local a = pack(...) rs:FindFirstChild("Net"):FindFirstChild("Act").OnServerEvent:Fire(p, table.unpack(a, 1, a.n)) end
function M.onTouch(w, h) M.screen = { w, h } cam.ViewportSize = vec2(w, h) local u = service("UserInputService") u.TouchEnabled = true u.MouseEnabled = false u.KeyboardEnabled = false end
function M.client() M.listening = true M.cli, M.cliEnv = side("StarterPlayerScripts")("client", "main") end
function M.key(k, down) service("UserInputService")[down and "InputBegan" or "InputEnded"]:Fire({ KeyCode = Enum.KeyCode[k], UserInputType = Enum.UserInputType[k == "MouseButton1" and k or "Keyboard"] }, false) end
M.act = function(...) rs:FindFirstChild("Net"):FindFirstChild("Act"):FireServer(...) end
M.ws, M.cam, M.game, M.CFrame, M.vec, M.lighting, M.time = ws, cam, game, CFrame, vec, lighting, function() return vt end

-- Where a bit of the interface is, in pixels.
abs = function(t)
	local p = t.d.Parent
	local x, y, w, h = 0, 0, M.screen[1], M.screen[2]
	if p and GUI[p.d.ClassName] then x, y, w, h = abs(p)
	elseif p and p.d.ClassName == "SurfaceGui" then local s = p.Adornee.Size w, h = s.X * p.PixelsPerStud, s.Y * p.PixelsPerStud end
	if not t.d.Size then return x, y, w, h end
	local W, H = t.Size.X.Scale * w + t.Size.X.Offset, t.Size.Y.Scale * h + t.Size.Y.Offset
	return x + t.Position.X.Scale * w + t.Position.X.Offset - t.AnchorPoint.X * W, y + t.Position.Y.Scale * h + t.Position.Y.Offset - t.AnchorPoint.Y * H, W, H
end
local function n(v) return string.format("%.2f", v) end
local MAT = {}
--- Every part, one a line, for tools/look.mjs.
function M.parts()
	print("CAM " .. n(cam.CFrame.X) .. " " .. n(cam.CFrame.Y) .. " " .. n(cam.CFrame.Z) .. " " .. n(cam.CFrame.LookVector.X) .. " " .. n(cam.CFrame.LookVector.Y) .. " " .. n(cam.CFrame.LookVector.Z) .. " " .. n(cam.FieldOfView))
	local fog = lighting:FindFirstChildOfClass("Atmosphere")
	if fog then print("FOG " .. fog.Color:ToHex()) end
	local function walk(o)
		local d = o.d
		if PART[d.ClassName] and d.Transparency < 0.99 and d.CFrame.p.Y > -400 then
			local c, r = d.CFrame, d.CFrame.r
			local q = { "P", d.ClassName == "WedgePart" and "Wedge" or d.Shape.Name, d.Material.Name, d.Color:ToHex(), n(d.Transparency), n(d.Size.X), n(d.Size.Y), n(d.Size.Z), n(c.X), n(c.Y), n(c.Z) }
			for i = 1, 9 do q[#q + 1] = string.format("%.4f", r[i]) end
			print(table.concat(q, " "))
		end
		if (d.ClassName == "PointLight" or d.ClassName == "SpotLight" or d.ClassName == "SurfaceLight") and d.Parent.CFrame then
			local c, face = d.Parent.CFrame, d.Face and d.Face.Name or "Front"
			local dir = face == "Bottom" and -c.UpVector or face == "Top" and c.UpVector or face == "Left" and -c.RightVector or face == "Right" and c.RightVector or face == "Back" and -c.LookVector or c.LookVector
			print(table.concat({ "L", d.ClassName, d.Color:ToHex(), n(d.Range), n(d.Brightness), n(d.Angle or 90), n(c.X), n(c.Y), n(c.Z), n(dir.X), n(dir.Y), n(dir.Z) }, " "))
		end
		for _, k in o.kids do walk(k) end
	end
	walk(ws)
end
--- The interface as HTML: the screen, or one of the cabin's.
function M.html(which)
	local function esc(s) return (s:gsub("&", "&amp;"):gsub("<", "&lt;"):gsub("\n", "<br>")) end
	local function walk(o)
		local d = o.d
		if GUI[d.ClassName] then
			if not d.Visible then return end
			local sx, ox, sy, oy = d.Size.X.Scale, d.Size.X.Offset, d.Size.Y.Scale, d.Size.Y.Offset
			local bg = d.BackgroundColor3
			local a = 1 - d.BackgroundTransparency
			local st = string.format("left:calc(%s%% + %spx);top:calc(%s%% + %spx);width:calc(%s%% + %spx);height:calc(%s%% + %spx);transform:translate(%s%%,%s%%) rotate(%sdeg);z-index:%d;background:rgba(%d,%d,%d,%s);", n(d.Position.X.Scale * 100), n(d.Position.X.Offset), n(d.Position.Y.Scale * 100), n(d.Position.Y.Offset), n(sx * 100), n(ox), n(sy * 100), n(oy), n(-d.AnchorPoint.X * 100), n(-d.AnchorPoint.Y * 100), n(d.Rotation), d.ZIndex, bg.R * 255, bg.G * 255, bg.B * 255, n(a))
			local z = o:FindFirstChildOfClass("UIScale")
			if z and z.Scale ~= 1 then st = st:gsub("rotate", "scale(" .. n(z.Scale) .. ") rotate") .. "transform-origin:" .. n(d.AnchorPoint.X * 100) .. "% " .. n(d.AnchorPoint.Y * 100) .. "%;" end
			if d.ClipsDescendants or d.ClassName == "ScrollingFrame" then st ..= "overflow:hidden;" end
			local s = o:FindFirstChildOfClass("UIStroke")
			if s then st ..= "box-shadow:0 0 0 " .. s.Thickness .. "px #" .. s.Color:ToHex() .. ";" end
			local rc = o:FindFirstChildOfClass("UICorner")
			if rc then st ..= rc.CornerRadius.Scale > 0 and "border-radius:" .. n(rc.CornerRadius.Scale * 100) .. "%;" or "border-radius:" .. n(rc.CornerRadius.Offset) .. "px;" end
			local gr = o:FindFirstChildOfClass("UIGradient")
			if gr then
				-- Its colours multiply the box's own; Roblox's 0 degrees runs left to right.
				local all = {}
				for _, q in gr.Color and gr.Color.Keypoints or gr.Transparency.Keypoints do
					local see = 0
					local c = gr.Color and q.Value or col(1, 1, 1)
					if gr.Transparency then local ks = gr.Transparency.Keypoints see = gr.Color and ks[1].Value + (ks[#ks].Value - ks[1].Value) * q.Time or q.Value end
					table.insert(all, string.format("rgba(%d,%d,%d,%s) %s%%", bg.R * c.R * 255, bg.G * c.G * 255, bg.B * c.B * 255, n(a * (1 - see)), n(q.Time * 100)))
				end
				st = st:gsub("background:rgba%b()", function() return "background:linear-gradient(" .. (gr.Rotation or 0) + 90 .. "deg," .. table.concat(all, ",") .. ")" end)
			end
			if o:FindFirstChildOfClass("UIListLayout") then st ..= "display:flex;flex-direction:column;gap:6px;" end
			if d.Parent:FindFirstChildOfClass("UIListLayout") then st = st:gsub("left:.-;top:.-;", "position:relative;flex:none;") end
			local text = ""
			if d.Text ~= "" and d.TextColor3 then
				local ax, ay = d.TextXAlignment and d.TextXAlignment.Name, d.TextYAlignment and d.TextYAlignment.Name
				text = string.format('<span style="color:#%s;font:%spx %s;white-space:%s;opacity:%s;width:100%%;text-align:%s">%s</span>', d.TextColor3:ToHex(), n(d.TextSize * (d.Font.Name == "Arcade" and 0.8 or 1)), d.Font.Name == "Arcade" and "'DejaVu Sans Mono';font-weight:bold" or "'DejaVu Sans Mono'", d.TextWrapped and "normal" or "nowrap", n(1 - d.TextTransparency), string.lower(ax or "left"), esc(d.Text))
				st ..= "display:flex;align-items:" .. (ay == "Top" and "flex-start" or "center") .. ";"
			end
			print("H <div style=\"" .. st .. "\">" .. text)
			for _, k in o.kids do walk(k) end
			print("H </div>")
			return
		end
		for _, k in o.kids do walk(k) end
	end
	local g = M.player.PlayerGui:FindFirstChild(which)
	local w, h = M.screen[1], M.screen[2]
	if g.Adornee then w, h = g.Adornee.Size.X * g.PixelsPerStud, g.Adornee.Size.Y * g.PixelsPerStud end
	print("HTML " .. which .. " " .. n(w) .. " " .. n(h))
	for _, k in g.kids do walk(k) end
end
function M.count(o) local c = PART[o.d.ClassName] and 1 or 0 for _, k in o.kids do c += M.count(k) end return c end

local env = setmetatable({ studio = M, args = rest }, { __index = base })
compile(readfile(MAIN), "=" .. MAIN, env)()
