import * as THREE from 'three';
import { noise3 } from './sculpt';

/**
 * The layered material everything sculpted wears. Per vertex: colour with its occlusion baked in, how rough and how
 * metallic it is, whether it glows, and which surface pattern it has. The shader lays the pattern over the shape from
 * three sides (so nothing needs unwrapping): it bends the light, darkens the hollows, and wears the high edges of paint
 * and plate back to bright metal. Dirt gathers toward the ground and in the noise.
 *
 * For a crowd, `instanced` moves each copy with its own place in the walk or the blow, from a texture of baked bone
 * matrices, so a hundred of a kind are one draw call.
 */

const N = 256;
let maps: [THREE.DataTexture, THREE.DataTexture] | null = null;

/** Two tiling textures, a pattern in each channel: soft hide, scale, cloth, plate; rock, fur, shell, grime. */
function patterns(): [THREE.DataTexture, THREE.DataTexture] {
  if (maps) return maps;
  const P = 16;
  // Noise that wraps round the texture.
  const wn = (u: number, v: number, f: number, s: number): number => {
    const x = (u / N) * f, y = (v / N) * f, i = Math.floor(x), j = Math.floor(y);
    const h = (a: number, b: number): number => noise3(((a % f) + f) % f + 0.5 + s * 7, ((b % f) + f) % f + 0.5, s * 3.1);
    let a = x - i, b = y - j;
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    const p = h(i, j) * (1 - a) + h(i + 1, j) * a, q = h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a;
    return p * (1 - b) + q * b;
  };
  const fb = (u: number, v: number, f: number, s: number): number => wn(u, v, f, s) * 0.55 + wn(u, v, f * 2, s + 1) * 0.3 + wn(u, v, f * 4, s + 2) * 0.15;
  // Cells: how far to the nearest and the next point of a jittered lattice.
  const cell = (u: number, v: number, f: number, s: number, sy = 1): [number, number] => {
    const x = (u / N) * f, y = (v / N) * f * sy, fy = f * sy, i = Math.floor(x), j = Math.floor(y);
    let a = 9, b = 9;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const ci = (((i + p) % f) + f) % f, cj = (((j + q) % fy) + fy) % fy;
      const dx = i + p + 0.5 + 0.38 * noise3(ci * 3.3 + s, cj * 5.1, 1.5) - x, dy = j + q + 0.5 + 0.38 * noise3(ci * 4.7, cj * 2.9 + s, 7.5) - y;
      const d = Math.hypot(dx, dy);
      if (d < a) {
        b = a;
        a = d;
      } else if (d < b) b = d;
    }
    return [a, b];
  };
  // Plate: straight scratches, some deep, most hair-fine, and a scatter of soft-edged chips.
  const wear = new Float32Array(N * N), dot = (x: number, y: number, v: number): void => {
    const i = (((Math.round(y) % N) + N) % N) * N + (((Math.round(x) % N) + N) % N);
    wear[i] = Math.max(wear[i], v);
  };
  for (let i = 0; i < 70; i++) {
    const h = (k: number): number => 0.5 + 0.5 * noise3(i * 1.7 + k * 13.1, k * 5.3 + 0.5, 3.3), len = 8 + h(1) * h(2) * 110, a = h(3) * 6.28, x = h(4) * N * 3, y = h(5) * N * 3, v = 0.03 + h(6) * h(7) * h(8) * 0.24;
    for (let q = 0; q < len; q += 0.7) dot(x + Math.cos(a) * q, y + Math.sin(a) * q, v * Math.sin((q / len) * Math.PI));
  }
  for (let i = 0; i < 46; i++) {
    const h = (k: number): number => 0.5 + 0.5 * noise3(i * 2.3 + k * 9.7, k * 3.1 + 0.5, 8.1), x = h(1) * N * 3, y = h(2) * N * 3, r = 1 + h(3) * h(4) * 5;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) dot(x + a, y + b, Math.max(0, 1 - Math.hypot(a, b * 1.4) / r) * 0.12);
  }
  // (Softened, or a texture this coarse shows its steps up close.)
  for (let k = 0; k < 2; k++) {
    const src = wear.slice(), g = (x: number, y: number): number => src[((y + N) % N) * N + ((x + N) % N)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) wear[y * N + x] = (g(x, y) * 4 + (g(x - 1, y) + g(x + 1, y) + g(x, y - 1) + g(x, y + 1)) * 2 + g(x - 1, y - 1) + g(x + 1, y - 1) + g(x - 1, y + 1) + g(x + 1, y + 1)) / 16;
  }
  const A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4);
  const put = (t: Uint8Array, i: number, v: number): void => void (t[i] = Math.max(0, Math.min(255, Math.round(v * 255))));
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) {
    const i = (v * N + u) * 4;
    // Hide: soft folds and fine pores (never cracks: cracked skin reads as stone).
    put(A, i, 0.62 + fb(u, v, 7, 1) * 0.2 + wn(u, v, 64, 9) * 0.05);
    // Scales in offset rows, each domed and lapped over the next.
    const row = Math.floor((v / N) * P), fx = (((u / N) * P + (row % 2) * 0.5) % 1) - 0.5, fy = ((v / N) * P) % 1;
    const sc = Math.max(0, 1 - Math.hypot(fx * 1.7, fy * 1.05 - 0.15));
    put(A, i + 1, 0.12 + Math.pow(sc, 0.6) * 0.8 + wn(u, v, 32, 3) * 0.06);
    // Woven cloth, creased.
    const wv = Math.sin((u / N) * Math.PI * 2 * 40) * Math.sin((v / N) * Math.PI * 2 * 40);
    put(A, i + 2, 0.52 + wv * 0.014 + fb(u, v, 5, 5) * 0.62);
    put(A, i + 3, 0.68 + fb(u, v, 5, 13) * 0.16 + wn(u, v, 96, 17) * 0.03 - wear[v * N + u]);
    const [r1, r2] = cell(u, v, 6, 4);
    put(B, i, 0.45 + fb(u, v, 5, 21) * 0.55 + Math.min(0.2, (r2 - r1) * 0.5) - 0.1);
    put(B, i + 1, 0.5 + wn(u, v * 0.25 + 0.001, 64, 31) * 0.3 + fb(u, v, 24, 33) * 0.35);
    const [c1, c2] = cell(u, v, 9, 8);
    put(B, i + 2, 0.72 + Math.min(0.2, (c2 - c1) * 1.4) - 0.12 + wn(u, v, 32, 41) * 0.05 - (c1 < 0.09 ? 0.3 : 0));
    put(B, i + 3, 0.5 + fb(u, v, 4, 51) * 0.6);
  }
  const mk = (d: Uint8Array): THREE.DataTexture => {
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return (maps = [mk(A), mk(B)]);
}

