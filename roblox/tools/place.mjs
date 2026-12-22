/**
 * Packs the built game into Ironcrawl.rbxlx, a place file Roblox Studio opens as it is. Follows default.project.json,
 * so syncing with Rojo gives the same tree. Usage: node tools/place.mjs [file]   (after `npm run build`)
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const project = JSON.parse(fs.readFileSync(path.join(ROOT, 'default.project.json'), 'utf8'));
let n = 0;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cdata = (s) => `<![CDATA[${s.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
const item = (cls, name, props, kids) => `<Item class="${cls}" referent="RBX${n++}"><Properties><string name="Name">${esc(name)}</string>${props}</Properties>${kids}</Item>\n`;
const scriptProps = (file) => `<ProtectedString name="Source">${cdata(fs.readFileSync(file, 'utf8'))}</ProtectedString>`;

const SCRIPT = /^(.+?)(\.server|\.client)?\.luau?$/;
const CLASS = { '.server': 'Script', '.client': 'LocalScript' };

/** A folder on disk: a Folder, or the script its init file makes it, holding the scripts inside. '' when there are none. */
function dir(at, name, extra = '') {
  let cls = 'Folder', props = '', kids = extra;
  for (const f of fs.readdirSync(at).sort()) {
    const file = path.join(at, f);
    if (fs.statSync(file).isDirectory()) {
      // The converted tests aren't part of the game.
      if (file !== path.join(ROOT, 'out/shared/tests')) kids += dir(file, f);
      continue;
    }
    const m = SCRIPT.exec(f);
    if (!m) continue;
    const c = CLASS[m[2]] ?? 'ModuleScript';
    if (m[1] === 'init') [cls, props] = [c, scriptProps(file)];
    else kids += item(c, m[1], scriptProps(file), '');
  }
  return cls === 'Folder' && !kids ? '' : item(cls, name, props, kids);
}

function node(name, t) {
  const kids = Object.entries(t).filter(([k]) => !k.startsWith('$')).map(([k, v]) => node(k, v)).join('');
  if (t.$path) return dir(path.join(ROOT, t.$path), name, kids);
  const props = Object.entries(t.$properties ?? {}).map(([k, v]) => {
    if (typeof v !== 'boolean') throw new Error(`${name}.${k}: only true/false properties are supported`);
    return `<bool name="${k}">${v}</bool>`;
  }).join('');
  return item(t.$className, name, props, kids);
}

const out = path.resolve(process.argv[2] ?? path.join(ROOT, 'Ironcrawl.rbxlx'));
const body = Object.entries(project.tree).filter(([k]) => !k.startsWith('$')).map(([k, v]) => node(k, v)).join('');
fs.writeFileSync(out, `<roblox version="4">\n${body}</roblox>\n`);
console.log(`${out}: ${n} objects, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
