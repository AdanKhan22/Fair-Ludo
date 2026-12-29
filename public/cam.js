// The kill cam and the victory. Both happen on the real board, in one calm shot: the camera starts
// exactly where the flat board is on the page, tips down to the action, and goes back the same way.
// It never rolls, shakes or jumps. Every frame is worked out from the time alone, so all phones show the same thing.
import * as T from './three.js';

const PAINT = ['#e0242f', '#0f9a4b', '#f5b400', '#2c67f2'], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const part = (t, a, b) => clamp((t - a) / (b - a)), mixed = (a, b, x) => a + (b - a) * x;
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10); // starts and stops without a jolt; every move uses it
const chance = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const shiny = (color, more) => new T.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.04, ...more });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };

// The outline of a piece, from the foot to the top of the head, as [how wide, how high].
const LINE = (() => {
  const p = [[0.4, 0.07], [0.41, 0.11], [0.375, 0.16], [0.3, 0.23], [0.235, 0.34], [0.19, 0.48], [0.165, 0.62], [0.158, 0.7], [0.2, 0.735], [0.215, 0.765], [0.2, 0.795]]; for (let i = 0; i <= 16; i++) { const a = -0.95 + i / 16 * (Math.PI / 2 + 0.95); p.push([Math.max(0, Math.cos(a) * 0.275), 1.04 + Math.sin(a) * 0.275]); }
  const far = [0]; for (let i = 1; i < p.length; i++) far.push(far[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { p, at(u) { const d = clamp(u) * far.at(-1); let i = 1; while (i < p.length - 1 && far[i] < d) i++; const f = part(d, far[i - 1], far[i]); return [mixed(p[i - 1][0], p[i][0], f), mixed(p[i - 1][1], p[i][1], f)]; } };
})();
const surface = (u, a, inside = 0) => { const [r, y] = LINE.at(u); return V(Math.sin(a) * r * (1 - inside * 0.3), y - (y - 0.62) * inside * 0.1, Math.cos(a) * r * (1 - inside * 0.3)); };

// A polished piece. Looks are worn on top, so the colour stays clear.
function pawn(colour, skin) {
  const all = new T.Group(), body = new T.Group(), extra = new T.Group(), mat = shiny(PAINT[colour]), metal = (c) => shiny(c, { metalness: 0.95, roughness: 0.24, side: T.DoubleSide });
  const shell = mesh(new T.LatheGeometry(LINE.p.map((p) => new T.Vector2(...p)), 48), mat), rim = mesh(new T.CylinderGeometry(0.45, 0.45, 0.07, 48), shiny('#ffffff'), 0, 0.035, 0); body.add(shell, rim, extra); all.add(body); extra.position.y = 1.04;
  if (skin === 'cat') for (const k of [-1, 1]) { const e = mesh(new T.ConeGeometry(0.11, 0.22, 24), mat, k * 0.165, 0.265, 0); e.rotation.z = -k * 0.42; e.scale.z = 0.55; extra.add(e); }
  if (skin === 'robot') { const steel = metal('#c9ced8'), ring = mesh(new T.TorusGeometry(0.278, 0.022, 12, 56), steel); ring.rotation.x = Math.PI / 2; extra.add(ring, mesh(new T.CylinderGeometry(0.012, 0.012, 0.16, 10), steel, 0, 0.34, 0), mesh(new T.SphereGeometry(0.036, 18, 14), steel, 0, 0.43, 0)); }
  if (skin === 'crown') { const gold = metal('#f0bd3a'); extra.add(mesh(new T.CylinderGeometry(0.2, 0.18, 0.09, 40, 1, true), gold, 0, 0.255, 0)); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; extra.add(mesh(new T.ConeGeometry(0.052, 0.13, 4), gold, Math.sin(a) * 0.188, 0.355, Math.cos(a) * 0.188)); } }
  if (skin === 'ghost') { mat.transparent = true; mat.opacity = 0.55; mat.roughness = 0.12; }
  return { all, body, shell, rim, extra, mat, size: 1 };
}
const put = (p, at, stand, tall = 1) => { p.all.position.copy(at); p.all.scale.set(p.size, p.size * Math.max(0.001, mixed(0.1, 1, stand) * tall), p.size); };

// Breaks a piece into parts that fit together exactly. Each part knows where it belongs.
function shards(p, seed) {
  const r = chance(seed), ROWS = 9, COLS = 7, grid = Array.from({ length: ROWS + 1 }, (_, i) => { const turn = r() * 6.3, row = Array.from({ length: COLS }, (_, j) => [clamp((i + (i && i < ROWS ? (r() - 0.5) * 0.62 : 0)) / ROWS), (j + (r() - 0.5) * 0.6) / COLS * Math.PI * 2]); row.push([row[0][0], row[0][1] + Math.PI * 2]); return row; });
  const pale = p.mat.clone(); pale.color.lerp(new T.Color('#ffffff'), 0.35); pale.roughness = 0.75; const group = new T.Group(), list = [];
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
    const c = [grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]], uv = (x, y) => [0, 1].map((k) => mixed(mixed(c[0][k], c[1][k], x), mixed(c[3][k], c[2][k], x), y)), N = 5, mid = surface(...uv(0.5, 0.5), 0.5), at = (x, y, deep) => surface(...uv(x, y), deep).sub(mid);
    const skin = [], smooth = [], cut = [], quad = (to, a, b, c2, d) => { for (const q of [a, b, c2, a, c2, d]) to.push(q.x, q.y, q.z); };
    const lean = (x, y) => { const [u, a] = uv(x, y), [r0, y0] = LINE.at(u - 0.012), [r1, y1] = LINE.at(u + 0.012), n = V(y1 - y0, r0 - r1, 0).normalize(); return V(Math.sin(a) * n.x, n.y, Math.cos(a) * n.x); };
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const q = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]].map(([x, y]) => [x / N, y / N]); quad(skin, ...q.map(([x, y]) => at(x, y, 0))); quad(smooth, ...q.map(([x, y]) => lean(x, y))); quad(cut, ...q.map(([x, y]) => at(x, y, 1)).reverse()); }
    for (let a = 0; a < N; a++) for (const e of [(k) => [k, 0], (k) => [1, k], (k) => [1 - k, 1], (k) => [0, 1 - k]]) { const [x, y] = e(a / N), [x2, y2] = e((a + 1) / N); quad(cut, at(x, y, 1), at(x2, y2, 1), at(x2, y2, 0), at(x, y, 0)); }
    const geo = (pos, nor) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g; };
    const g = new T.Group(); g.add(mesh(geo(skin, smooth), p.mat), mesh(geo(cut), pale)); group.add(g); list.push({ g, home: mid, size: 0.05 });
  }
  for (const m of [p.rim, p.extra]) { const g = new T.Group(), copy = m.clone(); g.add(copy); copy.position.set(0, 0, 0); group.add(g); list.push({ g, home: m.position.clone(), size: m === p.rim ? 0.036 : 0.2, whole: true, rim: m === p.rim }); }
  list.forEach((b) => { const a = Math.atan2(b.home.x, b.home.z) + (r() - 0.5) * 0.9; b.away = V(Math.sin(a), 0, Math.cos(a)); b.pace = 0.45 + r() * 0.75; b.up = 0.3 + r() * 0.9; b.axis = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); b.spin = b.whole ? 0.6 : 2 + r() * 3; b.late = r(); });
  return { group, list };
}
// Thrown, falls, bounces once or twice, and stays. Gives how far it went and how high it is.
function thrown(t, y, v, floor) { let far = 0, slip = 1, g = 9.8; for (let k = 0; k < 4; k++) { const fall = (v + Math.sqrt(v * v + 2 * g * Math.max(0, y - floor))) / g; if (t < fall) return [far + t * slip, Math.max(floor, y + v * t - g * t * t / 2)]; far += fall * slip; t -= fall; y = floor; v = (g * fall - v) * 0.26; slip *= 0.42; } return [far, floor]; }
// Time after the blow: it eases into slow motion and back out of it.
const SLOW = (() => { const a = [0], step = 1 / 240; for (let i = 0; i < 960; i++) { const t = i * step; a.push(a[i] + step * (1 - 0.74 * ease(part(t, 0, 0.16)) * (1 - ease(part(t, 0.55, 1.15))))); } return (t) => { const i = clamp(t * 240, 0, 959), n = Math.floor(i); return mixed(a[n], a[n + 1], i - n); }; })();

