// The game's 3D world. One renderer and one scene, kept for the whole visit.
// It draws only when something moves, and lowers its own detail when a phone can't keep up.
import * as T from './three.js';
import { Crew } from './pieces.js';
import { V, at3, chance, clamp, cube, ease, mixed, part, Pile, ring, sky, turnedOn, wipe } from './kit.js';
import { kill, party, rehearse } from './cam.js';
import { row } from './mercy.js';
import { arm, katana } from './blade.js';

const UP = V(0, 1, 0), P = V(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ'), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const SIDES = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] }, DOTS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
const LEVELS = [{ dpr: 1, shadow: 1024 }, { dpr: 1.5, shadow: 1024 }, { dpr: 2, shadow: 2048 }];
// Dice from the shop. The first one belongs to the world you play in.
const SKINS = { ice: { color: '#cfeeff', roughness: 0.08, metalness: 0.1, pip: '#0b4a75' }, gold: { color: '#f0b429', roughness: 0.22, metalness: 1, pip: '#3a2200' }, lava: { color: '#3a0f08', roughness: 0.6, emissive: '#c22a06', emissiveIntensity: 0.7, pip: '#ffe08a', lit: 1 }, galaxy: { color: '#241457', roughness: 0.18, metalness: 0.4, emissive: '#2b1a7a', emissiveIntensity: 0.6, pip: '#ffffff', lit: 1 } };

export class Stage {
  static able() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }
  constructor(canvas, { calm, moved = () => {} }) {
    this.canvas = canvas; this.calm = calm; this.moved = moved; this.tweens = new Set(); this.sky = 0; this.count = { frames: 0, slow: 0, was: 0 };
    const weak = (navigator.deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4; this.level = weak ? 1 : 2;
    const gl = this.gl = new T.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2.5, powerPreference: 'high-performance', stencil: false }); gl.localClippingEnabled = true; gl.debug.checkShaderErrors = false; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.info.autoReset = true;
    this.scene = new T.Scene(); this.eye = new T.PerspectiveCamera(28, 1, 0.5, 220); this.rest = { on: V(), tilt: 1, far: 40, off: [0, 0], fov: 28 }; this.step = this.step.bind(this);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => this.shade());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.need(); });
  }
  // ---------- worlds ----------
  async enter(name) {
    const mark = this.want = name, make = (await import(`./worlds/${name}.js`)).default, light = await sky(this.gl, `${name}/sky.bin`), next = new T.Scene(), w = await make({ scene: next, gl: this.gl, level: this.level }); if (this.want !== mark) { wipe(next); light.dispose(); return false; }
    this.settle(); this.gemKey = undefined; const old = this.scene; this.scene = next; this.world = w; w.name = name; next.environment = light; this.light?.dispose(); this.light = light; next.add(w.deck);
    this.crew = new Crew(next, w.shape, w.paint); this.dieMake(); this.gemMake(); this.chipsMake(); this.marksMake(); this.gl.toneMapping = w.tone ?? T.NeutralToneMapping; this.gl.toneMappingExposure = w.exposure ?? 1; if (old !== next) wipe(old); this.quality(); this.dusk(); const now = this.source?.() ?? (this.model && [this.model, this.turns]); if (now) this.setup(...now); this.fit(); const all = rehearse(this); this.loading = true; try { await this.gl.compileAsync(next, this.eye); } finally { this.loading = false; } if (this.world !== w) return false; this.gl.shadowMap.needsUpdate = true; this.gl.render(next, this.eye); all.visible = false; this.shade(); return true;
  }
  quality(level = this.level) {
    this.level = level; const { dpr, shadow } = LEVELS[level]; this.gl.setPixelRatio(Math.min(dpr, devicePixelRatio)); const s = this.world?.sun; if (s && s.shadow.mapSize.x !== shadow) { s.shadow.mapSize.set(shadow, shadow); s.shadow.map?.dispose(); s.shadow.map = null; } this.size(); this.shade();
  }
  size() { const w = innerWidth, h = innerHeight; if (this.w !== w || this.h !== h || this.ratio !== this.gl.getPixelRatio()) { this.w = w; this.h = h; this.ratio = this.gl.getPixelRatio(); this.gl.setSize(w, h, false); } }
  // ---------- the camera ----------
  // Finds the seat from which the whole board, and the die, just fill the space the page leaves free.
  fit(box = this.box, glide = false) {
    if (!box) return; this.box = box; if (!this.world) return; this.gliding = null; const old = { ...this.rest, on: this.rest.on.clone(), off: [...this.rest.off] }; this.box = box; this.size(); this.tall = box.width < box.height * 1.15; if (this.dice) this.dieRest(); const { eye, world: w, rest } = this, b = w.half, die = this.diePlace(), a = this.dieSize; rest.fov = eye.fov = this.tall ? 26 : 24; eye.aspect = this.w / this.h; rest.tilt = this.tall ? w.tilt[0] : w.tilt[1];
    const pts = [[-b, 0, -b], [b, 0, -b], [-b, 0, b], [b, 0, b], [-7, 1.2, -7], [7, 1.2, -7]]; if (this.playing) pts.push([die[0] - a, 0, die[1] + a * 0.9], [die[0] + a, 0, die[1] + a * 0.9]);
    rest.far = 40; rest.off = [0, 0]; rest.on.set(0, 0, 0); for (let k = 0; k < 10; k++) { this.seat(0); let l = 1e9, r = -1e9, t = 1e9, d = -1e9; for (const p of pts) { const [x, y] = this.project(V(...p)); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); d = Math.max(d, y); } rest.far *= Math.max((r - l) / box.width, (d - t) / box.height) ** 0.95; rest.off = [rest.off[0] + (l + r) / 2 - (box.left + box.width / 2), rest.off[1] + (t + d) / 2 - (box.top + box.height / 2)]; }
    w.framed?.(this); this.seat(0); this.view = this.eye.projectionMatrix.clone().multiply(this.eye.matrixWorldInverse); if (glide && this.was) { const goal = { ...rest, on: rest.on.clone(), off: [...rest.off] }, me = this.gliding = {}, mix = (x) => { for (const k of ['tilt', 'far', 'fov']) rest[k] = mixed(old[k], goal[k], x); rest.off = goal.off.map((v, i) => mixed(old.off[i], v, x)); this.seat(0); }; this.moved(); mix(0); this.run(1000, (x) => { if (this.gliding === me) mix(ease(x)); }).then(() => { if (this.gliding === me) this.gliding = null; }); } else { this.seat(0); this.moved(); } this.was = true; this.shade();
  }
  seat(x, to) { // x: 0 in the player's seat, 1 at the close-up
    const { eye, rest: r } = this, on = to ? P.copy(r.on).lerp(to.on, x) : r.on, a = to ? mixed(r.tilt, to.tilt, x) : r.tilt, yaw = to ? to.yaw * x : 0, d = to ? r.far * (to.far / r.far) ** x : r.far, f = r.fov + (32 - r.fov) * x;
    eye.fov = f; eye.setViewOffset(this.w, this.h, r.off[0] * (1 - x), r.off[1] * (1 - x), this.w, this.h); eye.position.set(on.x + Math.sin(yaw) * Math.cos(a) * d, on.y + Math.sin(a) * d, on.z + Math.cos(yaw) * Math.cos(a) * d); E.set(-a, yaw, 0); eye.quaternion.setFromEuler(E); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
  }
  shoot(x, to) { this.seat(x, to); }
  // Where a square is on the page, for the real buttons that lie over the pieces.
  spot(cell, up = 0) { return this.world ? this.onPage(at3(cell, this.world.floor + up)) : [0, 0]; }
  // Always by the view at rest, so the buttons are right even while the camera moves.
  onPage(v) { if (!this.view) return this.project(v); const p = v.clone().applyMatrix4(this.view); return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.h]; }
  dieSpot() { const [x, z] = this.diePlace(), a = this.dieSize, y = this.world.die.y, [l] = this.onPage(V(x - a * 0.8, y, z)), [r] = this.onPage(V(x + a * 0.8, y, z)), [cx, cy] = this.onPage(V(x, y + a * 0.45, z)); return [cx, cy, Math.max(76, r - l)]; }
  project(v) { const p = v.clone().project(this.eye); return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.h]; }
  // ---------- drawing ----------
  need() { if (!this.raf && !document.hidden && this.world) this.raf = requestAnimationFrame(this.step); }
  shade() { this.dirty = this.gl.shadowMap.needsUpdate = true; this.need(); }
  touch() { this.dirty = true; this.need(); }
  step(now) {
    this.raf = 0; const { world: w, tweens } = this, busy = tweens.size > 0; for (const t of [...tweens]) { const x = clamp((now - (t.from ??= now)) / t.long); t.job(x); if (x >= 1) { tweens.delete(t); t.done(); } }
    const live = w.live && !this.calm(), due = live && now - (this.last ?? 0) >= 1000 / w.live - 5; if (busy) this.watch(now); else this.count.was = 0; if (busy && !this.quiet) this.gl.shadowMap.needsUpdate = true;
    if (busy || this.dirty || due) { if (live || busy) w.tick?.(now / 1000); this.dirty = false; this.last = now; if (!this.loading) { this.gl.render(this.scene, this.eye); this.count.frames++; } } if (tweens.size || live) this.need();
  }
  // Counts slow frames while things move. Too many, and the picture gets a little simpler.
  watch(now) { const c = this.count, d = now - c.was; if (c.was && d < 400) { c.n = (c.n ?? 0) + 1; c.sum = (c.sum ?? 0) + d; if (c.n >= 40) { if (c.sum / c.n > 25 && this.level > 0) this.quality(this.level - 1); c.n = c.sum = 0; } } c.was = now; }
  // Runs a movement. It also ends by the clock, so nothing waits for a page in the background.
  run(long, job) { if (this.calm()) long = Math.min(long, 60); return new Promise((ok) => { const t = { long, job, done: () => { if (t.over) return; t.over = true; clearTimeout(t.end); ok(); } }; t.end = setTimeout(() => { if (t.over) return; this.tweens.delete(t); job(1); this.shade(); t.done(); }, long + 500); this.tweens.add(t); this.need(); }); }
  settle() { for (const t of [...this.tweens]) { t.job(1); this.tweens.delete(t); t.done(); } }
  // ---------- the board ----------
  setup(model, turns) {
    this.model = model; this.turns = turns; const { world: w, crew } = this; if (!w) return; w.deck.rotation.y = -turns * Math.PI / 2; w.deck.children[0].geometry.userData.upright(turns); for (const o of [this.stars, this.wells]) if (o) { o.removeFromParent(); o.geometry.dispose(); }
    const star = new Pile(), well = new Pile(); model.cells.filter((c) => c.star).forEach((c) => star.add(w.star, { at: at3(c.at, w.floor).toArray() })); model.wells.forEach((c) => well.add(w.well, { at: at3(c, w.floor).toArray() })); this.stars = new T.Mesh(star.done(), w.starMat); this.wells = new T.Mesh(well.done(), w.wellMat); for (const o of [this.stars, this.wells]) { o.castShadow = o.receiveShadow = true; this.scene.add(o); }
    crew.set(model.pieces.map((q) => ({ key: `${q.s}.${q.p}`, colour: q.colour, skin: q.skin }))); model.pieces.forEach((q) => this.put(`${q.s}.${q.p}`, q, true)); this.fall(this.rows ?? 0, true); this.gem(this.gemAt ?? null); this.shade();
  }
  put(key, { r, c, size }, now) {
    const p = this.crew?.list.get(key); if (!p) return; const to = at3([r, c], this.world.floor), was = p.pos.clone(), s0 = p.size; if (p.goal && p.goal.distanceTo(to) < 0.001 && p.size === size) return; p.goal = to; const far = was.distanceTo(to);
    if (now || far > 3 || far < 0.001 && s0 === size) { p.pos.copy(to); p.size = size; this.crew.sync(); return this.shade(); } this.run(170, (x) => { if (p.goal !== to) return; const e = ease(x); p.pos.copy(was).lerp(to, e); p.size = mixed(s0, size, e); this.crew.sync(); });
  }
  async hop(key, { r, c }, long, high = 0.62) { const p = this.crew.list.get(key), to = at3([r, c], this.world.floor), from = p.pos.clone(), s0 = p.size; p.goal = to; await this.run(long, (x) => { p.pos.copy(from).lerp(to, ease(x) * 0.5 + x * 0.5); p.pos.y += 4 * x * (1 - x) * high; p.size = mixed(s0, 1, x); p.squash = x < 0.2 ? 1 + x * 0.45 : 1 + 0.09 * (1 - x) - 0.12 * part(x, 0.86, 0.96) + 0.12 * part(x, 0.96, 1); this.crew.sync(); }); }
  async back(key, where) { const p = this.crew.list.get(key), to = at3([where.r, where.c], this.world.floor), from = p.pos.clone(); p.goal = to; this.burst(from, this.world.paint[p.colour]); await this.run(720, (x) => { const e = ease(x); p.pos.copy(from).lerp(to, e); p.pos.y += 4 * e * (1 - e) * 2.6; p.turn = e * Math.PI * 2; p.size = mixed(p.size, where.size, x); this.crew.sync(); }); p.turn = 0; }
  // ---------- No Mercy ----------
  // Hit: pressed flat and gone in less than half a second, then back in its yard, small to big.
  async slay(key, where) { const p = this.crew.list.get(key), to = at3([where.r, where.c], this.world.floor), from = p.pos.clone(), s0 = p.size; p.goal = to; this.burst(from, this.world.paint[p.colour], 1.25); await this.run(380, (x) => { const a = part(x, 0, 0.34), b = ease(part(x, 0.45, 1)); p.pos.copy(x < 0.4 ? from : to); p.squash = x < 0.4 ? 1 - 0.8 * a : 1; p.size = x < 0.4 ? s0 * (1 - part(x, 0.25, 0.38)) + 0.0001 : where.size * b + 0.0001; this.crew.sync(); }); }
  // Back on the board, or down with a square that falls.
  async rise(key, where) { const p = this.crew.list.get(key), to = at3([where.r, where.c], this.world.floor); p.goal = to; await this.run(330, (x) => { const e = ease(x); p.pos.copy(to); p.pos.y += 1.1 * (1 - e); p.size = where.size * e + 0.0001; this.crew.sync(); }); }
  async sink(key, where) { const p = this.crew.list.get(key), to = at3([where.r, where.c], this.world.floor), from = p.pos.clone(), s0 = p.size; p.goal = to; await this.run(1000, (x) => { const e = part(x, 0.1, 0.7) ** 2, up = ease(part(x, 0.75, 1)); p.pos.copy(up ? to : from); if (!up) p.pos.y -= 1.7 * e; p.size = up ? where.size * up : s0 * (1 - part(x, 0.6, 0.74)) + 0.0001; this.crew.sync(); }); }
  // The outer rows of squares go down into the board. 0 puts them all back.
  fall(rows, now) {
    this.rows = rows; const g = this.world?.deck.children[0].geometry, u = g?.userData; if (!g || (u.rows ?? 0) === rows) return; const old = rows > (u.rows ?? 0) ? u.rows ?? 0 : 0, P = g.attributes.position, was = u.was ??= P.array.slice(); u.rows = rows; if (!old) { P.array.set(was); P.needsUpdate = true; }
    const go = Array.from({ length: 72 }, (_, i) => [i, i < 52 ? row(i) : 1 + Math.floor((i - 52) / 4)]).filter(([, r]) => r < rows && r >= old), sinkTo = (x) => { for (const [i] of go) { const d = 1.2 * part(x, (i * 7 % 12) / 24, 0.5 + (i * 7 % 12) / 24) ** 2; for (let k = i * u.tile; k < (i + 1) * u.tile; k++) P.array[k * 3 + 1] = was[k * 3 + 1] - d; } P.needsUpdate = true; };
    if (now) { sinkTo(1); return this.shade(); } return this.run(1000, sinkTo);
  }
  // Gets the katana ready while the game begins, so the shot starts without a wait.
  async arm() { if (!this.world || this.armed?.scene === this.scene) return; const a = this.armed = arm(this); a.all.visible = true; try { await this.gl.compileAsync(a.all, this.eye, this.scene); } finally { a.all.visible = false; } }
  katana(o) { this.settle(); if (this.armed?.scene !== this.scene) this.armed = arm(this); return katana(this, { ...o, path: o.path.map((c) => at3(c, this.world.floor)) }); }
  // Rings on the squares a piece can go to: gold for an empty one, red for a kill.
  aim(all) {
    if (!this.world) return; if (!this.aims || this.aims.parent !== this.scene) { this.aims = new T.InstancedMesh(new Pile().add(ring(0.42, 0.055, 0, 32)).add(ring(0.2, 0.035, 0, 24)).done(), new T.MeshBasicMaterial(), 16); this.aims.frustumCulled = false; this.scene.add(this.aims); }
    const m = this.aims; all.slice(0, 16).forEach(({ cell, kill }, k) => { O.position.copy(at3(cell, this.world.floor + 0.05)); O.rotation.set(0, 0, 0); O.scale.setScalar(kill ? 1.25 : 1); O.updateMatrix(); m.setMatrixAt(k, O.matrix); m.setColorAt(k, new T.Color(kill ? '#ff2d1c' : '#ffd36a')); }); m.count = Math.min(16, all.length); m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; this.touch();
  }
  mark(keys) { let k = 0; for (const key of keys) { const p = this.crew?.list.get(key); if (p) { O.position.copy(p.pos); O.position.y += 0.03; O.scale.setScalar(p.size); O.rotation.set(0, 0, 0); O.updateMatrix(); this.marks.setMatrixAt(k++, O.matrix); } } if (this.marks) { this.marks.count = k; this.marks.visible = k > 0; this.marks.instanceMatrix.needsUpdate = true; this.touch(); } }
  marksMake() { this.marks = new T.InstancedMesh(ring(0.47, 0.05, 0, 36), new T.MeshBasicMaterial({ color: this.world.markColor }), 4); this.marks.visible = false; this.marks.frustumCulled = false; this.scene.add(this.marks); }
  gemMake() { const g = new T.CylinderGeometry(0.34, 0.2, 0.12, 6).toNonIndexed(), h = new T.ConeGeometry(0.34, 0.42, 6).rotateX(Math.PI).toNonIndexed(), p = new Pile().add(g, { at: [0, 0.27, 0] }).add(h, { at: [0, 0, 0] }).done(); p.computeVertexNormals(); this.jewel = new T.Mesh(p, new T.MeshPhysicalMaterial({ color: '#19c9b4', roughness: 0.06, metalness: 0.1, emissive: '#0a8f86', emissiveIntensity: 0.55, clearcoat: 1, flatShading: true })); this.jewel.castShadow = true; this.jewel.visible = false; this.scene.add(this.jewel); }
  gem(at, where) { this.gemAt = at; const j = this.jewel, key = `${at}`; if (!j || key === this.gemKey) return; this.gemKey = key; const was = j.visible; if (at && where !== 'keep') { j.position.copy(at3(at, this.world.floor + 0.62)); j.rotation.set(0.25, 0.4, 0); if (!was) this.run(380, (x) => { j.scale.setScalar(Math.max(0.001, ease(x))); j.position.y = this.world.floor + 0.62 + (1 - ease(x)) * 1.6; }); } else if (was && !at) this.burst(j.position, '#4fe3d0', 0.6); j.visible = !!at; this.shade(); }
  // ---------- little bits that fly ----------
  chipsMake() { this.chips = new T.InstancedMesh(new T.BoxGeometry(0.13, 0.05, 0.1), new T.MeshStandardMaterial({ roughness: 0.5 }), 40); this.chips.setColorAt(0, new T.Color('#fff')); this.chips.visible = false; this.chips.frustumCulled = false; this.scene.add(this.chips); }
  burst(at, color, strong = 1) {
    if (this.calm()) return; const m = this.chips, r = chance(Math.floor(at.x * 91 + at.z * 57 + 500)), from = at.clone(), bits = Array.from({ length: 40 }, (_, i) => { m.setColorAt(i, new T.Color(i % 4 ? color : '#fff3d6')); const a = r() * 6.283; return { x: Math.cos(a) * (0.6 + r() * 2) * strong, z: Math.sin(a) * (0.6 + r() * 2) * strong, y: (2 + r() * 3.4) * strong, s: r() * 8, k: 0.5 + r() * 0.9 }; }); m.instanceColor.needsUpdate = true; m.visible = true; const mine = this.bits = {};
    this.run(900, (x) => { if (this.bits !== mine) return; const t = x * 0.9; bits.forEach((b, i) => { O.position.set(from.x + b.x * t, Math.max(this.world.floor + 0.03, from.y + 0.3 + b.y * t - 6.5 * t * t), from.z + b.z * t); O.rotation.set(b.s * t * 3, b.s * t * 2, b.s); O.scale.setScalar(b.k * (1 - part(x, 0.6, 1)) + 0.0001); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; }).then(() => { if (this.bits === mine) { m.visible = false; this.touch(); } });
  }
  // ---------- the die ----------
  get dieSize() { return this.tall ? 1.85 : 1.7; }
  diePlace() { return this.world.die.at[this.tall ? 0 : 1]; }
  dieMake() {
    const g = this.dice = new T.Group(), dots = new Pile(), disc = new T.CircleGeometry(0.092, 18), up = V(0, 0, 1); for (const v of [1, 2, 3, 4, 5, 6]) { const n = V(...SIDES[v]), q = new T.Quaternion().setFromUnitVectors(up, n), e = new T.Euler().setFromQuaternion(q); for (const [a, b] of DOTS[v]) { P.set(a * 0.25, b * 0.25, 0.503).applyQuaternion(q); dots.add(disc, { at: P.toArray(), turn: [e.x, e.y, e.z], size: v === 1 ? 1.35 : 1 }); } }
    this.cubeMat = new T.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.15 }); this.dotMat = new T.MeshStandardMaterial({ roughness: 0.4 }); const c = new T.Mesh(cube(1, 0.15), this.cubeMat); c.castShadow = c.receiveShadow = true; g.add(c, new T.Mesh(dots.done(), this.dotMat)); this.pad = new T.Mesh(new Pile().add(turnedOn([[1.0, -0.02], [1.05, 0.03], [1.04, 0.1], [0.98, 0.12], [0.92, 0.09], [0.9, 0.035]], 40)).add(turnedOn([[0.9, 0.035], [0, 0.03]], 40), { color: '#5c5450' }).add(ring(0.8, 0.012, 0.036, 40), { color: '#fff0cc' }).done(), new T.MeshPhysicalMaterial({ roughness: 0.45, clearcoat: 0.5, vertexColors: true })); this.pad.receiveShadow = true; this.scene.add(g, this.pad); this.dieLook(this.dieSkin, this.dieColour ?? 0); this.dieValue ??= 6; this.dieRest(); g.visible = this.pad.visible = !!this.playing;
  }
  dieLook(skin, colour) { this.dieSkin = skin; this.dieColour = colour; if (!this.world) return; const s = SKINS[skin] ?? this.world.die.look, m = this.cubeMat, key = `${skin}.${colour}`; if (this.dieKey === key + this.world.name) return; this.dieKey = key + this.world.name; m.color.set(s.color); m.roughness = s.roughness ?? 0.35; m.metalness = s.metalness ?? 0; m.emissive.set(s.emissive ?? '#000'); m.emissiveIntensity = s.emissiveIntensity ?? 0; this.dotMat.color.set(s.pip); this.dotMat.emissive.set(s.lit ? s.pip : '#000'); this.pad.material.color.set(this.world.paint[colour]); this.pad.material.emissive.set(this.world.paint[colour]); this.pad.material.emissiveIntensity = 0.06; this.touch(); }
  dieRest(v = this.dieValue) { this.dieValue = v; const [x, z] = this.diePlace(), a = this.dieSize, y = this.world.die.y; this.dice.scale.setScalar(a); this.dice.position.set(x, y + a * 0.53, z); this.dice.quaternion.setFromUnitVectors(V(...SIDES[v]), UP).premultiply(Q.setFromAxisAngle(UP, 0.35 + v * 0.4)); this.pad.position.set(x, y, z); this.pad.scale.setScalar(a); this.pad.visible = this.dice.visible = !!this.playing; }
  // It really rolls: the turning follows the distance, so the edges touch the table all the way.
  async throwDie(v) {
    this.dieRest(v); const a = this.dieSize, rest = this.dice.position.clone(), end = this.dice.quaternion.clone(), dir = this.tall ? V(-1, 0, 0.18).normalize() : V(0.12, 0, 1).normalize(), axis = V().crossVectors(UP, dir), L = a * 4; this.quiet = false;
    await this.run(860, (x) => { const left = (1 - x) ** 2.1 * L, turn = left / a * Math.PI / 2, tip = a / 2 * (Math.abs(Math.cos(turn)) + Math.abs(Math.sin(turn))), hop = x < 0.3 ? 2.2 * a * (1 - (x / 0.3) ** 2) : x < 0.58 ? 0.62 * a * 4 * part(x, 0.3, 0.58) * (1 - part(x, 0.3, 0.58)) : x < 0.76 ? 0.16 * a * 4 * part(x, 0.58, 0.76) * (1 - part(x, 0.58, 0.76)) : 0; this.dice.position.copy(rest).addScaledVector(dir, left); this.dice.position.y = this.world.die.y + a * 0.03 + tip + hop; this.dice.quaternion.copy(end).premultiply(Q.setFromAxisAngle(axis, turn)).premultiply(Q.setFromAxisAngle(UP, left * 0.16)); }); this.dieRest(v);
  }
  play(on) { if (this.playing === on) return; this.playing = on; if (this.world) { this.dieRest(); this.shade(); } }
  // ---------- the sky ----------
  dusk() { const { world: w } = this, d = part(this.sky, 0.5, 1); w.moon(this.sky); w.starMat.color.set(w.starColor).lerp(new T.Color('#3a1512'), d * 0.85); w.starMat.emissiveIntensity = (w.starGlow ?? 0) * (1 - d); }
  async night(x, long = 1800) { if ((this.skyGoal ?? this.sky) === x) return; if (!this.world) { this.sky = x; return; } const from = this.sky; this.skyGoal = x; await this.run(long, (k) => { if (this.skyGoal === x) { this.sky = mixed(from, x, ease(k)); this.dusk(); } }); if (this.skyGoal === x) this.skyGoal = undefined; }
  // ---------- kill cam and victory ----------
  async film(it, { cue = () => {}, say = () => {}, stop } = {}) {
    let word = -1; const cues = [...it.cues], end = () => { it.done(); this.seat(0); this.shade(); }; it.frame(0);
    await Promise.race([this.run(it.end * 1000, (x) => { if (stop?.aborted) return; const t = x * it.end; while (cues.length && t >= cues[0][0]) cue(cues.shift()[1]); const n = it.say.filter((s) => t >= s).length - 1; if (n !== word) say(word = n); it.frame(t); }), new Promise((r) => stop?.addEventListener('abort', r, { once: true }))]); if (stop?.aborted) this.settle(); end();
  }
  kill(o) { this.settle(); return kill(this, { ...o, path: o.path.map((c) => at3(c, this.world.floor)), taken: o.taken.map((t) => ({ key: t.key, home: at3(t.home, this.world.floor) })) }); }
  party(winners) { this.settle(); return party(this, winners); }
  facts() { const { calls, triangles } = this.gl.info.render; return { calls, triangles, frames: this.count.frames, level: this.level, textures: this.gl.info.memory.textures, geometries: this.gl.info.memory.geometries, programs: this.gl.info.programs.length }; }
}
const O = new T.Object3D();
export { nap };
