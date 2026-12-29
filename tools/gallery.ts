import * as THREE from 'three';
import { ENEMIES } from '../src/game/enemyDefs';
import { specFor } from '../src/render/creature3d';
import { buildRig } from '../src/render/creature3d/rigs';

/** Contact sheets of the models, for checking them by eye: load the dev server and `import('/tools/gallery.ts')`. */
export function sheet(kinds: string[], o: { w?: number; h?: number; cols?: number; poses?: [number, number][]; yaw?: number; pitch?: number; lod?: 0 | 1 | 2 } = {}): { ms: number[]; tris: number[] } {
  document.body.innerHTML = '';
  const w = o.w ?? 1280, h = o.h ?? 720;
  const r = new THREE.WebGLRenderer({ antialias: true });
  r.setSize(w, h);
  r.shadowMap.enabled = true;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.setScissorTest(true);
  document.body.append(r.domElement);
  r.domElement.style.cssText = 'position:fixed;left:0;top:0;z-index:9999';
  const poses = o.poses ?? [[0.1, 0]];
  const n = kinds.length * poses.length, cols = o.cols ?? Math.ceil(Math.sqrt((n * w) / h)), rows = Math.ceil(n / cols);
  const cw = Math.floor(w / cols), ch = Math.floor(h / rows);
  const ms: number[] = [], tris: number[] = [];
  const pm = new THREE.PMREMGenerator(r);
  const env = new THREE.Scene();
  env.background = new THREE.Color('#8a92a0');
  env.add(new THREE.Mesh(new THREE.BoxGeometry(20, 1, 20).translate(0, 8, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' })), new THREE.Mesh(new THREE.BoxGeometry(20, 1, 20).translate(0, -8, 0), new THREE.MeshBasicMaterial({ color: '#4a3a28' })));
  const envT = pm.fromScene(env).texture;
  let i = 0;
  for (const k of kinds) {
    const s = specFor(k, ENEMIES[k]);
    if (!s) throw new Error(`no model for ${k}`);
    const t0 = performance.now();
    const b = buildRig(s, o.lod ?? 1);
    b.grow(1e9);
    ms.push(Math.round(performance.now() - t0));
    let t = 0;
    b.root.traverse((q) => {
      const m = q as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = m.receiveShadow = true;
        t += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
      }
    });
    tris.push(Math.round(t));
    const sc = new THREE.Scene();
    sc.background = new THREE.Color('#7d7468');
    sc.environment = envT;
    sc.environmentIntensity = 0.55;
    const sun = new THREE.DirectionalLight('#ffd9a8', 3.6);
    sun.position.set(6, 7, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.03;
    const sh = sun.shadow.camera;
    sh.left = sh.bottom = -5;
    sh.right = sh.top = 5;
    sc.add(sun, new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7a6a54', roughness: 1 })));
    sc.children[1].receiveShadow = true;
    sc.add(b.root);
    for (const [p, a] of poses) {
      b.pose(p, a);
      b.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(b.root, true), c = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2;
      const cam = new THREE.PerspectiveCamera(28, cw / ch, 0.1, 100);
      const yaw = o.yaw ?? 0.7, pit = o.pitch ?? 0.25, d = (R / Math.sin((28 * Math.PI) / 360)) * 0.86;
      cam.position.set(c.x + Math.cos(yaw) * Math.cos(pit) * d, c.y + Math.sin(pit) * d, c.z + Math.sin(yaw) * Math.cos(pit) * d);
      cam.lookAt(c);
      const x = (i % cols) * cw, y = h - (Math.floor(i / cols) + 1) * ch;
      r.setViewport(x, y, cw, ch);
      r.setScissor(x, y, cw, ch);
      r.render(sc, cam);
      i++;
    }
  }
  return { ms, tris };
}

/** The crew at work. */
export async function crew(acts: string[], o: { w?: number; h?: number; cols?: number; near?: number } = {}): Promise<unknown> {
  const { lookOf, personModel, posePerson } = await import('../src/render/creature3d/people');
  document.body.innerHTML = '';
  const w = o.w ?? 1280, h = o.h ?? 720, r = new THREE.WebGLRenderer({ antialias: true });
  r.setSize(w, h);
  r.shadowMap.enabled = true;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.setScissorTest(true);
  document.body.append(r.domElement);
  const kits = ['crew', 'soldier', 'officer', 'medic', 'engineer', 'cook', 'scientist', 'robot'] as const;
  const body = ['#4a5a6a', '#56603f', '#28303c', '#6a8a8a', '#3a4a66', '#8a8a90', '#5a6a7a', '#9a9080'];
  const cols = o.cols ?? 6, rows = Math.ceil(acts.length / cols), cw = Math.floor(w / cols), ch = Math.floor(h / rows), ms: number[] = [];
  acts.forEach((a, i) => {
    const t0 = performance.now(), k = i % 8, b = personModel(lookOf(i * 3 + 1, kits[k], body[k], '#d0a040'), 2, a === 'guard' ? 'rifle' : 'none');
    b.grow(1e9);
    ms.push(Math.round(performance.now() - t0), Math.round(b.mesh.geometry.index!.count / 3));
    const sc = new THREE.Scene();
    sc.background = new THREE.Color('#3a3e44');
    const sun = new THREE.DirectionalLight('#ffe0b8', 3);
    sun.position.set(4, 7, 5);
    sun.castShadow = true;
    sun.shadow.normalBias = 0.02;
    sc.add(new THREE.HemisphereLight('#c0d0f0', '#6a5040', 1.6), sun, new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5a5c60', roughness: 1 })));
    sc.children[2].receiveShadow = true;
    const c = b.sculpt.copy(b.mesh);
    posePerson(c.joints, b.man!, a as never, 0.9 + i, i);
    sc.add(c.root);
    const cam = new THREE.PerspectiveCamera(30, cw / ch, 0.05, 100), y = o.near ? 3 : 1.75, d = o.near ?? 7.6;
    cam.position.set(Math.cos(0.7) * d, y + (o.near ? 0.1 : 0.6), Math.sin(0.7) * d);
    cam.lookAt(0, y, 0);
    const x = (i % cols) * cw, yy = h - (Math.floor(i / cols) + 1) * ch;
    r.setViewport(x, yy, cw, ch);
    r.setScissor(x, yy, cw, ch);
    r.render(sc, cam);
  });
  return ms;
}