// How a captured piece goes. Each gets its time since the blow, and how far it is on its way home (0 to 1).
const HIT = 2.62, flying = new T.Quaternion(), upright = new T.Quaternion(), P = V();
function broken(p, s, seed, home, moved) { // shared by the two that come apart
  const b = shards(p, seed); b.group.position.copy(p.spot); b.group.scale.setScalar(p.size); b.group.visible = false; s.add(b.group);
  return (h, going) => { p.body.visible = h <= 0; b.group.visible = h > 0; if (h <= 0) return; b.list.forEach((q) => {
    const turn = moved(q, h, P), x = ease(part(going, q.late * 0.3, 0.7 + q.late * 0.3)), to = V().copy(home).sub(p.spot).divideScalar(p.size).add(V().copy(q.home).divideScalar(p.size)); // whole again at full size
    flying.setFromAxisAngle(q.axis, turn); q.g.quaternion.copy(flying).slerp(upright, x); q.g.scale.setScalar(Math.max(0.001, mixed(1, 1 / p.size, x) * (q.rim ? x : 1))); q.g.position.copy(P).lerp(to, x); q.g.position.y += Math.sin(x * Math.PI) * 1.5;
  }); };
}
const clipped = (p, plane) => p.all.traverse((m) => { if (m.material) { m.material.clippingPlanes = [plane]; m.material.side = T.DoubleSide; } });
const WAYS = {
  // The attacker drops straight through it.
  shatter: { drop: true, make: (p, s, i, home) => broken(p, s, 5 + i, home, (q, h, at) => { const t = SLOW(Math.max(0, h - 0.0)), [far, y] = thrown(t, q.home.y, q.up * (q.whole ? 1.6 : 1), q.size); at.set(q.home.x + q.away.x * q.pace * far * 2.1, y, q.home.z + q.away.z * q.pace * far * 2.1); return q.spin * far * 1.5; }) },
  // It comes apart in the air and hangs there.
  weightless: { make: (p, s, i, home) => broken(p, s, 9 + i, home, (q, h, at) => { const x = 1 - Math.exp(-h * 1.5); at.copy(q.home).addScaledVector(q.away, x * (0.5 + q.pace * 0.6)); at.y += x * (0.25 + (q.home.y - 0.4) * 0.7) * (0.6 + q.pace * 0.4); return q.spin * x * 0.45; }) },
  // It goes down through the square, and comes up in its yard.
  sink: { make(p, s, i, home) { const top = new T.Plane(V(0, 1, 0), 0); clipped(p, top); return (h, going) => { const down = ease(part(h, 0, 1.15)), up = ease(part(going, 0.3, 1)); p.body.position.y = -1.5 * (going > 0 ? 1 - up : down); if (going > 0) { p.all.position.copy(home); p.all.scale.setScalar(1); } }; } },
  // It softens into a pool.
  melt: { make: (p, s, i, home) => { const wet = p.mat.roughness; return (h, going) => { const down = ease(part(h, 0, 1.2)), gone = ease(part(h, 0.85, 1.45)), up = ease(part(going, 0.3, 1)), k = going > 0 ? 1 - up : down; p.mat.roughness = mixed(wet, 0.08, k); const wide = (1 + 0.45 * ease(k)) * (going > 0 ? Math.max(0.001, ease(part(going, 0.25, 0.65))) : 1 - gone); p.body.scale.set(Math.max(0.001, wide), Math.max(0.001, 1 - 0.985 * k), Math.max(0.001, wide)); if (going > 0) { p.all.position.copy(home); p.all.scale.setScalar(1); } }; } },
  // It blows away as sand, from the top down.
  sand: { make(p, s, i, home) {
    const N = 2600, r = chance(17 + i), top = new T.Plane(V(0, -1, 0), 9), many = new T.InstancedMesh(new T.BoxGeometry(0.017, 0.017, 0.017), shiny('#ffffff', { roughness: 0.8 }), N), o = new T.Object3D(), c = new T.Color(); clipped(p, top); many.castShadow = true; many.frustumCulled = false; s.add(many);
    const grains = Array.from({ length: N }, (_, k) => { const g = surface(r() ** 0.8, r() * 6.3); many.setColorAt(k, c.set(PAINT[p.colour]).lerp(new T.Color('#ffffff'), r() * 0.3)); return { g, w: r(), v: r(), z: r() - 0.5 }; });
    return (h, going) => { const level = 1.36 * (1 - part(h, 0, 1.15)), again = going > 0; many.visible = h > 0 && going < 1; top.constant = again ? 1.4 * ease(part(going, 0.45, 1)) : h > 0 ? level : 9; if (again) { p.all.position.copy(home); p.all.scale.setScalar(1); }
      if (many.visible) { grains.forEach((q, k) => { const born = (1 - q.g.y / 1.36) * 1.15, t = Math.max(0, h - born), x = 1 - Math.exp(-t * 1.3); o.position.set(p.spot.x + q.g.x + x * (1 + q.w * 1.3), Math.max(0.01, q.g.y + Math.sin(x * 2.4) * 0.3 * q.v - t * t * 0.32 * (0.4 + q.w)), p.spot.z + q.g.z + x * q.z * 0.9); const f = ease(part(going, q.w * 0.25, 0.55 + q.g.y * 0.32)); o.position.lerp(P.copy(home).add(q.g), f); o.position.y += Math.sin(f * Math.PI) * 1.2; o.scale.setScalar(h > born ? 1 - part(going, 0.9, 1) : 0.0001); o.rotation.set(q.w * 6, q.v * 6, 0); o.updateMatrix(); many.setMatrixAt(k, o.matrix); }); many.instanceMatrix.needsUpdate = true; } };
  } },
};