export interface SurfaceOpts {
  /** Pattern repeats per model unit. */
  scale?: number;
  /** How deep the pattern cuts. */
  bump?: number;
  /** Instanced crowds: baked bones. */
  instanced?: boolean;
  /** How bright glowing parts burn. */
  glow?: number;
  /** Grime toward the ground (0 none). */
  dirt?: number;
  dirtColor?: string;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  /** Lay the patterns out over the world, not each copy (for a ship built of repeated parts). */
  world?: boolean;
}

export interface SurfaceUniforms {
  uBones: { value: THREE.DataTexture | null };
  uGlow: { value: number };
  uFlash: { value: number };
}

export type SurfaceMaterial = THREE.MeshStandardMaterial & { u: SurfaceUniforms };

/** Rows of the bone texture: the walk's frames, then the blow's. */
export const WALK_ROWS = 16, ATK_ROWS = 8;

const BONES_GLSL = /* glsl */ `
uniform sampler2D uBones;
attribute vec4 iAnim;
mat4 boneRow(float b, float row) {
  vec4 a = texelFetch(uBones, ivec2(int(b) * 3, int(row)), 0), c = texelFetch(uBones, ivec2(int(b) * 3 + 1, int(row)), 0), d = texelFetch(uBones, ivec2(int(b) * 3 + 2, int(row)), 0);
  return mat4(vec4(a.x, c.x, d.x, 0.0), vec4(a.y, c.y, d.y, 0.0), vec4(a.z, c.z, d.z, 0.0), vec4(a.w, c.w, d.w, 1.0));
}
mat4 poseOf() {
  float r0, r1, k;
  if (iAnim.y > 0.001) { float f = iAnim.y * ${ATK_ROWS - 1}.0; r0 = floor(f); k = f - r0; r1 = min(${ATK_ROWS - 1}.0, r0 + 1.0); r0 += ${WALK_ROWS}.0; r1 += ${WALK_ROWS}.0; }
  else { float f = fract(iAnim.x) * ${WALK_ROWS}.0; r0 = floor(f); k = f - r0; r0 = mod(r0, ${WALK_ROWS}.0); r1 = mod(r0 + 1.0, ${WALK_ROWS}.0); }
  mat4 m = mat4(0.0);
  for (int i = 0; i < 4; i++) { float w = skinWeight[i]; if (w > 0.0) m += w * ((1.0 - k) * boneRow(skinIndex[i], r0) + k * boneRow(skinIndex[i], r1)); }
  return m;
}`;

