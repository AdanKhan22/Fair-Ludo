// Shared tools for the three worlds: loading pictures, building shapes, and joining many shapes into one.
import * as T from './three.js';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mixed = (a, b, x) => a + (b - a) * x, part = (t, a, b) => clamp((t - a) / (b - a));
export const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10); // starts and stops without a jolt
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), at3 = ([r, c], y = 0) => V(c - 7, y, r - 7);
export const chance = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };

export async function picture(name, { data, repeat, sharp = 4 } = {}) { // decoded off the main thread
  const r = await fetch(`/worlds/${name}`); if (!r.ok) throw Error(`${name} ${r.status}`);
  const t = new T.Texture(await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.flipY = false; t.anisotropy = sharp; if (!data) t.colorSpace = T.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); } t.needsUpdate = true; return t;
}
export async function sky(gl, name) { // a photographed place, for reflections
  const r = await fetch(`/worlds/${name}`); if (!r.ok) throw Error(`${name} ${r.status}`); const b = new Uint8Array(await r.arrayBuffer()), f = new Float32Array(b.length);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4, o = ((127 - y) * 256 + x) * 4, k = 2 ** (b[i + 3] - 136); f[o] = b[i] * k; f[o + 1] = b[i + 1] * k; f[o + 2] = b[i + 2] * k; f[o + 3] = 1; }
  const t = new T.DataTexture(f, 256, 128, undefined, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.needsUpdate = true; const p = new T.PMREMGenerator(gl), e = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); return e;
}
// Joins shapes that share a material, so the graphics card draws them all in one go.
const O = new T.Object3D(), C = new T.Color(), N3 = new T.Matrix4(), v = V();
export class Pile {
  p = []; n = []; u = []; c = []; i = [];
  add(geo, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, color = '#ffffff', uv } = {}) {
    O.position.set(...at); O.rotation.set(...turn); if (Array.isArray(size)) O.scale.set(...size); else O.scale.setScalar(size); O.updateMatrix(); N3.copy(O.matrix).invert().transpose(); C.set(color); const base = this.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, K = geo.attributes.color;
    for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(O.matrix); this.p.push(v.x, v.y, v.z); const w = v.clone(); v.fromBufferAttribute(N, k).transformDirection(N3); this.n.push(v.x, v.y, v.z); this.u.push(...(uv ? uv(w, v, U?.getX(k) ?? 0, U?.getY(k) ?? 0) : [U?.getX(k) ?? 0, U?.getY(k) ?? 0])); this.c.push(C.r * (K?.getX(k) ?? 1), C.g * (K?.getY(k) ?? 1), C.b * (K?.getZ(k) ?? 1)); }
    if (geo.index) for (const k of geo.index.array) this.i.push(base + k); else for (let k = 0; k < P.count; k++) this.i.push(base + k); return this;
  }
  done() { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g; }
}
export const fold = (k) => (w, n) => (Math.abs(n.y) > 0.6 ? [w.x * k, w.z * k] : Math.abs(n.x) > Math.abs(n.z) ? [w.z * k, w.y * k] : [w.x * k, w.y * k]); // photographs wrapped over any shape
// A block with rounded corners and soft edges, using few triangles.
export function block(hx, hz, r, deep, soft, seg = 3) {
  const line = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= seg; k++) { const a = (a0 + k / seg) * Math.PI / 2; line.push([sx * (hx - r), sz * (hz - r), Math.cos(a), Math.sin(a)]); }
  const n = line.length, rows = [[-soft, 0, 0, 1], [-soft * 0.3, -soft * 0.3, 0.7, 0.7], [0, -soft, 1, 0], [0, -deep, 1, 0]], p = [], m = [], q = [], u = [];
  rows.forEach(([o, y, out, up]) => line.forEach(([x, z, c, s]) => { p.push(x + c * (r + o), y, z + s * (r + o)); m.push(c * out, up, s * out); u.push(0, 0); })); p.push(0, 0, 0); m.push(0, 1, 0); u.push(0, 0); const mid = rows.length * n;
  for (let k = 0; k < n; k++) { const j = (k + 1) % n; q.push(mid, j, k); for (let a = 0; a < rows.length - 1; a++) q.push(a * n + k, a * n + j, (a + 1) * n + j, a * n + k, (a + 1) * n + j, (a + 1) * n + k); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(m, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(q); return g;
}
export const turnedOn = (line, seg = 28) => new T.LatheGeometry(line.map((p) => new T.Vector2(...p)), seg);
export const ring = (r, t, y = 0, seg = 28) => { const g = new T.TorusGeometry(r, t, 5, seg); g.rotateX(Math.PI / 2).translate(0, y, 0); return g; };
export function cube(a, r, seg = 4) { const g = new T.BoxGeometry(a, a, a, seg, seg, seg), P = g.attributes.position, N = g.attributes.normal, h = a / 2 - r; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const c = V(clamp(v.x, -h, h), clamp(v.y, -h, h), clamp(v.z, -h, h)), d = v.sub(c); if (d.lengthSq() > 1e-9) d.normalize(); else d.fromBufferAttribute(N, i); P.setXYZ(i, c.x + d.x * r, c.y + d.y * r, c.z + d.z * r); N.setXYZ(i, d.x, d.y, d.z); } return g; }
// Rough rocks: a ball pushed in and out.
export function boulder(seed, detail = 1, rough = 0.28) { const g = new T.IcosahedronGeometry(1, detail), P = g.attributes.position, r = chance(seed), k = [r() * 9, r() * 9, r() * 9]; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const s = 1 + rough * (Math.sin(v.x * 2.3 + k[0]) + Math.sin(v.y * 2.9 + k[1]) + Math.sin(v.z * 2.6 + k[2])) / 1.6; P.setXYZ(i, v.x * s, v.y * s, v.z * s); } g.computeVertexNormals(); return g; }
export const wipe = (s) => s.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); } o.dispose?.(); });