let gl, room, sheet, sharp = 2; // one renderer, used again each time
function studio(canvas) {
  if (gl && sheet === canvas) return gl;
  gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); sheet = canvas; gl.setClearColor(0, 0); gl.localClippingEnabled = true; gl.toneMapping = T.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const box = new T.Scene(), panel = (c, n, x, y, z, w, h) => { const m = new T.Mesh(new T.BoxGeometry(w, h, 0.1), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(n) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); box.add(m); }; // what the shiny parts reflect
  box.add(new T.Mesh(new T.BoxGeometry(20, 20, 20), new T.MeshBasicMaterial({ color: '#3a3a44', side: T.BackSide }))); panel('#ffffff', 7, -5, 6, 4, 6, 3); panel('#bcd3ff', 4, -8, 2, -3, 3, 6); panel('#ffd9b0', 3, 8, 2, 3, 3, 5);
  const p = new T.PMREMGenerator(gl); room = p.fromScene(box, 0.03).texture; p.dispose(); return gl;
}
const slab = (half, r, deep) => { const s = new T.Shape(), a = half; s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a); s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a); return new T.ExtrudeGeometry(s, { depth: deep, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, -deep - 0.02, 0); };
const at3 = ([r, c], y = 0) => new T.Vector3(c - 7, y, r - 7);