function patchBones(v: string, normals: boolean): string {
  v = v.replace('#include <common>', `#include <common>\nattribute vec4 skinIndex; attribute vec4 skinWeight;\n${BONES_GLSL}`);
  if (normals) v = v.replace('#include <beginnormal_vertex>', 'mat4 pm = poseOf();\nvec3 objectNormal = mat3(pm) * normal;').replace('#include <begin_vertex>', 'vec3 transformed = (pm * vec4(position, 1.0)).xyz;');
  else v = v.replace('#include <begin_vertex>', 'vec3 transformed = (poseOf() * vec4(position, 1.0)).xyz;');
  return v;
}

export function surfaceMaterial(o: SurfaceOpts = {}): SurfaceMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 1, vertexColors: true, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1, depthWrite: !o.transparent }) as SurfaceMaterial;
  const [a, b] = patterns();
  m.u = { uBones: { value: null }, uGlow: { value: o.glow ?? 1.6 }, uFlash: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.u, {
      uPatA: { value: a }, uPatB: { value: b }, uScale: { value: o.scale ?? 1.4 }, uBump: { value: o.bump ?? 1 }, uDirt: { value: o.dirt ?? 0.35 }, uDirtCol: { value: new THREE.Color(o.dirtColor ?? '#6a5238') },
    });
    let v = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surf; varying vec4 vSurf; varying vec3 vRest; varying float vFlash; varying vec3 vRestN;\nflat varying float vPat;\nvarying vec3 vTint;')
      .replace('#include <color_vertex>', `#include <color_vertex>\nvColor.rgb *= vColor.rgb; vSurf = vec4(surf.xyz, floor(surf.w * 255.0 / 16.0 + 0.5)); vPat = vSurf.w; ${o.world ? 'mat4 wm = modelMatrix;\n#ifdef USE_INSTANCING\nwm = modelMatrix * instanceMatrix;\n#endif\nvRest = (wm * vec4(position, 1.0)).xyz; vRestN = mat3(wm) * normal;' : 'vRest = position; vRestN = normal;'} vFlash = ${o.instanced ? 'iAnim.z' : '0.0'};
vTint = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
vColor.rgb = color.rgb * color.rgb;\nvTint = instanceColor.xyz;\n#endif`);
    if (o.instanced) v = patchBones(v, true);
    s.vertexShader = v;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vSurf; varying vec3 vRest; varying vec3 vRestN; varying float vFlash;
