// Draws a dump from tools/studio.luau with three.js, to look at the game without Studio. The light and materials are
// only roughly Roblox's. Usage: node tools/look.mjs <dump.txt> <out prefix> [name:x,y,z:tx,ty,tz:fov ...]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dump, out, ...views] = process.argv.slice(2);
const lines = readFileSync(dump, 'utf8').split('\n');
const parts = [], pages = [];
let cam = null, fog = 'a89878', page = null;
for (const l of lines) {
  if (l.startsWith('P ')) parts.push(l.split(' ').slice(1));
  else if (l.startsWith('CAM ')) cam = l.split(' ').slice(1).map(Number);
  else if (l.startsWith('FOG ')) fog = l.slice(4);
  else if (l.startsWith('HTML ')) pages.push(page = { name: l.split(' ')[1], w: +l.split(' ')[2], h: +l.split(' ')[3], html: '' });
  else if (l.startsWith('H ') && page) page.html += l.slice(2);
}
const three = readFileSync(resolve(import.meta.dirname, '../../node_modules/three/build/three.module.js'), 'utf8');
const core = (() => { try { return readFileSync(resolve(import.meta.dirname, '../../node_modules/three/build/three.core.js'), 'utf8'); } catch { return ''; } })();
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
pg.on('pageerror', (e) => console.log('page:', e.message));
await pg.route('http://x/**', (r) => {
  const u = new URL(r.request().url()).pathname;
  if (u === '/three.module.js') return r.fulfill({ contentType: 'text/javascript', body: three });
  if (u === '/three.core.js') return r.fulfill({ contentType: 'text/javascript', body: core });
  return r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#000"></body>' });
});
await pg.goto('http://x/');
await pg.evaluate(async ({ parts, fog }) => {
  const T = await import('http://x/three.module.js');
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(2);
  r.setSize(1280, 720);
  document.body.append(r.domElement);
  const s = new T.Scene(), f = new T.Color('#' + fog);
  s.background = f;
  s.fog = new T.Fog(f, 250, 1500);
  s.add(new T.HemisphereLight('#dfe6ee', '#9a948c', 1.8));
  const sun = new T.DirectionalLight('#fff0d0', 2);
  sun.position.set(300, 500, 200);
  s.add(sun);
  const box = new T.BoxGeometry(1, 1, 1), ball = new T.SphereGeometry(0.5, 14, 10), rod = new T.CylinderGeometry(0.5, 0.5, 1, 18);
  rod.rotateZ(Math.PI / 2);
  const wedge = new T.BufferGeometry();
  // Roblox's wedge: tall at the back (+Z), sloping to the front.
  const v = [[-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5], [-.5, -.5, .5], [-.5, .5, .5], [.5, .5, .5]];
  wedge.setAttribute('position', new T.Float32BufferAttribute([0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4, 0, 4, 5, 0, 5, 1, 0, 3, 4, 1, 5, 2].flatMap((i) => v[i]), 3));
  wedge.computeVertexNormals();
  const mats = new Map(), sets = new Map();
  for (const p of parts) {
    const [shape, mat, color, see] = p, key = [shape, mat, color, see].join();
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(p.slice(4).map(Number));
  }
  for (const [key, list] of sets) {
    const [shape, mat, color, see] = key.split(','), t = +see;
    const m = mat === 'Neon' ? new T.MeshBasicMaterial({ color: '#' + color }) : new T.MeshLambertMaterial({ color: '#' + color, side: shape === 'Wedge' ? T.DoubleSide : T.FrontSide });
    if (t > 0) Object.assign(m, { transparent: true, opacity: 1 - t, depthWrite: false });
    const g = shape === 'Ball' ? ball : shape === 'Cylinder' ? rod : shape === 'Wedge' ? wedge : box;
    const im = new T.InstancedMesh(g, m, list.length), M = new T.Matrix4();
    im.frustumCulled = false;
    list.forEach((q, i) => {
      const [sx, sy, sz, x, y, z, a, b, c, d, e, f, g, h, k] = q;
      M.set(a * sx, b * sy, c * sz, x, d * sx, e * sy, f * sz, y, g * sx, h * sy, k * sz, z, 0, 0, 0, 1);
      im.setMatrixAt(i, M);
    });
    s.add(im);
  }
  window.shot = (p, t, fov) => {
    const c = new T.PerspectiveCamera(fov, 16 / 9, 0.3, 3000);
    c.position.set(...p);
    c.lookAt(...t);
    r.render(s, c);
  };
}, { parts, fog });
const shots = views.filter((v) => v !== 'cam').map((v) => { const [n, p, t, f] = v.split(':'); return [n, p.split(',').map(Number), t.split(',').map(Number), +(f ?? 70)]; });
if (cam && (!views.length || views.includes('cam'))) shots.push(['cam', cam.slice(0, 3), cam.slice(0, 3).map((k, i) => k + cam[i + 3]), cam[6]]);
if (parts.length) for (const [n, p, t, f] of shots) {
  await pg.evaluate(([p, t, f]) => window.shot(p, t, f), [p, t, f]);
  writeFileSync(`${out}_${n}.png`, await pg.screenshot());
}
for (const p of pages) {
  await pg.setViewportSize({ width: Math.round(p.w), height: Math.round(p.h) });
  await pg.setContent(`<style>*{box-sizing:border-box}div{position:absolute}</style><body style="margin:0;background:#5a5148;overflow:hidden">${p.html}</body>`);
  writeFileSync(`${out}_ui_${p.name}.png`, await pg.screenshot());
}
console.log(`${parts.length} parts, ${shots.length} views, ${pages.length} screens`);
await b.close();
