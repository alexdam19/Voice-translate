//! A bare Luau host for tools/test.luau: readfile, clock and compile, nothing else.
use mlua::{Function, Lua, Value, Variadic};
use std::time::Instant;
fn main() {
    let args: Vec<String> = std::env::args().collect();
    let lua = Lua::new();
    // As Roblox runs a server script marked --!native --!optimize 2.
    lua.enable_jit(true);
    lua.set_compiler(mlua::Compiler::new().set_optimization_level(2).set_debug_level(1));
    let g = lua.globals();
    let t0 = Instant::now();
    g.set("readfile", lua.create_function(|_, p: String| Ok(std::fs::read_to_string(p).ok())).unwrap()).unwrap();
    g.set("clock", lua.create_function(move |_, ()| Ok(t0.elapsed().as_secs_f64())).unwrap()).unwrap();
    g.set("compile", lua.create_function(|lua, (src, name, env): (String, String, mlua::Table)| {
        let f: Function = lua.load(src).set_name(name).set_environment(env).into_function()?;
        Ok(f)
    }).unwrap()).unwrap();
    let rest: Variadic<String> = args.iter().skip(2).cloned().collect();
    let src = std::fs::read_to_string(&args[1]).unwrap();
    match lua.load(src).set_name(format!("@{}", args[1])).call::<Value>(rest) {
        Ok(_) => {}
        Err(e) => { eprintln!("{e}"); std::process::exit(1) }
    }
}
