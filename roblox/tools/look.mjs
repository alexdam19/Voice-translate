// Draws a dump from tools/studio.luau with three.js, to look at the game without Studio. The light and materials are
// only roughly Roblox's. Usage: node tools/look.mjs <dump.txt> <out prefix> [name:x,y,z:tx,ty,tz:fov ...]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dump, out, ...views] = process.argv.slice(2);
const lines = readFileSync(dump, 'utf8').split('\n');
const parts = [], pages = [], lights = [];
let cam = null, fog = 'a89878', page = null;
for (const l of lines) {
  if (l.startsWith('P ')) parts.push(l.split(' ').slice(1));
  else if (l.startsWith('L ')) lights.push(l.split(' ').slice(1));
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
await pg.evaluate(async ({ parts, fog, lights }) => {
  const T = await import('http://x/three.module.js');
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(2);
  r.setSize(1280, 720);
  document.body.append(r.domElement);
  const s = new T.Scene(), f = new T.Color('#' + fog);
  s.background = f;
  s.fog = new T.Fog(f, 250, 1500);
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.15;
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  s.add(new T.HemisphereLight('#cfdcea', '#8a7f70', 1.5));
  const sun = new T.DirectionalLight('#ffe2b8', 3.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 1, far: 1400 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.12;
  s.add(sun, sun.target);
  // The lamps nearest the camera, up to as many as a shader will take.
  const lamps = [];
  const light = (at) => {
    for (const l of lamps.splice(0)) s.remove(l, l.target ?? l);
    const near = lights.map((q) => [(q[5] - at[0]) ** 2 + (q[6] - at[1]) ** 2 + (q[7] - at[2]) ** 2, q]).sort((a, b) => a[0] - b[0]).slice(0, 14);
    for (const [, [kind, color, range, bright, angle, x, y, z, dx, dy, dz]] of near) {
      const l = kind === 'PointLight' ? new T.PointLight('#' + color, bright * 60, +range, 1.6) : new T.SpotLight('#' + color, bright * 90, range * 1.3, Math.min(1.4, (angle / 2) * Math.PI / 180), 0.8, 1.5);
      l.position.set(+x, +y, +z);
      if (l.target) { l.target.position.set(+x + +dx, +y + +dy, +z + +dz); s.add(l.target); }
      s.add(l);
      lamps.push(l);
    }
  };
  // Grain for each of Roblox's materials, worked out from where a point is on the part.
  const GRAIN = {
    Metal: 'g = 0.10 * n(vec3(q.x * 0.6, q.y * 9.0, q.z * 0.6)) + 0.10 * n(q * 1.1) - 0.10;',
    DiamondPlate: 'vec2 d = abs(fract(uv * 1.6 + vec2(floor(uv.y * 1.6) * 0.5, 0.0)) - 0.5); g = (d.x * 0.7 + d.y * 1.6 < 0.34 ? 0.13 : -0.05) + 0.06 * n(q * 2.0) - 0.03;',
    CorrodedMetal: 'g = 0.42 * n(q * 0.9) * n(q * 3.0 + 5.0) - 0.13;',
    Leather: 'g = 0.10 * n(q * 9.0) - 0.05;', Fabric: 'g = 0.12 * (sin(uv.x * 40.0) * sin(uv.y * 40.0));', Rubber: 'g = (fract(uv.y * 2.5) < 0.25 ? -0.05 : 0.03) + 0.05 * n(q * 6.0);',
    Sand: 'g = 0.14 * n(vec3(q.x * 0.35 + n(q * 0.08) * 3.0, q.y, q.z * 0.08)) + 0.10 * n(q * 2.4) - 0.12;', Slate: 'g = 0.20 * n(q * 0.5) * n(q * 1.6) + 0.10 * n(q * 3.0) - 0.12;', Rock: 'g = 0.3 * n(q * 0.35) + 0.12 * n(q * 1.8) - 0.2;',
    Ground: 'g = 0.2 * n(q * 0.3) + 0.14 * n(q * 1.7) - 0.17;', Concrete: 'g = 0.1 * n(q * 0.6) + 0.06 * n(q * 5.0) - 0.08;', Asphalt: 'g = 0.12 * n(q * 5.0) - 0.06;', Glass: '',
  };
  const rough = { Metal: [0.5, 0.45], DiamondPlate: [0.5, 0.5], CorrodedMetal: [0.9, 0.2], Leather: [0.55, 0], Glass: [0.1, 0.1] };
  const surface = (mat, o) => {
    const [ro, me] = rough[mat] ?? [0.92, 0], m = new T.MeshStandardMaterial({ ...o, roughness: ro, metalness: me * 0.5 });
    const g = GRAIN[mat] ?? 'g = 0.06 * n(q * 1.5) - 0.03;';
    m.onBeforeCompile = (k) => {
      k.vertexShader = k.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ; varying vec3 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vQ = position * sc + instanceMatrix[3].xyz; vK = abs(normal);');
      k.fragmentShader = k.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vQ; varying vec3 vK;
float h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 q = vQ; vec2 uv = vK.y > 0.5 ? q.xz : vK.x > 0.5 ? q.zy : q.xy; float g = 0.0; ${g} float far = clamp(1.0 - vFogDepth / 700.0, 0.15, 1.0); diffuseColor.rgb *= 1.0 + g * 2.0 * far; }`);
    };
    m.customProgramCacheKey = () => mat;
    return m;
  };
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
    const m = mat === 'Neon' ? new T.MeshBasicMaterial({ color: '#' + color }) : surface(mat, { color: '#' + color, side: shape === 'Wedge' ? T.DoubleSide : T.FrontSide });
    if (t > 0) Object.assign(m, { transparent: true, opacity: 1 - t, depthWrite: false });
    const g = shape === 'Ball' ? ball : shape === 'Cylinder' ? rod : shape === 'Wedge' ? wedge : box;
    const im = new T.InstancedMesh(g, m, list.length), M = new T.Matrix4();
    im.frustumCulled = false;
    im.castShadow = mat !== 'Neon' && t < 0.3;
    im.receiveShadow = true;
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
    light(p);
    sun.target.position.set(...p);
    sun.position.set(p[0] + 260, p[1] + 420, p[2] + 330);
    r.render(s, c);
  };
}, { parts, fog, lights });
const shots = views.filter((v) => v !== 'cam').map((v) => { const [n, p, t, f] = v.split(':'); return [n, p.split(',').map(Number), t.split(',').map(Number), +(f ?? 70)]; });
if (cam && (!views.length || views.includes('cam'))) shots.push(['cam', cam.slice(0, 3), cam.slice(0, 3).map((k, i) => k + cam[i + 3]), cam[6]]);
// The screen's own interface goes over what the player's camera sees, when both are there.
let behind = '#5a5148';
if (parts.length) for (const [n, p, t, f] of shots) {
  await pg.evaluate(([p, t, f]) => window.shot(p, t, f), [p, t, f]);
  const png = await pg.screenshot();
  writeFileSync(`${out}_${n}.png`, png);
  if (n === 'cam') behind = `url(data:image/png;base64,${png.toString('base64')}) center/cover`;
}
for (const p of pages) {
  await pg.setViewportSize({ width: Math.round(p.w), height: Math.round(p.h) });
  await pg.setContent(`<style>*{box-sizing:border-box}div{position:absolute}</style><body style="margin:0;background:${p.name === 'Ironcrawl' ? behind : '#5a5148'};overflow:hidden">${p.html}</body>`);
  writeFileSync(`${out}_ui_${p.name}.png`, await pg.screenshot());
}
console.log(`${parts.length} parts, ${shots.length} views, ${pages.length} screens`);
await b.close();