// The board from the page, standing up. `paint` holds the page's own colours.
function world(model, paint) {
  const s = new T.Scene(), o = new T.Object3D(), flat = (more) => new T.MeshStandardMaterial({ roughness: 0.62, ...more }); s.environment = room;
  const tiles = new T.InstancedMesh(slab(0.435, 0.17, 0.2), flat(), model.cells.length); model.cells.forEach((t, i) => { o.position.copy(at3(t.at)); o.updateMatrix(); tiles.setMatrixAt(i, o.matrix); tiles.setColorAt(i, new T.Color(t.colour < 0 ? paint.cell : paint.c[t.colour])); }); tiles.receiveShadow = true; tiles.frustumCulled = false; s.add(tiles);
  const yard = slab(2.88, 0.88, 0.2); model.yards.forEach((y) => { const m = mesh(yard, flat({ color: y.colour < 0 ? paint.cell : paint.c[y.colour] })); m.position.copy(at3(y.at)); m.castShadow = false; s.add(m); });
  const well = new T.CircleGeometry(0.6, 40).rotateX(-Math.PI / 2), pale = flat({ color: '#ffffff', transparent: true, opacity: 0.26 }); model.wells.forEach((w) => { const m = mesh(well, pale); m.position.copy(at3(w, 0.006)); m.castShadow = false; s.add(m); });
  const tri = new T.Shape(); tri.moveTo(0, 0); tri.lineTo(-1.5, 1.5); tri.lineTo(-1.5, -1.5); const wedge = new T.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.2, 0);
  model.sides.forEach((k, side) => { const m = mesh(wedge, flat({ color: paint.c[k] })); m.rotation.y = -side * Math.PI / 2; m.castShadow = false; s.add(m); });
  const star = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, d = i % 2 ? 0.13 : 0.31; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } const sg = new T.ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2); model.cells.filter((t) => t.star).forEach((t) => { const m = mesh(sg, flat({ color: paint.mute })); m.position.copy(at3(t.at)); s.add(m); });
  const floor = new T.Mesh(new T.CircleGeometry(40, 32).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.22 })); floor.position.y = -0.22; floor.receiveShadow = true; s.add(floor);
  const sun = new T.DirectionalLight('#ffffff', 1.9); sun.position.set(-5, 11, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 0.5, far: 32 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
  const sky = new T.HemisphereLight('#ffffff', '#d8d8e0', 1.25), warm = new T.Color('#ffe2bd'), plain = new T.Color('#ffffff'); s.add(sun, sky);
  // Even light while it lies flat, so it matches the page; a low evening light once the camera is down.
  const blood = new T.Color('#ff9d86'), night = new T.Color('#c98a90');
  return { s, light(x, moon) { if (moon) { sun.position.set(mixed(-5, -7, x), mixed(11, 7, x), mixed(4, -4.5, x)); sun.intensity = mixed(1.9, 2.3, x); sun.color.copy(plain).lerp(blood, x); sky.color.copy(plain).lerp(night, x); sky.intensity = mixed(1.25, 0.5, x); s.environmentIntensity = mixed(0.38, 0.32, x); return; } sun.position.set(mixed(-5, -8.5, x), mixed(11, 6.2, x), mixed(4, -2.5, x)); sun.intensity = mixed(1.9, 3.1, x); sun.color.copy(plain).lerp(warm, x); sky.intensity = mixed(1.25, 0.42, x); s.environmentIntensity = mixed(0.38, 0.5, x); } };
}

