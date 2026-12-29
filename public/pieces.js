// The pieces. All sixteen are drawn together: one batch for the bodies, one for the trim, one for each kind of head.
import * as T from './three.js';
import { V, block, clamp, mixed, part, Pile, ring, turnedOn } from './kit.js';

// How every piece shape is described: the outline from foot to neck as [how wide, how high], and where the head sits.
export class Shape {
  constructor({ line, head, heads, trim, trimMat, bodyMat, headMat, round = 28, size = 1, wear = {} }) {
    Object.assign(this, { line, head, heads, trim, trimMat, bodyMat, headMat, size, wear }); this.body = turnedOn(line, round);
    this.far = [0]; for (let i = 1; i < line.length; i++) this.far.push(this.far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); this.tall = line.at(-1)[1];
  }
  at(u) { const { line: p, far } = this, d = clamp(u) * far.at(-1); let i = 1; while (i < p.length - 1 && far[i] < d) i++; const f = part(d, far[i - 1], far[i]); return [mixed(p[i - 1][0], p[i][0], f), mixed(p[i - 1][1], p[i][1], f)]; }
  surface(u, a, inside = 0) { const [r, y] = this.at(u); return V(Math.sin(a) * r * (1 - inside * 0.35), y - (y - this.tall * 0.5) * inside * 0.1, Math.cos(a) * r * (1 - inside * 0.35)); }
}
// Heads for the four colours: a ball, a cone, a block and a cut stone, so nobody has to tell colours apart.
export function fourHeads(r, soft = 24) {
  const cone = turnedOn([[0, -r * 0.8], [r * 0.92, -r * 0.72], [r * 1.02, -r * 0.55], [r * 0.92, -r * 0.36], [r * 0.12, r * 1.15], [0, r * 1.2]].map(([a, b]) => [a, b]), soft), box = block(r * 0.86, r * 0.86, r * 0.24, r * 1.6, r * 0.14).translate(0, r * 0.8, 0).rotateY(Math.PI / 4), gem = new T.OctahedronGeometry(r * 1.22).rotateY(0.4); gem.scale(1, 1.05, 1);
  return [new T.SphereGeometry(r, soft, 16), cone, box, gem];
}
// What the shop sells, worn on any theme's piece.
const extras = {
  cat: (r) => { const p = new Pile(); for (const k of [-1, 1]) p.add(new T.ConeGeometry(r * 0.42, r * 0.85, 14), { at: [k * r * 0.62, r * 1.0, 0], turn: [0, 0, -k * 0.4], size: [1, 1, 0.55] }); return p.done(); },
  robot: (r) => { const p = new Pile(); p.add(ring(r * 1.08, r * 0.1), {}); p.add(new T.CylinderGeometry(r * 0.05, r * 0.05, r * 0.7, 8), { at: [0, r * 1.4, 0] }); p.add(new T.SphereGeometry(r * 0.16, 14, 10), { at: [0, r * 1.8, 0] }); for (const k of [-1, 1]) p.add(new T.CylinderGeometry(r * 0.26, r * 0.26, r * 0.2, 14), { at: [k * r * 1.12, 0, 0], turn: [0, 0, Math.PI / 2] }); return p.done(); },
  crown: (r) => { const p = new Pile(); p.add(new T.CylinderGeometry(r * 0.78, r * 0.68, r * 0.34, 28), { at: [0, r * 0.98, 0] }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; p.add(new T.ConeGeometry(r * 0.2, r * 0.5, 4), { at: [Math.sin(a) * r * 0.68, r * 1.36, Math.cos(a) * r * 0.68] }).add(new T.SphereGeometry(r * 0.08, 8, 6), { at: [Math.sin(a) * r * 0.68, r * 1.63, Math.cos(a) * r * 0.68] }); } return p.done(); },
};
const GOLD = () => new T.MeshStandardMaterial({ color: '#f0bd3a', metalness: 1, roughness: 0.24, vertexColors: true }), STEEL = () => new T.MeshStandardMaterial({ color: '#c9ced8', metalness: 1, roughness: 0.28, vertexColors: true });
const O = new T.Object3D(), NONE = new T.Matrix4().makeScale(0, 0, 0), MAX = 16;