flat varying float vPat;
varying vec3 vTint;
uniform sampler2D uPatA; uniform sampler2D uPatB; uniform float uScale, uBump, uDirt, uGlow, uFlash; uniform vec3 uDirtCol;
float pat(vec2 q, float t) {
  if (t < 4.5) { vec4 A = texture2D(uPatA, q); return t < 1.5 ? A.x : t < 2.5 ? A.y : t < 3.5 ? A.z : A.w; }
  vec4 B = texture2D(uPatB, q); return t < 5.5 ? B.x : t < 6.5 ? B.y : B.z;
}
float gPat = 0.5; float gGrime = 0.5;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= vTint;
{
  vec3 w = pow(abs(normalize(vRestN)), vec3(4.0)); w /= w.x + w.y + w.z; vec3 q = vRest * uScale; float t = vPat;
  if (t < 0.5) gPat = 0.5; else gPat = w.x * pat(q.zy, t) + w.y * pat(q.xz, t) + w.z * pat(q.xy, t);
  gGrime = w.x * texture2D(uPatB, q.zy * 0.31).w + w.y * texture2D(uPatB, q.xz * 0.31).w + w.z * texture2D(uPatB, q.xy * 0.31).w;
  float isGlow = vSurf.z;
  float hollow = t < 0.5 ? 1.0 : t < 1.5 ? mix(0.8, 1.12, gPat) : t > 2.5 && t < 3.5 ? mix(0.76, 1.14, gPat) : mix(0.62, 1.18, gPat);
  vec3 c = diffuseColor.rgb * hollow * (t < 0.5 ? 1.0 : mix(0.86, 1.12, gGrime));
  float dirt = clamp((gGrime - 0.42) * 2.2, 0.0, 1.0) * uDirt * (t < 0.5 ? 0.2 : 1.0) * (0.55 + 0.45 * clamp(1.0 - vRest.y * 0.9, 0.0, 1.0));
  c = mix(c, uDirtCol * (0.4 + 0.6 * gPat), dirt * (1.0 - isGlow));
  diffuseColor.rgb = mix(c, diffuseColor.rgb, isGlow);
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.x + (0.5 - gPat) * 0.45 + (gGrime - 0.5) * 0.25, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y * clamp(1.25 - gGrime * 0.6, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', `
{
  float t = vPat, fade = clamp(1.5 - fwidth(vRest.x + vRest.y + vRest.z) * uScale * 22.0, 0.0, 1.0);
  if (t > 0.5 && fade > 0.0) {
    // The pattern's slope, on whichever side of the shape faces most.
    vec3 aN = abs(vRestN), q = vRest * uScale;
    vec2 u = aN.y > aN.x && aN.y > aN.z ? q.xz : aN.x > aN.z ? q.zy : q.xy;
    float h0 = pat(u, t);
    vec2 dh = vec2(pat(u + dFdx(u), t) - h0, pat(u + dFdy(u), t) - h0) * 0.05 * uBump / uScale * (t < 1.5 ? 0.4 : 1.0) * fade;
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection;
    float units = length(sx) / max(1e-6, length(dFdx(vRest)));
    vec3 g = sign(det) * (dh.x * r1 + dh.y * r2) * units;
    normal = normalize(abs(det) * normal - g);
  }
}`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor.rgb * vSurf.z * uGlow;
totalEmissiveRadiance += vec3(1.0, 0.75, 0.6) * max(vFlash, uFlash) * 0.6;`);
  };
  m.customProgramCacheKey = () => `surf${o.instanced ? 'i' : ''}${o.world ? 'w' : ''}`;
  return m;
}

/** What an instanced crowd casts its shadow with (bent by the same bones). */
export function crowdDepth(bones: { value: THREE.DataTexture | null }): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.uniforms.uBones = bones;
    s.vertexShader = patchBones(s.vertexShader, false);
  };
  m.customProgramCacheKey = () => 'crowd';
  return m;
}