// The camera hangs from a point on the board, at a tilt and a distance. At x = 0 it is right above, matching the page.
const turned = new T.Euler(0, 0, 0, 'YXZ');
function crane(eye, box, x, { on, yaw, tilt, far }) {
  const w = innerWidth, h = innerHeight; eye.aspect = w / h; eye.fov = w < h ? 2 * Math.atan(Math.tan(0.3) * Math.min(2.1, h / w * 1.1)) * 180 / Math.PI : 32; eye.updateProjectionMatrix();
  if (w < h) far *= 0.8;
  const unit = 15 / box.w, above = h * unit / 2 / Math.tan(eye.fov * Math.PI / 360), a = mixed(Math.PI / 2, tilt, x), y = yaw * x, d = above * (far / above) ** x; // zooms evenly
  const pan = 1 - (1 - x) * d / above * 1; P.set(mixed(-(box.x - w / 2) * unit, on.x, pan), on.y * x, mixed(-(box.y - h / 2) * unit, on.z, pan));
  eye.position.set(P.x + Math.sin(y) * Math.cos(a) * d, P.y + Math.sin(a) * d, P.z + Math.cos(y) * Math.cos(a) * d); turned.set(-a, y, 0); eye.quaternion.setFromEuler(turned);
}
// The side with the clearest view of a square, keeping as close to the player's own side as it can.
function clearest(at, pieces) { let best = 0, least = Infinity; for (let k = -5; k <= 5; k++) { const yaw = k * 0.13 + 0.01, dir = V(Math.sin(yaw), 0, Math.cos(yaw)); let cost = Math.abs(yaw) * 0.6; for (const q of pieces) { const d = V().copy(q).sub(at), along = d.dot(dir); if (along > 0.4 && along < 3.2) cost += Math.max(0, 1 - Math.hypot(d.x - dir.x * along, d.z - dir.z * along) / 0.8) * (3.4 - along); } if (cost < least) { least = cost; best = yaw; } } return best; }

