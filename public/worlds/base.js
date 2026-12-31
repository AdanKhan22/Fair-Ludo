// What all three boards share: every square, yard and middle piece joined into one mesh with one painted picture on it.
import * as T from '../three.js';
import { Pile, at3, block } from '../kit.js';
const TRACK = []; for (const [r, c, dr, dc, n] of [[6, 1, 0, 1, 5], [5, 6, -1, 0, 6], [0, 7, 0, 1, 1], [0, 8, 1, 0, 6], [6, 9, 0, 1, 6], [7, 14, 0, 0, 1], [8, 14, 0, -1, 6], [9, 8, 1, 0, 6], [14, 7, 0, 0, 1], [14, 6, -1, 0, 6], [8, 5, 0, -1, 6], [7, 0, 0, 0, 1], [6, 0, 0, 0, 1]]) for (let i = 0; i < n; i++) TRACK.push([r + dr * i, c + dc * i]);
for (let i = 1; i < 6; i++) TRACK.push([7, i], [7, 14 - i], [i, 7], [14 - i, 7]);
const onBoard = (w) => [(w.x + 7.5) / 15, (w.z + 7.5) / 15];
export function top({ half, round, deep, soft, yard, yardRound, wobble = 0 }) {
  const p = new Pile(), yards = [], tile = block(half, half, round, deep, soft), big = block(yard, yard, yardRound, deep, soft * 1.3, 6); TRACK.forEach((t, i) => p.add(tile, { at: at3(t, wobble * (((i * 37) % 11) / 11 - 0.5)).toArray(), uv: onBoard })); for (const t of [[2.5, 2.5], [2.5, 11.5], [11.5, 11.5], [11.5, 2.5]]) { const from = p.p.length / 3; p.add(big, { at: at3(t).toArray(), uv: onBoard }); yards.push([from, p.p.length / 3, (t[1] + 0.5) / 15, (t[0] + 0.5) / 15]); }
  const m = 1.5 - soft; p.add(block(m, m, Math.min(round, 0.1), deep, soft), { uv: onBoard }); const g = p.done(), uv = g.attributes.uv, was = uv.array.slice();
  g.userData.tile = tile.attributes.position.count; // the squares come first, all alike, in the order of the ring and then the last lanes
  // Your colour sits at the bottom left, so the board turns. The four pictures turn back, so they are never upside down.
  g.userData.upright = (n) => { const c = [1, 0, -1, 0][n], s = [0, -1, 0, 1][n]; for (const [a, b, u, v] of yards) for (let i = a; i < b; i++) { const x = was[i * 2] - u, y = was[i * 2 + 1] - v; uv.setXY(i, u + x * c + y * s, v - x * s + y * c); } uv.needsUpdate = true; };
  return g;
}
export const star = (r, deep = 0.05) => { const s = [], g = new Pile(), pts = Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * 0.44 : r; return [Math.cos(a) * d, Math.sin(a) * d]; }), geo = new T.BufferGeometry(), face = (a, b, c) => s.push(...a, ...b, ...c); pts.forEach((p, i) => { const q = pts[(i + 1) % 10]; face([0, deep, 0], [q[0], deep * 0.35, q[1]], [p[0], deep * 0.35, p[1]]); face([p[0], deep * 0.35, p[1]], [q[0], deep * 0.35, q[1]], [q[0], 0, q[1]]); face([p[0], deep * 0.35, p[1]], [q[0], 0, q[1]], [p[0], 0, p[1]]); }); geo.setAttribute('position', new T.Float32BufferAttribute(s, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(s.length / 3 * 2), 2)); geo.computeVertexNormals(); g.add(geo); return g.done(); };
export const solid = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o });
export const still = (geo, mat, { cast = true, take = true } = {}) => { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = take; m.matrixAutoUpdate = false; m.updateMatrix(); return m; };
export const sunny = (scene, color, power, [x, y, z], wide) => { const s = new T.DirectionalLight(color, power); s.position.set(x, y, z); s.castShadow = true; Object.assign(s.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: 60 }); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.035; s.shadow.radius = 3; scene.add(s, s.target); return s; };
export const between = (a, b) => { const A = new T.Color(a), B = new T.Color(b), C = new T.Color(); return (x) => C.copy(A).lerp(B, x); };
