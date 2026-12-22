/** Runs the converted tests in real Luau (a small Rust host, built the first time), a few files at once. */
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const host = path.join(HERE, 'luaurun/target/release/luaurun');
if (!fs.existsSync(host)) execFileSync('cargo', ['build', '--release'], { cwd: path.join(HERE, 'luaurun'), stdio: 'inherit' });

const only = process.argv.slice(2);
const queue = fs.readdirSync(path.join(HERE, '../out/shared/tests')).map((f) => /^(\w+_test)\.luau?$/.exec(f)?.[1]).filter((f) => f && (!only.length || only.some((o) => f.startsWith(o))));
let good = 0, bad = 0;
const next = () => new Promise((done) => {
  const f = queue.shift();
  if (!f) return done();
  const t0 = Date.now();
  execFile(host, [path.join(HERE, 'test.luau'), 'out', 'include', path.join(HERE, 'run.luau'), `tests/${f}`], { cwd: path.join(HERE, '..'), maxBuffer: 1e8 }, (err, out, errOut) => {
    const r = /RESULT (\d+) (\d+)/.exec(out);
    good += r ? Number(r[1]) : 0;
    bad += r ? Number(r[2]) : 1;
    console.log(`${r && r[2] === '0' ? 'ok  ' : 'FAIL'} ${f} ${((Date.now() - t0) / 1000).toFixed(1)}s ${r ? `${r[1]} passed, ${r[2]} failed` : ''}`);
    const rest = out.replace(/RESULT.*\n/, '').trimEnd();
    if (rest) console.log(rest);
    if (errOut) console.log(errOut.slice(0, 2000));
    done(next());
  });
});
await Promise.all(Array.from({ length: Math.max(1, Math.min(8, os.cpus().length - 1)) }, next));
console.log(`\n${good} passed, ${bad} failed`);
process.exitCode = bad ? 1 : 0;