// move: { s, p, path: [[r, c], …] from where it stands to the square it takes, hits: [{ s, p, home: [r, c] }] }
export function kill({ model, paint, move, finish, moon }) {
  const w = world(model, paint), { s } = w, is = (a, b) => a.s === b.s && a.p === b.p, find = (x) => model.pieces.find((q) => is(q, x)), way = WAYS[finish] ?? WAYS.shatter, add = (q) => { const p = pawn(q.colour, q.skin); p.size = q.size; p.colour = q.colour; p.spot = at3([q.r, q.c]); s.add(p.all); return p; };
  const hero = add(find(move)), was = hero.size, path = [hero.spot, ...move.path.slice(1).map((c) => at3(c))], end = path.at(-1), steps = path.length - 1, on = (d) => { d = clamp(d, 0, steps); const i = Math.min(steps - 1, Math.floor(d)); return V().copy(path[i]).lerp(path[i + 1], d - i); };
  const along = (d) => { const p = V(), reach = Math.min(0.7, d, steps - d); for (let k = -4; k <= 4; k++) p.add(on(d + k / 4 * reach)); return p.divideScalar(9); }; // rounds the corners
  const taken = move.hits.map((x, i) => { const p = add(find(x)); p.go = way.make(p, s, i, at3(x.home)); return p; }), crowd = model.pieces.filter((q) => !is(q, move) && !move.hits.some((x) => is(x, q))).map(add);
  const eye = new T.PerspectiveCamera(32, 1, 0.1, 90), yaw = clearest(end, crowd.map((p) => p.spot)), look = V(end.x, 0.95, end.z), long = 5.5, land = way.drop ? HIT : HIT + 1.35;
  return { s, eye, end: long, cues: [[way.drop ? HIT : HIT - 0.25, 'hit'], [long - 0.45, 'step']], say: [1.35, HIT + 0.25, 4.1], world: w, frame(t) {
    const h = t - (way.drop ? HIT : HIT - 0.25), x = ease(part(t, 0.08, 1.75)) * (1 - ease(part(t, 3.85, long - 0.05))), stand = ease(part(t, 0.1, 1)) * (1 - ease(part(t, long - 0.75, long - 0.08))), going = part(t, 3.75, long - 0.4), drift = ease(part(t, 0.9, 4.7));
    w.cover = part(t, 0.14, 0.5) * (1 - part(t, long - 0.36, long - 0.06));
    crowd.forEach((p) => put(p, p.spot, stand));
    // Lifted, carried over, and put down: one movement.
    const up = ease(part(t, 0.5, 1.35)), d = ease(part(t, 0.7, 2.15)) * steps, fall = way.drop ? part(t, HIT - 0.2, HIT) ** 2 : ease(part(t, HIT + 0.45, land)), high = 1.62 * up + (way.drop ? 0.22 * ease(part(t, 2, HIT - 0.2)) : 0);
    P.copy(along(d)); P.y = high * (1 - fall); hero.size = mixed(was, 1, up); put(hero, P, stand);
    taken.forEach((p) => { p.size = find(move.hits[taken.indexOf(p)]).size; put(p, p.spot, going > 0 ? stand : ease(part(t, 0.1, 1))); p.go(way.drop ? h + 0.07 : h, going); if (going > 0) p.all.scale.y *= stand > 0 ? mixed(0.1, 1, stand) : 1; });
    crane(eye, model.box, x, { on: look, yaw: yaw + (drift - 0.5) * 0.16 * (yaw < 0 ? -1 : 1), tilt: (innerWidth < innerHeight ? 0.68 : 0.6) - drift * 0.05, far: 9 - drift * 1.5 }); w.light(x, moon);
  } };
}

