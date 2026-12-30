import * as THREE from 'three';
import type { EnemyDef } from '../../game/enemyDefs';
import { creatureModel, specFor } from '../creature3d';
import type { Built, Lod } from '../creature3d/kit';
import { loopOf } from '../creature3d/motion';
import { lookOf, PERSON_H, personModel, personSpec, posePerson, type Act, type Kit } from '../creature3d/people';
import { buildRig, type Spec } from '../creature3d/rigs';
import { ATK_ROWS, crowdDepth, surfaceMaterial, WALK_ROWS } from '../sculpt/material';

/**
 * Everyone and everything on foot, wheels or wings outside, as crowds of the sculpted models. Each kind's walk and
 * blow is baked once into a texture of joints; the graphics card bends every copy from it, so a horde of hundreds is
 * a draw call a kind. Close ones have the full model and a shadow, far ones a light one.
 */

export interface CrowdDraw {
  /** Its model: an enemy kind (with its def), or one of our own people. */
  kind: string;
  def?: EnemyDef;
  spec?: Spec;
  person?: { kit: Kit; body: string; look: number; act: Act };
  x: number;
  y: number;
  z: number;
  rot: number;
  /** Length (or for anything two-legged, height) in metres. */
  len: number;
  /** Where in its stride (whole strides), and how far through a blow (0..1). */
  phase: number;
  atk?: number;
  flash?: boolean;
  tint?: THREE.Color;
}

interface Herd {
  mesh: THREE.InstancedMesh;
  anim: THREE.InstancedBufferAttribute;
  scale: number;
  cap: number;
  n: number;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), WHITE = new THREE.Color(1, 1, 1);

