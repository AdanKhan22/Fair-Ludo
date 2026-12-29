// The kill cam and the victory. They happen in the game's own world: the camera leaves its seat, comes down
// to the action and goes back in one calm move. Every frame is worked out from the time alone.
import * as T from './three.js';
import { V, chance, clamp, ease, mixed, part } from './kit.js';
const P = V();
// Breaks a piece into parts that fit together exactly. Each part knows where it belongs.
// All parts are drawn in one go: every part is a bone, and its corners follow only that bone.
// The cutting is slow work, so more() does one row at a time while the camera is still on its way.
function shards(p, seed) {
  const r = chance(seed), { shape } = p, ROWS = 8, COLS = 7, grid = Array.from({ length: ROWS + 1 }, (_, i) => { const row = Array.from({ length: COLS }, (_, j) => [clamp((i + (i && i < ROWS ? (r() - 0.5) * 0.62 : 0)) / ROWS), (j + (r() - 0.5) * 0.6) / COLS * Math.PI * 2]); row.push([row[0][0], row[0][1] + Math.PI * 2]); return row; });
  const pale = p.mat.clone(); pale.color.lerp(new T.Color('#ffffff'), 0.3); pale.roughness = 0.85; p.mats.push(pale); const group = new T.Group(), list = [], N = 3, all = { skin: [], smooth: [], cut: [], skinBone: [], cutBone: [] };
  const cell = (i, j) => {
    const c = [grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]], uv = (x, y) => [0, 1].map((k) => mixed(mixed(c[0][k], c[1][k], x), mixed(c[3][k], c[2][k], x), y)), mid = shape.surface(...uv(0.5, 0.5), 0.5), at = (x, y, deep) => shape.surface(...uv(x, y), deep).sub(mid);
    const { skin, smooth, cut } = all, s0 = skin.length, c0 = cut.length, quad = (to, a, b, c2, d) => { for (const q of [a, b, c2, a, c2, d]) to.push(q.x, q.y, q.z); };
    const lean = (x, y) => { const [u, a] = uv(x, y), [r0, y0] = shape.at(u - 0.012), [r1, y1] = shape.at(u + 0.012), n = V(y1 - y0, r0 - r1, 0).normalize(); return V(Math.sin(a) * n.x, n.y, Math.cos(a) * n.x); };
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const q = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]].map(([x, y]) => [x / N, y / N]); quad(skin, ...q.map(([x, y]) => at(x, y, 0))); quad(smooth, ...q.map(([x, y]) => lean(x, y))); quad(cut, ...q.map(([x, y]) => at(x, y, 1)).reverse()); }
    for (let a = 0; a < N; a++) for (const e of [(k) => [k, 0], (k) => [1, k], (k) => [1 - k, 1], (k) => [0, 1 - k]]) { const [x, y] = e(a / N), [x2, y2] = e((a + 1) / N); quad(cut, at(x, y, 1), at(x2, y2, 1), at(x2, y2, 0), at(x, y, 0)); }
    const g = new T.Bone(), k = list.length; g.position.copy(mid); group.add(g); list.push({ g, home: mid, size: 0.05 });
    for (let n = s0; n < skin.length; n += 3) all.skinBone.push(k); for (let n = c0; n < cut.length; n += 3) all.cutBone.push(k);
  };
  const geo = (pos, bone, nor) => { const g = new T.BufferGeometry(), n = bone.length, on = new Uint16Array(n * 4), much = new Float32Array(n * 4); bone.forEach((k, at) => { on[at * 4] = k; much[at * 4] = 1; }); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('skinIndex', new T.BufferAttribute(on, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(much, 4)); if (nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g; };
  let row = 0; const more = (whole) => {
    while (row < ROWS) { for (let j = 0; j < COLS; j++) cell(row, j); row++; if (!whole) return; } if (row > ROWS) return; row++;
    const bones = list.map((q) => q.g), one = new T.Skeleton(bones, bones.map(() => new T.Matrix4())), still = new T.Matrix4(); for (const [g, m] of [[geo(all.skin, all.skinBone, all.smooth), p.mat], [geo(all.cut, all.cutBone), pale]]) { const o = new T.SkinnedMesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); o.bind(one, still); }
    rest();
  };
  const rest = () => { for (const m of [p.rim, p.extra]) { const g = new T.Group(), copy = m.clone(); g.add(copy); copy.position.set(0, 0, 0); group.add(g); list.push({ g, home: m.position.clone(), size: m === p.rim ? 0.02 : 0.2, whole: true, rim: m === p.rim }); }
  list.forEach((b) => { const a = Math.atan2(b.home.x, b.home.z) + (r() - 0.5) * 0.9; b.away = V(Math.sin(a), 0, Math.cos(a)); b.pace = 0.45 + r() * 0.75; b.up = 0.3 + r() * 0.9; b.axis = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); b.spin = b.whole ? (b.rim ? 0 : 1.2) : 2 + r() * 3; b.late = r(); }); };
  return { group, list, more };
}
// Thrown, falls, bounces once or twice, and stays. Gives how far it went and how high it is.
function thrown(t, y, v, floor) { let far = 0, slip = 1; const g = 9.8; for (let k = 0; k < 4; k++) { const fall = (v + Math.sqrt(v * v + 2 * g * Math.max(0, y - floor))) / g; if (t < fall) return [far + t * slip, Math.max(floor, y + v * t - g * t * t / 2)]; far += fall * slip; t -= fall; y = floor; v = (g * fall - v) * 0.26; slip *= 0.42; } return [far, floor]; }
// Time after the blow: it eases into slow motion and back out of it.
const SLOW = (() => { const a = [0], step = 1 / 240; for (let i = 0; i < 960; i++) { const t = i * step; a.push(a[i] + step * (1 - 0.74 * ease(part(t, 0, 0.16)) * (1 - ease(part(t, 0.55, 1.15))))); } return (t) => { const i = clamp(t * 240, 0, 959), n = Math.floor(i); return mixed(a[n], a[n + 1], i - n); }; })();
const HIT = 2.62, flying = new T.Quaternion(), upright = new T.Quaternion();
function broken(p, s, seed, home, moved) { // shared by the two that come apart
  const b = shards(p, seed); b.group.position.copy(p.spot); b.group.scale.setScalar(p.size); b.group.visible = false; s.add(b.group);
  return (h, going) => { b.more(h > -0.2); p.body.visible = h <= 0; b.group.visible = h > 0; if (h <= 0) return; b.list.forEach((q) => {
    const turn = moved(q, h, P), x = ease(part(going, q.late * 0.3, 0.7 + q.late * 0.3)), to = V().copy(home).sub(p.spot).divideScalar(p.size).add(q.home);
    flying.setFromAxisAngle(q.axis, turn); q.g.quaternion.copy(flying).slerp(upright, x); q.g.position.copy(P).lerp(to, x); q.g.position.y += Math.sin(x * Math.PI) * 1.5;
  }); };
}
const clipped = (p, plane) => p.all.traverse((m) => { if (m.material) { m.material.clippingPlanes = [plane]; m.material.side = T.DoubleSide; } });
const WAYS = {
  // The attacker drops straight through it.
  shatter: { drop: true, make: (p, s, i, home) => broken(p, s, 5 + i, home, (q, h, at) => { const t = SLOW(Math.max(0, h)), [far, y] = thrown(t, q.home.y, q.up * (q.whole ? 1.6 : 1), q.size); at.set(q.home.x + q.away.x * q.pace * far * (q.rim ? 0.3 : 2.1), y, q.home.z + q.away.z * q.pace * far * (q.rim ? 0.3 : 2.1)); return q.spin * far * 1.5; }) },
  // It comes apart in the air and hangs there.
  weightless: { make: (p, s, i, home) => broken(p, s, 9 + i, home, (q, h, at) => { const x = 1 - Math.exp(-h * 1.5); at.copy(q.home).addScaledVector(q.away, x * (0.5 + q.pace * 0.6)); at.y += x * (0.25 + (q.home.y - 0.4) * 0.7) * (0.6 + q.pace * 0.4) * (q.rim ? 0 : 1); return q.spin * x * 0.45; }) },
  // It goes down through the square, and comes up in its yard.
  sink: { make(p, s, i, home) { const top = new T.Plane(V(0, 1, 0), 0); clipped(p, top); return (h, going) => { const down = ease(part(h, 0, 1.15)), up = ease(part(going, 0.3, 1)); p.body.position.y = -1.6 * (going > 0 ? 1 - up : down); if (going > 0) p.all.position.copy(home); }; } },
  // It softens into a pool.
  melt: { make: (p, s, i, home) => { const wet = p.mat.roughness; return (h, going) => { const down = ease(part(h, 0, 1.2)), gone = ease(part(h, 0.85, 1.45)), up = ease(part(going, 0.3, 1)), k = going > 0 ? 1 - up : down; p.mat.roughness = mixed(wet, 0.08, k); const wide = (1 + 0.45 * ease(k)) * (going > 0 ? Math.max(0.001, ease(part(going, 0.25, 0.65))) : 1 - gone); p.body.scale.set(Math.max(0.001, wide), Math.max(0.001, 1 - 0.985 * k), Math.max(0.001, wide)); if (going > 0) p.all.position.copy(home); }; } },
  // It blows away as sand, from the top down.
  sand: { make(p, s, i, home) {
    const N = 2200, r = chance(17 + i), top = new T.Plane(V(0, -1, 0), 9), grain = new T.MeshStandardMaterial({ roughness: 0.8 }), many = new T.InstancedMesh(new T.BoxGeometry(0.02, 0.02, 0.02), grain, N), o = new T.Object3D(), c = new T.Color(), high = p.shape.head + 0.35; clipped(p, top); many.castShadow = true; many.frustumCulled = false; s.add(many); p.mats.push(grain); p.many = many;
    const grains = Array.from({ length: N }, (_, k) => { const g = r() < 0.3 ? V((r() - 0.5) * 0.4, p.shape.head + (r() - 0.5) * 0.4, (r() - 0.5) * 0.4) : p.shape.surface(r() ** 0.8, r() * 6.3); many.setColorAt(k, c.copy(p.paint).lerp(new T.Color('#ffffff'), r() * 0.3)); return { g: g.multiplyScalar(p.size), w: r(), v: r(), z: r() - 0.5 }; });
    return (h, going) => { const level = high * (1 - part(h, 0, 1.15)), again = going > 0; many.visible = h > 0 && going < 1; top.constant = again ? high * ease(part(going, 0.45, 1)) * 1.05 : h > 0 ? level : 9; if (again) p.all.position.copy(home);
      if (many.visible) { grains.forEach((q, k) => { const born = (1 - q.g.y / high) * 1.15, t = Math.max(0, h - born), x = 1 - Math.exp(-t * 1.3); o.position.set(p.spot.x + q.g.x + x * (1 + q.w * 1.3), Math.max(0.01, q.g.y + Math.sin(x * 2.4) * 0.3 * q.v - t * t * 0.32 * (0.4 + q.w)), p.spot.z + q.g.z + x * q.z * 0.9); const f = ease(part(going, q.w * 0.25, 0.55 + q.g.y * 0.32)); o.position.lerp(P.copy(home).add(q.g), f); o.position.y += Math.sin(f * Math.PI) * 1.2; o.scale.setScalar(h > born ? 1 - part(going, 0.9, 1) : 0.0001); o.rotation.set(q.w * 6, q.v * 6, 0); o.updateMatrix(); many.setMatrixAt(k, o.matrix); }); many.instanceMatrix.needsUpdate = true; } };
  } },
};
// The side with the clearest view of a square, keeping as close to the player's own side as it can.
function clearest(at, pieces) { let best = 0, least = Infinity; for (let k = -5; k <= 5; k++) { const yaw = k * 0.13 + 0.01, dir = V(Math.sin(yaw), 0, Math.cos(yaw)); let cost = Math.abs(yaw) * 0.6; for (const q of pieces) { const d = V().copy(q).sub(at), along = d.dot(dir); if (along > 0.4 && along < 3.2) cost += Math.max(0, 1 - Math.hypot(d.x - dir.x * along, d.z - dir.z * along) / 0.8) * (3.4 - along); } if (cost < least) { least = cost; best = yaw; } } return best; }

