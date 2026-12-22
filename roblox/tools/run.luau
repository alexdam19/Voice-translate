-- Runs one converted test file: tools/test.luau out include tools/run.luau <tests/name>
local T = load("tests/vitest")
local ok, e = pcall(load, args[1])
if not ok then
	print("  FAIL " .. args[1] .. " (loading): " .. tostring(e))
	print("RESULT 0 1")
	return
end
local good, bad = 0, 0
for _, t in T.suite do
	local t0 = clock()
	local where
	local ok2 = xpcall(t.run, function(err)
		where = tostring(err) .. "\n" .. debug.traceback(nil, 2)
	end)
	T.finish()
	local dt = clock() - t0
	if ok2 then
		good += 1
		if dt > 2 then print(string.format("  slow %5.1fs %s", dt, t.name)) end
	else
		bad += 1
		print("  FAIL " .. t.name .. "\n    " .. where:gsub("\n", "\n    "):sub(1, 900))
	end
end
print(("RESULT %d %d"):format(good, bad))