export class Crew {
  constructor(scene, shape, paint) {
    this.scene = scene; this.shape = shape; this.paint = paint.map((c) => new T.Color(c)); this.pools = new Map(); this.list = new Map();
    const pool = (k, geo, mat) => { const m = new T.InstancedMesh(geo, mat, MAX); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = MAX; for (let i = 0; i < MAX; i++) { m.setMatrixAt(i, NONE); m.setColorAt(i, new T.Color('#fff')); } m.visible = false; scene.add(m); this.pools.set(k, m); return m; };
    pool('body', shape.body, shape.bodyMat); pool('trim', shape.trim, shape.trimMat); shape.heads.forEach((g, k) => pool(`head${k}`, g, shape.headMat)); const see = shape.bodyMat.clone(); see.transparent = true; see.opacity = 0.42; see.roughness = 0.1; pool('ghost', shape.body, see); const seeHead = shape.headMat.clone(); seeHead.transparent = true; seeHead.opacity = 0.5; shape.heads.forEach((g, k) => pool(`ghosthead${k}`, g, seeHead));
    const worn = (k, mat) => { const [r, y] = shape.wear[k] ?? [0.24, 0]; pool(k, extras[k](r).translate(0, y, 0), mat); }; worn('cat', shape.headMat); worn('robot', STEEL()); worn('crown', GOLD());
  }
  set(all) { // all: [{ key, colour, skin, ... }]
    this.list.clear(); for (const m of this.pools.values()) { m.visible = false; for (let i = 0; i < MAX; i++) m.setMatrixAt(i, NONE); }
    all.forEach((q, i) => { const ghost = q.skin === 'ghost', use = [ghost ? 'ghost' : 'body', 'trim', `${ghost ? 'ghosthead' : 'head'}${q.colour}`]; if (['cat', 'robot', 'crown'].includes(q.skin)) use.push(q.skin); const p = { ...q, i, use, pos: V(), size: 1, squash: 1, turn: 0, over: 0, hidden: false }; this.list.set(q.key, p); for (const k of use) { const m = this.pools.get(k); m.visible = true; if (k !== 'trim' && k !== 'robot' && k !== 'crown') { m.setColorAt(i, this.paint[q.colour]); m.instanceColor.needsUpdate = true; } } });
    this.sync();
  }
  sync() { for (const p of this.list.values()) { const s = p.size * this.shape.size; if (p.hidden) O.matrix.copy(NONE); else { O.position.copy(p.pos); O.rotation.set(p.over, p.turn, 0); O.scale.set(s / Math.sqrt(p.squash), s * p.squash, s / Math.sqrt(p.squash)); if (p.over) { O.position.y += s * 0.65 * (1 - Math.cos(p.over)); O.position.z -= s * 0.65 * Math.sin(p.over); } O.updateMatrix(); } for (const k of p.use) this.pools.get(k).setMatrixAt(p.i, k === 'trim' || k === 'body' || k === 'ghost' ? O.matrix : this.raise(O.matrix)); } for (const m of this.pools.values()) if (m.visible) m.instanceMatrix.needsUpdate = true; }
  raise(m) { return R1.copy(m).multiply(R2.makeTranslation(0, this.shape.head, 0)); }
  // One piece on its own, with its own materials, for the kill cam to take apart.
  single(q) {
    const { shape } = this, all = new T.Group(), body = new T.Group(), mat = shape.bodyMat.clone(), headMat = shape.headMat.clone(), trimMat = shape.trimMat.clone(); mat.color.multiply(this.paint[q.colour]); headMat.color.multiply(this.paint[q.colour]); if (headMat.emissiveIntensity > 0 && headMat.emissive.getHex()) headMat.emissive.copy(this.paint[q.colour]);
    const mesh = (g, m, y = 0) => { const o = new T.Mesh(g, m); o.position.y = y; o.castShadow = o.receiveShadow = true; return o; }, shell = mesh(shape.body, mat), rim = mesh(shape.trim, trimMat), extra = new T.Group(); extra.position.y = shape.head; extra.add(mesh(shape.heads[q.colour], headMat)); const worn = this.pools.get(q.skin); if (['cat', 'robot', 'crown'].includes(q.skin)) extra.add(mesh(worn.geometry, q.skin === 'cat' ? headMat : worn.material.clone()));
    if (q.skin === 'ghost') for (const m of [mat, headMat]) { m.transparent = true; m.opacity = 0.5; } body.add(shell, rim, extra); all.add(body); all.scale.setScalar(q.size * shape.size); all.position.copy(q.pos); return { all, body, shell, rim, extra, mat, mats: [mat, headMat, trimMat], size: q.size * shape.size, colour: q.colour, spot: q.pos.clone(), shape, paint: this.paint[q.colour] };
  }
}
const R1 = new T.Matrix4(), R2 = new T.Matrix4();