// The winner's pieces rise from home and move together, slowly.
const DANCE = {
  wave: (k, t) => ({ y: 0.5 * (0.5 - 0.5 * Math.cos(t * 2.6 - k * 2 * Math.PI)), a: 0 }), ring: (k, t) => ({ y: 0.25, a: t * 0.9 }), spiral: (k, t) => ({ y: 0.15 + k * 1.5 * ease(part(t, 0, 1.6)), a: t * 0.8 }), turn: (k, t) => ({ y: 0.7 * Math.sin(ease(part(t, 0.3 + k * 0.5, 1.7 + k * 0.5)) * Math.PI), a: 0, over: ease(part(t, 0.3 + k * 0.5, 1.7 + k * 0.5)) }),
};
export function party({ model, paint, winners }) {
  const w = world(model, paint), { s } = w, mine = new Set(winners.map((q) => q.colour)), dance = DANCE[winners[0].dance] ?? DANCE.wave, all = model.pieces.map((q) => { const p = pawn(q.colour, q.skin); p.size = p.was = q.size; p.spot = at3([q.r, q.c]); p.in = mine.has(q.colour); s.add(p.all); return p; }), top = all.filter((p) => p.in), eye = new T.PerspectiveCamera(32, 1, 0.1, 90), long = 5.2;
  return { s, eye, end: long, cues: [[1.1, 'hit']], say: [1, 1, 4.1], world: w, frame(t) {
    const x = ease(part(t, 0.08, 1.7)) * (1 - ease(part(t, 3.6, long - 0.05))), stand = ease(part(t, 0.1, 1)) * (1 - ease(part(t, long - 0.75, long - 0.08))), join = ease(part(t, 0.5, 1.7)) * (1 - ease(part(t, 3.5, 4.7)));
    w.cover = part(t, 0.14, 0.5) * (1 - part(t, long - 0.36, long - 0.06)); all.forEach((p) => { if (!p.in) put(p, p.spot, stand); });
    top.forEach((p, i) => { const k = i / top.length, m = dance(k, Math.max(0, t - 1.2)), a = k * Math.PI * 2 + 0.4 + m.a, r = top.length > 4 ? 1.5 : 1; P.set(Math.sin(a) * r, m.y, Math.cos(a) * r); p.size = mixed(p.was, 1.1, join); put(p, V().copy(p.spot).lerp(P, join), stand); const o = (m.over ?? 0) * Math.PI * 2 * (join > 0.99 || m.over < 1 ? 1 : 0); p.body.rotation.x = o; p.body.position.set(0, 0.65 - 0.65 * Math.cos(o), -0.65 * Math.sin(o)); });
    crane(eye, model.box, x, { on: V(0, 0.7, 0), yaw: (ease(part(t, 0.9, 4.6)) - 0.5) * 0.3, tilt: 0.52, far: top.length > 4 ? 11 : 9.4 }); w.light(x);
  } };
}
const wipe = (s) => s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); o.dispose?.(); });
const tone = new T.Color();
export function draw(canvas, it, t, paper = '#ffffff') {
  const g = studio(canvas); g.setPixelRatio(Math.min(sharp, devicePixelRatio)); if (canvas.w !== innerWidth || canvas.h !== innerHeight || canvas.q !== sharp) { canvas.q = sharp; g.setSize(innerWidth, innerHeight, false); canvas.w = innerWidth; canvas.h = innerHeight; }
  it.world.s.environment = room; it.frame(t); g.render(it.s, it.eye);
  if (canvas.nextElementSibling) canvas.nextElementSibling.style.opacity = it.eye.position.y > 14 ? 0 : clamp((14 - it.eye.position.y) / 8); // near and far go soft, like a lens up close
  tone.set(paper); canvas.style.backgroundColor = `rgb(${tone.getStyle().match(/\d+/g).slice(0, 3).join(' ')} / ${it.world.cover})`; // the page's own colour all the way through
}
// Gets the graphics card ready ahead of time, so the first kill cam starts at once. These are kept on purpose.
export async function warm(canvas, all) { const g = studio(canvas); for (const it of all) { it.world.s.environment = room; it.frame(2.6); await g.compileAsync(it.s, it.eye); } }
// Plays it once. `cue` hears steps and the blow; `say` hears which words to show. Resolves when it's over or skipped.
export function play(canvas, it, { cue = () => {}, say = () => {}, paper, stop } = {}) {
  return new Promise((done, bad) => {
    let from = 0, was = 0, slow = 0, cues = [...it.cues], word = -1; const end = () => { wipe(it.s); done(); };
    const step = (now) => { try {
      from ||= now; if (was && now - was > 45 && ++slow === 8) { sharp = Math.max(0.75, Math.min(sharp, devicePixelRatio) * 0.6); slow = 0; } was = now; const t = (now - from) / 1000; if (t >= it.end || stop?.aborted) return end();
      while (cues.length && t >= cues[0][0]) cue(cues.shift()[1]); const n = it.say.filter((x) => t >= x).length - 1; if (n !== word) say(word = n);
      draw(canvas, it, t, paper); requestAnimationFrame(step);
    } catch (e) { bad(e); } };
    requestAnimationFrame(step);
  });
}