// Everything a kill cam draws, once, before the world is shown: the graphics card then knows it all, and nothing stops in the middle of the shot.
export function rehearse({ crew, scene }) {
  const all = new T.Group(), q = { colour: 0, skin: 'plain', pos: V(0, 0.5, 0), size: 1 }, whole = crew.single(q), cutaway = crew.single(q), b = shards(whole, 5); b.more(true); clipped(cutaway, new T.Plane(V(0, 1, 0), 99)); all.add(whole.all, cutaway.all, b.group); all.traverse((o) => { o.frustumCulled = false; }); scene.add(all); return all;
}

// path: where the attacker goes. taken: [{ key, home }]. The pieces are the ones already on the board.
export function kill(stage, { hero: heroKey, path, taken: gone, finish }) {
  const { crew, scene } = stage, hero = crew.list.get(heroKey), way = WAYS[finish] ?? WAYS.shatter, was = hero.size, start = hero.pos.clone(), way3 = [start, ...path.slice(1)], end = way3.at(-1), steps = way3.length - 1, on = (d) => { d = clamp(d, 0, steps); const i = Math.min(steps - 1, Math.floor(d)); return V().copy(way3[i]).lerp(way3[i + 1], d - i); };
  const along = (d) => { const p = V(), reach = Math.min(0.7, d, steps - d); for (let k = -4; k <= 4; k++) p.add(on(d + k / 4 * reach)); return p.divideScalar(9); }; // rounds the corners
  const taken = gone.map((x, i) => { const q = crew.list.get(x.key), p = crew.single(q); q.hidden = true; scene.add(p.all); const before = new Set(scene.children); p.go = way.make(p, scene, i, x.home); p.more = scene.children.filter((o) => !before.has(o)); return p; }), look = V(end.x, 0.7, end.z);
  const yaw = clearest(end, [...crew.list.values()].filter((q) => !q.hidden && q !== hero).map((q) => q.pos)), long = 5.5, land = way.drop ? HIT : HIT + 1.35;
  return { end: long, hit: way.drop ? HIT : HIT - 0.25, cues: [[0.55, 'lift'], [way.drop ? HIT : HIT - 0.25, 'hit'], [long - 0.45, 'step']], say: [1.35, HIT + 0.25, 4.1], frame(t) {
    const h = t - (way.drop ? HIT : HIT - 0.25), x = ease(part(t, 0.08, 1.75)) * (1 - ease(part(t, 3.85, long - 0.05))), going = part(t, 3.75, long - 0.4), drift = ease(part(t, 0.9, 4.7));
    const up = ease(part(t, 0.5, 1.35)), d = ease(part(t, 0.7, 2.15)) * steps, fall = way.drop ? part(t, HIT - 0.2, HIT) ** 2 : ease(part(t, HIT + 0.45, land)), high = 1.75 * up + (way.drop ? 0.22 * ease(part(t, 2, HIT - 0.2)) : 0);
    P.copy(along(d)); P.y += high * (1 - fall); hero.pos.copy(P); hero.size = mixed(was, 1, up); crew.sync(); taken.forEach((p) => p.go(way.drop ? h + 0.07 : h, going));
    stage.shoot(x, { on: look, yaw: yaw + (drift - 0.5) * 0.16 * (yaw < 0 ? -1 : 1), tilt: (stage.tall ? 0.62 : 0.54) - drift * 0.05, far: (stage.tall ? 8.8 : 7.6) - drift * 1.3 });
  }, done() { taken.forEach((p) => { scene.remove(p.all, ...p.more); p.more.forEach((o) => { o.traverse((m) => { m.skeleton?.dispose(); if (m.geometry && m.geometry !== p.shape.trim && !p.shape.heads.includes(m.geometry) && ![...crew.pools.values()].some((q) => q.geometry === m.geometry)) m.geometry.dispose(); }); o.dispose?.(); }); p.mats.forEach((m) => m.dispose()); }); gone.forEach((x) => { crew.list.get(x.key).hidden = false; }); } };
}
// The winner's pieces rise from home and move together, slowly.
const DANCE = {
  wave: (k, t) => ({ y: 0.5 * (0.5 - 0.5 * Math.cos(t * 2.6 - k * 2 * Math.PI)), a: 0 }), ring: (k, t) => ({ y: 0.25, a: t * 0.9 }), spiral: (k, t) => ({ y: 0.15 + k * 1.5 * ease(part(t, 0, 1.6)), a: t * 0.8 }), turn: (k, t) => ({ y: 0.7 * Math.sin(ease(part(t, 0.3 + k * 0.5, 1.7 + k * 0.5)) * Math.PI), a: 0, over: ease(part(t, 0.3 + k * 0.5, 1.7 + k * 0.5)) }),
};
export function party(stage, winners) {
  const { crew } = stage, mine = new Set(winners.map((q) => q.colour)), dance = DANCE[winners[0].dance] ?? DANCE.wave, top = [...crew.list.values()].filter((p) => mine.has(p.colour)).map((p) => ({ p, spot: p.pos.clone(), was: p.size })), long = 5.2;
  return { end: long, hit: 1.1, cues: [[1.1, 'hit']], say: [1, 1, 4.1], frame(t) {
    const x = ease(part(t, 0.08, 1.7)) * (1 - ease(part(t, 3.6, long - 0.05))), join = ease(part(t, 0.5, 1.7)) * (1 - ease(part(t, 3.5, 4.7)));
    top.forEach(({ p, spot, was }, i) => { const k = i / top.length, m = dance(k, Math.max(0, t - 1.2)), a = k * Math.PI * 2 + 0.4 + m.a, r = top.length > 4 ? 1.5 : 1; P.set(Math.sin(a) * r, m.y + stage.world.floor, Math.cos(a) * r); p.pos.copy(spot).lerp(P, join); p.size = mixed(was, 1.1, join); p.over = (m.over ?? 0) * Math.PI * 2 * (join > 0.99 || m.over < 1 ? 1 : 0); }); crew.sync();
    stage.shoot(x, { on: V(0, 0.6, 0), yaw: (ease(part(t, 0.9, 4.6)) - 0.5) * 0.3, tilt: 0.5, far: top.length > 4 ? 10.5 : 8.8 });
  }, done() { top.forEach(({ p, spot, was }) => { p.pos.copy(spot); p.size = was; p.over = 0; }); crew.sync(); } };
}