/** The joints through a walk and a blow, a row a frame, three texels a joint. */
function bakePoses(b: Built, pose: (phase: number, atk: number) => void): THREE.DataTexture {
  const joints = b.sculpt.joints(), inv = b.mesh.skeleton.boneInverses, w = joints.length * 3, h = WALK_ROWS + ATK_ROWS;
  const d = new Float32Array(w * h * 4), rot = b.root.rotation.y, parent = b.root.parent;
  b.root.removeFromParent();
  b.root.rotation.y = 0;
  for (let r = 0; r < h; r++) {
    if (r < WALK_ROWS) pose(r / WALK_ROWS, 0);
    else pose(0, (r - WALK_ROWS) / (ATK_ROWS - 1));
    b.root.updateMatrixWorld(true);
    joints.forEach((j, i) => {
      const e = M.multiplyMatrices(j.matrixWorld, inv[i]).elements;
      for (let k = 0; k < 3; k++) d.set([e[k], e[4 + k], e[8 + k], e[12 + k]], (r * w + i * 3 + k) * 4);
    });
  }
  b.root.rotation.y = rot;
  parent?.add(b.root);
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

export class Crowd {
  readonly root = new THREE.Group();
  private herds = new Map<string, Herd>();
  private far = new Map<string, Built>();
  private ms = 0;
  /** How long it may spend each frame making models (milliseconds). */
  slice = 9;

  begin(): void {
    // (`__bakes`: a test asking for everything at once.)
    this.ms = (globalThis as unknown as { __bakes?: number }).__bakes ? 1e9 : this.slice;
    for (const h of this.herds.values()) h.n = 0;
    this.fresh = 0;
  }
  /** Made this frame (each has its poses worked out as it's made: one a frame is plenty). */
  private fresh = 0;

  /** Makes everything someone needs ahead of time; true once it's all there. */
  warm(d: CrowdDraw, ms: number): boolean {
    this.ms = ms;
    this.fresh = 0;
    return !!this.herd(d, 0) && ((this.fresh = 0), !!this.herd(d, 1));
  }

  /** Sculpts within this frame's allowance. */
  grown(b: Built): boolean {
    if (b.sculpt.ready) return true;
    if (this.ms <= 0) return false;
    const t = performance.now(), ok = b.grow(this.ms);
    this.ms -= performance.now() - t;
    return ok;
  }

  private model(d: CrowdDraw, lod: Lod): { built: Built; pose: (p: number, a: number) => void; tall: boolean } | null {
    if (d.person) {
      const p = d.person, b = personModel(lookOf(p.look, p.kit, p.body, '#c8a040'), lod, p.kit === 'soldier' ? 'rifle' : 'none');
      if (!this.grown(b)) return null;
      const j = b.sculpt.joints();
      return { built: b, tall: true, pose: (ph) => posePerson(j, b.man!, p.act, ph * (b.man!.body ? loopOf(p.act) : (Math.PI * 2) / 7.2), 0, 0, 0, { loop: true }) };
    }
    const spec = d.spec ?? specFor(d.kind, d.def);
    if (!spec) return null;
    if (lod === 0 || d.spec) {
      const key = `${d.kind}|${lod}`;
      let b = this.far.get(key);
      if (!b) this.far.set(key, (b = buildRig(spec, lod)));
      return this.grown(b) ? { built: b, pose: b.pose, tall: spec.rig === 'biped' } : null;
    }
    const t = performance.now(), m = creatureModel(d.kind, d.def, Math.max(0, this.ms));
    this.ms -= performance.now() - t;
    return m && { built: m.built, pose: m.built.pose, tall: spec.rig === 'biped' };
  }

  private herd(d: CrowdDraw, lod: Lod): Herd | null {
    const key = d.person ? `${d.person.kit}|${d.person.body}|${d.person.look}|${d.person.act}|${lod}` : `${d.kind}|${lod}`;
    let h = this.herds.get(key);
    if (h && h.n < h.cap) return h;
    let mesh: THREE.InstancedMesh, scale: number;
    const cap = h ? h.cap * 2 : d.person ? 8 : 16;
    if (h) {
      mesh = new THREE.InstancedMesh(h.mesh.geometry, h.mesh.material, cap);
      mesh.customDepthMaterial = h.mesh.customDepthMaterial;
      scale = h.scale;
    } else {
      if (this.fresh > 0 && this.ms < 1e8) return null;
      const m = this.model(d, lod);
      if (!m) return null;
      this.fresh++;
      const src = m.built.mesh.geometry, geo = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(src.attributes)) geo.setAttribute(k, a);
      geo.setIndex(src.index);
      const mat = surfaceMaterial({ scale: 1.5, bump: 1.1, glow: 2.2, dirt: 0.4, instanced: true });
      mat.u.uBones.value = bakePoses(m.built, m.pose);
      mesh = new THREE.InstancedMesh(geo, mat, cap);
      mesh.customDepthMaterial = crowdDepth(mat.u.uBones);
      src.computeBoundingBox();
      const b = src.boundingBox!;
      scale = d.person ? 1 / PERSON_H : 1 / Math.max(0.1, m.tall ? b.max.y : Math.max(b.max.x - b.min.x, (b.max.z - b.min.z) * 0.7));
    }
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    anim.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, WHITE);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (h) {
      (mesh.instanceMatrix.array as Float32Array).set(h.mesh.instanceMatrix.array as Float32Array);
      (mesh.instanceColor!.array as Float32Array).set(h.mesh.instanceColor!.array as Float32Array);
      (anim.array as Float32Array).set(h.anim.array as Float32Array);
      this.root.remove(h.mesh);
      h.mesh.dispose();
    }
    mesh.geometry.setAttribute('iAnim', anim);
    mesh.frustumCulled = false;
    mesh.castShadow = lod > 0;
    mesh.receiveShadow = lod > 0;
    this.root.add(mesh);
    h = { mesh, anim, scale, cap, n: h?.n ?? 0 };
    this.herds.set(key, h);
    return h;
  }

  /** Adds one, `near` with the full model. While its model's still being made, whichever of the two is ready serves. */
  add(d: CrowdDraw, ox: number, oz: number, near: boolean): void {
    const h = this.herd(d, near ? 1 : 0) ?? this.herd(d, near ? 0 : 1);
    if (!h) return;
    const i = h.n++, s = d.len * h.scale, atk = d.atk ?? 0, lunge = atk > 0 ? Math.sin(Math.PI * atk) * 0.15 * d.len : 0;
    M.compose(V.set(d.x - ox + Math.cos(d.rot) * lunge, d.z, d.y - oz + Math.sin(d.rot) * lunge), Q.setFromAxisAngle(UP, -d.rot), S.set(s, s, s));
    h.mesh.setMatrixAt(i, M);
    h.mesh.setColorAt(i, d.tint ?? WHITE);
    h.anim.setXYZW(i, d.phase - Math.floor(d.phase), Math.min(1, atk), d.flash ? 1 : 0, 0);
  }

  end(): void {
    for (const h of this.herds.values()) {
      h.mesh.count = h.n;
      h.mesh.visible = h.n > 0;
      if (!h.n) continue;
      h.mesh.instanceMatrix.needsUpdate = true;
      h.mesh.instanceColor!.needsUpdate = true;
      h.anim.needsUpdate = true;
    }
  }
}

/** Someone in a powered suit or a machine of ours, by the name its enemy cousin has. */
export const ownSpec = (o: Partial<Spec>): Spec => ({ ...personSpec(lookOf(0, 'crew', '#56603f', '#c8a040')), kit: undefined, hair: undefined, cut: undefined, ...o });
