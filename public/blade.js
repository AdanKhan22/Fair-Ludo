// The katana cam. The fourth kill in a row: one slow shot, low over the board, against the Blood Moon.
// A piece draws a katana, passes through the other, and puts it away. Only then does the other come apart.
// Every frame is worked out from the time alone, so nothing can jerk or drift.
import * as T from './three.js';
import { V, Pile, chance, clamp, ease, mixed, part, ring } from './kit.js';
const UP = V(0, 1, 0), LONG = 1.18, P = V(), A = V(), B = V(), M = new T.Matrix4(), O = new T.Object3D(), GONE = 0.0001;
const bend = (k) => -0.13 * k * k; // how far the blade curves away from its edge, k from the guard to the tip
export const TIMES = { stance: 1.4, draw: 1.45, guard: 2.35, dash: 2.8, through: 2.97, away: 3.3, click: 4.1, back: 5.0, end: 6.1 };

// ---------- the katana ----------
function steel() { // along +y, the edge towards +x
  const N = 26, p = [], c = [], half = 0.012, wide = 0.043, put = (q, col) => { p.push(...q); c.push(...col); }, FLAT = [0.5, 0.53, 0.58], EDGE = [0.98, 0.99, 1], line = (i) => { const k = i / N, tip = k > 0.9 ? Math.sqrt(1 - ((k - 0.9) / 0.1) ** 2 * 0.998) : 1, w = wide * mixed(1, 0.76, k), x = bend(k), y = k * LONG, back = x - w, edge = mixed(back, x + w, tip), ridge = mixed(back, x - w * 0.15, tip), h = half * mixed(1, 0.7, k) * (0.3 + 0.7 * tip); return { back: [back, y, 0], r1: [ridge, y, h], r2: [ridge, y, -h], edge: [edge, y, 0] }; };
  for (let i = 0; i < N; i++) { const a = line(i), b = line(i + 1); for (const [u, v, col, turn] of [['back', 'r1', FLAT, 0], ['r1', 'edge', EDGE, 0], ['back', 'r2', FLAT, 1], ['r2', 'edge', EDGE, 1]]) { const q = [a[u], a[v], b[v], a[u], b[v], b[u]]; for (const k of turn ? q.reverse() : q) put(k, col); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
function grip() {
  const g = new Pile(), oval = [1, 1, 0.62]; g.add(new T.CylinderGeometry(0.047, 0.05, 0.4, 14), { at: [0, -0.235, 0], size: oval, color: '#0d0b10' });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.add(new T.OctahedronGeometry(0.03), { at: [0, -0.075 - i * 0.063, s * 0.03], size: [0.8, 1, 0.24], color: '#cdbb93' });
  g.add(new T.CylinderGeometry(0.118, 0.118, 0.02, 24), { at: [0, -0.015, 0], size: [1, 1, 0.84], color: '#3b2a18' }).add(ring(0.112, 0.013, -0.015, 24), { size: [1, 1, 0.84], color: '#d8a640' }).add(new T.CylinderGeometry(0.052, 0.055, 0.045, 14), { at: [0, -0.445, 0], size: oval, color: '#d8a640' }).add(new T.CylinderGeometry(0.04, 0.042, 0.05, 12), { at: [-0.002, 0.02, 0], size: [1.12, 1, 0.45], color: '#d8a640' }); return g.done();
}
function sheath() {
  const g = new Pile(), N = 9; for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, x0 = bend(a), x1 = bend(b), h = (LONG + 0.05) / N; g.add(new T.CylinderGeometry(0.058, 0.06, h * 1.06, 14), { at: [(x0 + x1) / 2, (a + b) / 2 * (LONG + 0.05), 0], turn: [0, 0, Math.atan2(x0 - x1, h)], size: [1, 1, 0.6], color: '#140a0c' }); }
  g.add(ring(0.06, 0.012, 0.015, 16), { size: [1, 1, 0.62], color: '#d8a640' }); for (const y of [0.2, 0.235, 0.27, 0.305]) g.add(ring(0.062, 0.014, y, 16), { at: [bend(y / LONG), 0, 0], size: [1, 1, 0.66], color: '#b30f16' }); g.add(new T.SphereGeometry(0.06, 14, 8), { at: [bend(1), LONG + 0.05, 0], size: [1, 0.5, 0.6], color: '#d8a640' }); return g.done();
}
// Everything the shot needs that isn't a piece. Made once for each world, before it's first seen, so nothing stops in the middle.
export function arm({ scene }) {
  const all = new T.Group(), sword = new T.Group(), shine = new T.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.16, side: T.DoubleSide, emissive: '#9fb0c6', emissiveIntensity: 0.5 }), dark = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }); sword.add(new T.Mesh(steel(), shine), new T.Mesh(grip(), dark)); const saya = new T.Mesh(sheath(), dark);
  const wet = new T.MeshPhysicalMaterial({ color: '#b3060d', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#5a0205', emissiveIntensity: 0.35 }), drops = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), wet, 260), flesh = new T.MeshStandardMaterial({ color: '#b00a11', roughness: 0.62, envMapIntensity: 0.4, emissive: '#7a0408', emissiveIntensity: 0.45, side: T.DoubleSide });
  const cuts = [0, 1, 2].map(() => new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: { x: { value: 0 }, a: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float x, a; varying vec2 v; void main(){ float r = v.x, w = .5 * pow(max(0., sin(3.14159 * r)), .7), d = abs(v.y - .5) / max(w, .001), core = smoothstep(1., .0, d); float on = smoothstep(x + .02, x - .1, r); gl_FragColor = vec4(mix(vec3(1., .12, .08), vec3(1.5, 1.35, 1.25), core * core) * core * on * a, 1.); }' })));
  const moon = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float a; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); } void main(){ float r = length(v) / .62, q = n(v * 3.2 + 4.) * .55 + n(v * 7.) * .3 + n(v * 16.) * .15, disc = smoothstep(1.006, .994, r); vec3 c = mix(vec3(.20, .004, .004), vec3(.78, .045, .02), smoothstep(.22, .74, q)) * (1.08 - .5 * r * r); float glow = pow(max(0., 1. - (r - 1.) / .61), 3.) * .42 * step(1., r); gl_FragColor = vec4(mix(vec3(.6, .012, .008), c, disc), max(disc, glow) * a); #include <colorspace_fragment>\n }'.replace(' #include', '\n#include') })); moon.renderOrder = -5;
  drops.setColorAt?.(0, new T.Color('#fff')); for (const o of [...sword.children, saya, drops]) o.castShadow = true; all.add(sword, saya, drops, moon, ...cuts, new T.Mesh(new T.BoxGeometry(GONE, GONE, GONE), flesh)); all.traverse((o) => { o.frustumCulled = false; }); all.visible = false; scene.add(all); return { all, sword, saya, drops, cuts, moon, wet, flesh, scene };
}

// ---------- cutting a piece ----------
// A part is a list of triangles, eleven numbers for each corner: place, normal, picture, colour.
const S = 11, soup = (geo, y) => { const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color, out = []; for (let i = 0; i < p.count; i++) out.push(p.getX(i), p.getY(i) + y, p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), u?.getX(i) ?? 0, u?.getY(i) ?? 0, c?.getX(i) ?? 1, c?.getY(i) ?? 1, c?.getZ(i) ?? 1); if (g !== geo) g.dispose(); return out; };
function slice(tris, n, d) { // gives [above, below, the points along the cut]
  const up = [], down = [], rim = [];
  for (let i = 0; i < tris.length; i += S * 3) {
    const k = [0, 1, 2].map((j) => tris.slice(i + j * S, i + j * S + S)), h = k.map((q) => q[0] * n.x + q[1] * n.y + q[2] * n.z - d); if (h.every((x) => x >= 0)) { up.push(...k[0], ...k[1], ...k[2]); continue; } if (h.every((x) => x < 0)) { down.push(...k[0], ...k[1], ...k[2]); continue; }
    const a = [], b = []; for (let j = 0; j < 3; j++) { const q = k[j], r = k[(j + 1) % 3], x = h[j], y = h[(j + 1) % 3]; (x >= 0 ? a : b).push(q); if ((x >= 0) !== (y >= 0)) { const f = x / (x - y), m = q.map((v, z) => v + (r[z] - v) * f); a.push(m); b.push(m); rim.push(m); } }
    for (const [to, poly] of [[up, a], [down, b]]) for (let j = 1; j + 1 < poly.length; j++) to.push(...poly[0], ...poly[j], ...poly[j + 1]);
  }
  return [up, down, rim];
}
function lid(rim, n) { // closes the cut
  if (rim.length < 6) return []; const mid = [0, 1, 2].map((k) => rim.reduce((t, q) => t + q[k], 0) / rim.length), u = V(1, 0, 0).cross(n).normalize(), w = V().crossVectors(n, u), out = [], pts = rim.map((q) => { P.set(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]); return [Math.atan2(P.dot(w), P.dot(u)), q]; }).sort((a, b) => a[0] - b[0]);
  const c = (q) => [q[0], q[1], q[2], n.x, n.y, n.z, 0, 0, 1, 1, 1]; for (let i = 0; i < pts.length; i++) out.push(...c(mid), ...c(pts[i][1]), ...c(pts[(i + 1) % pts.length][1])); return out;
}
const flip = (t) => { const o = t.slice(); for (let i = 0; i < o.length; i += S) for (let k = 3; k < 6; k++) o[i + k] *= -1; return o; };
function pieces(p, planes, flesh) {
  const parts = []; p.body.children.forEach((o) => { if (o.isMesh) parts.push([o.geometry, o.material, o.position.y, o === p.shell]); else o.children.forEach((m, i) => parts.push([m.geometry, m.material, o.position.y, i === 0])); });
  let all = [{ made: parts.map(([g, m, y, whole]) => ({ tris: soup(g, y), mat: m, whole })), side: [] }];
  for (const { n, d } of planes) all = all.flatMap((f) => { const a = [], b = []; for (const { tris, mat, whole } of f.made) { const [up, down, rim] = slice(tris, n, d); if (up.length) a.push({ tris: up, mat, whole }); if (down.length) b.push({ tris: down, mat, whole }); if (whole) { const cap = lid(rim, n); if (cap.length) { a.push({ tris: flip(cap), mat: flesh }); b.push({ tris: cap, mat: flesh }); } } } return [{ made: a, side: [...f.side, 1] }, { made: b, side: [...f.side, 0] }].filter((x) => x.made.some((q) => q.whole)); });
  return all.map((f) => {
    const g = new T.Group(), mid = V(), all3 = [], by = new Map(); for (const { tris, mat } of f.made) by.set(mat, (by.get(mat) ?? []).concat(tris)); let c = 0; for (const t of by.values()) for (let i = 0; i < t.length; i += S) { mid.x += t[i]; mid.y += t[i + 1]; mid.z += t[i + 2]; c++; } mid.divideScalar(c);
    for (const [mat, t] of by) { const n = t.length / S, get = (from, size) => { const a = new Float32Array(n * size); for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) a[i * size + k] = t[i * S + from + k] - (from === 0 ? mid.getComponent(k) : 0); return new T.BufferAttribute(a, size); }, geo = new T.BufferGeometry(); geo.setAttribute('position', get(0, 3)); geo.setAttribute('normal', get(3, 3)); geo.setAttribute('uv', get(6, 2)); geo.setAttribute('color', get(8, 3)); const o = new T.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); const a = geo.attributes.position; for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 60))) all3.push(V().fromBufferAttribute(a, i)); }
    return { g, mid, pts: all3, side: f.side, big: c };
  });
}

// ---------- the shot ----------
// Which way to cut: a clear line through the square, seen from as near the player's own side as possible.
function aimAt(end, from, others) {
  let best = null, least = Infinity; for (let k = -6; k <= 6; k++) for (const s of [1, -1]) { const yaw = k * 0.13 + 0.01, c = V(Math.sin(yaw), 0, Math.cos(yaw)), f = V(c.z * s, 0, -c.x * s); let cost = Math.abs(yaw) * 0.9 + (f.dot(P.copy(end).sub(from)) < 0 ? 0.5 : 0); for (const m of [-1.8, 1.8]) cost += 3 * Math.max(0, Math.max(Math.abs(end.x + f.x * m), Math.abs(end.z + f.z * m)) - 7.1);
    for (const q of others) { const d = V().copy(q).sub(end), x = d.dot(f), z = d.dot(c); if (Math.abs(x) < 2.6 && z > -0.8 && z < 4) cost += 0.22; } if (cost < least) { least = cost; best = { yaw, c, f }; } } return best;
}
const axis = (f, along, high) => V().copy(f).multiplyScalar(along).addScaledVector(UP, high).normalize();
const held = (at, blade, edge) => { A.copy(blade).normalize(); B.copy(edge).addScaledVector(A, -edge.dot(A)).normalize(); return { at, q: new T.Quaternion().setFromRotationMatrix(M.makeBasis(B, A, P.crossVectors(B, A))) }; };
const swing = (o, a, b, x) => { o.position.copy(a.at).lerp(b.at, x); o.quaternion.copy(a.q).slerp(b.q, x); };

export function katana(stage, { hero: key, path, taken: gone, blood = true }) {
  const { crew, scene, gl } = stage, tools = stage.armed, K = TIMES, hero = crew.list.get(key), was = hero.size, start = hero.pos.clone(), end = path.at(-1).clone(), base = gl.toneMappingExposure, goneKeys = gone.map((x) => x.key), rest = [...crew.list.values()].filter((q) => q !== hero && !goneKeys.includes(q.key)), tall = stage.tall;
  const { yaw, c, f } = aimAt(end, start, rest.map((q) => q.pos)), reach = tall ? 1.4 : 1.6, lean = tall ? 0.95 : 0.2, side = Math.sign(f.dot(V(Math.cos(yaw), 0, -Math.sin(yaw)))) || 1, look = yaw - side * lean, eye = V(Math.sin(look), 0, Math.cos(look)), stand = end.clone().addScaledVector(f, -reach), past = end.clone().addScaledVector(f, reach);
  // Others in the way step out of the picture while the camera comes down, and come back with it.
  const hide = rest.filter((q) => { const d = V().copy(q.pos).sub(end), x = d.dot(f), z = d.dot(c); return (Math.abs(x) < reach + 0.75 && Math.abs(z) < 0.8) || (d.dot(eye) > 0.3 && Math.abs(d.dot(V(eye.z, 0, -eye.x))) < 2.3); }).map((q) => ({ q, size: q.size }));
  // Three cuts. Seen from the camera each is a clean line.
  const size = crew.list.get(goneKeys[0]).size * crew.shape.size, cuts = [[0.36, 0.42], [0.66, -0.5], [0.98, 0.3]].map(([y, a]) => ({ y, a, n: V().copy(UP).multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a)), d: y * Math.cos(a) }));
  const taken = gone.map((x) => { const q = crew.list.get(x.key), p = crew.single(q); q.hidden = true; scene.add(p.all); const bits = pieces(p, cuts, tools.flesh), g = new T.Group(); g.position.copy(p.spot); g.scale.setScalar(p.size); g.visible = false; bits.forEach((b, i) => {
    g.add(b.g); const high = b.side.reduce((n, s) => n + s, 0); let push = 0; cuts.forEach((k, j) => { if (b.side[j]) push += Math.sign(k.a) * (0.5 + 0.18 * j); }); b.push = high ? push * 1.15 + (i % 2 ? 0.12 : -0.12) : 0; b.late = high ? (3 - high) * 0.13 : 0; b.turn = high ? Math.sign(b.push || 1) * (1.05 + high * 0.28) : 0; b.near = high ? (i % 3 - 0.6) * 0.3 : 0; b.low = high === 0;
  }); scene.add(g); return { ...p, bits, g }; });
  // Blood: out of the cuts, mostly along them, some towards the camera.
  const r = chance(23), N = blood ? 260 : 0, at0 = V(end.x, end.y, end.z), wet = Array.from({ length: N }, (_, i) => { const k = cuts[i % 3], s = (r() < 0.72 ? Math.sign(k.a) : -Math.sign(k.a)), fast = 0.4 + r() ** 1.5 * 3.4; return { from: at0.clone().addScaledVector(UP, k.y * size).addScaledVector(f, (r() - 0.5) * 0.4), v: V().copy(f).multiplyScalar(s * fast).addScaledVector(eye, (r() - 0.25) * 1.9).addScaledVector(UP, 1 + r() * 2.7), s: 0.009 + r() ** 4 * 0.042, late: r() ** 2 * 0.5 }; });
  const floor = stage.world.floor, pools = wet.map((w) => { const h = w.from.y - floor, t = (w.v.y + Math.sqrt(w.v.y ** 2 + 19.6 * Math.max(0, h))) / 9.8; return { t, at: w.from.clone().addScaledVector(w.v, t).setY(floor + 0.012) }; });
  const spine = V().crossVectors(UP, f), hand = (at) => at.clone().addScaledVector(c, 0.5), worn = axis(f, -0.9, -0.42), out = LONG + 0.1; // the axis the pieces turn on, and how the sheath hangs
  const pose = (h) => { const p = hand(h), mouth = p.clone().addScaledVector(UP, 0.68).addScaledVector(f, 0.3), over = axis(f, -0.42, 0.9); return { sheath: held(mouth, worn, over), drawn: held(mouth.clone().addScaledVector(worn, -out), worn, over), guard: held(p.clone().addScaledVector(UP, 0.82).addScaledVector(f, 0.12), axis(f, -0.22, 1), f), cut: held(p.clone().addScaledVector(UP, 0.7).addScaledVector(f, 0.42), axis(f, 1, -0.1), axis(f, -0.1, -1)) }; };
  const focus = V(end.x, end.y + (tall ? 1.05 : 0.98), end.z), cues = [[K.draw, 'draw'], [K.dash, 'hit'], [K.click - 0.06, 'click'], ...(blood ? [[K.click + 0.16, 'splash']] : []), [K.end - 0.4, 'step']].sort((a, b) => a[0] - b[0]);
  tools.all.visible = true; tools.wet.opacity = 1;
  return { end: K.end, hit: K.dash, cues, say: [K.click + 0.12, K.back + 0.35], frame(t) {
    const x = ease(part(t, 0.05, 1.6)) * (1 - ease(part(t, K.back, K.end))), away = part(t, K.back + 0.05, K.end - 0.15), drift = ease(part(t, 0.8, K.back + 0.3)), dash = part(t, K.dash, K.through), slide = 1 - (1 - part(t, K.through, K.through + 0.4)) ** 3;
    // The piece: up from its square, down where it stands, through, and at last onto the square it won.
    const go = ease(part(t, 0.3, K.stance)), home = ease(away); hero.pos.copy(start).lerp(stand, go); hero.pos.y += Math.sin(go * Math.PI) * 0.8; if (t > K.dash) hero.pos.copy(stand).lerp(past, 0.9 * dash + 0.1 * slide); if (away > 0) { hero.pos.copy(past).lerp(end, home); hero.pos.y += Math.sin(home * Math.PI) * 0.7; } hero.size = mixed(was, 1, go);
    hide.forEach(({ q, size: s }) => { q.size = s * Math.max(GONE, 1 - ease(part(t, 0.25, 1)) + ease(part(t, K.back + 0.3, K.end - 0.1))); }); crew.sync();
    // The katana.
    const show = ease(part(t, 0.7, K.stance)) * (1 - ease(part(t, K.back - 0.1, K.back + 0.45))), k = pose(hero.pos), { sword, saya } = tools; for (const o of [sword, saya]) o.scale.setScalar(Math.max(GONE, show)); saya.position.copy(k.sheath.at); saya.quaternion.copy(k.sheath.q);
    if (t < K.guard - 0.4) swing(sword, k.sheath, k.drawn, ease(part(t, K.draw, K.guard - 0.4))); else if (t < K.dash) swing(sword, k.drawn, k.guard, ease(part(t, K.guard - 0.4, K.guard + 0.12))); else if (t < K.away) swing(sword, k.guard, k.cut, ease(part(t, K.dash - 0.0, K.through + 0.03))); else if (t < K.away + 0.4) swing(sword, k.cut, k.drawn, ease(part(t, K.away, K.away + 0.4))); else swing(sword, k.drawn, k.sheath, ease(part(t, K.away + 0.4, K.click)));
    // Thin lines of light where it cut. They fade; nothing flashes.
    tools.cuts.forEach((m, i) => { const q = cuts[i], u = m.material.uniforms, on = K.dash + 0.03 + i * 0.05; u.x.value = 1.15 * ease(part(t, on, on + 0.16)); u.a.value = 0.95 * (1 - ease(part(t, on + 0.22, on + 0.75))); m.visible = t > on && u.a.value > 0; if (!m.visible) return; const s = Math.sign(q.a), along = V().copy(f).multiplyScalar(Math.cos(q.a)).addScaledVector(UP, -Math.sin(q.a)).multiplyScalar(s), nrm = V().crossVectors(along, q.n); if (nrm.dot(eye) < 0) nrm.negate(); m.quaternion.setFromRotationMatrix(M.makeBasis(along, V().crossVectors(nrm, along), nrm)); m.position.copy(end).addScaledVector(UP, q.y * size).addScaledVector(eye, 0.5); m.scale.set(2.3, 0.05, 1); });
    // The other one stands whole until the sword is home.
    const h = t - K.click, fade = 1 - ease(part(t, K.back - 0.15, K.back + 0.5)); taken.forEach((p) => {
      p.body.visible = h <= 0; p.g.visible = h > 0 && fade > 0; if (h <= 0 || !p.g.visible) return; p.bits.forEach((b) => {
        const u = Math.max(0, h - b.late * 0.6), lead = u < 0.32 ? 0.5 * u * u / 0.32 : u - 0.16, far = 1 - Math.exp(-1.7 * lead), turn = b.turn * ease(part(u, 0.12, 1.05)); b.g.quaternion.setFromAxisAngle(spine, turn); let low = 0; for (const q of b.pts) low = Math.min(low, P.copy(q).applyQuaternion(b.g.quaternion).y);
        const fall = Math.max(0, u - 0.2), y = b.low ? b.mid.y : Math.max(-low + 0.01, b.mid.y - Math.abs(b.push) * 0.32 * Math.min(lead, 0.6) - 3.6 * fall * fall); b.g.position.copy(b.mid).addScaledVector(f, b.push * far * 1.25).addScaledVector(c, b.near * far).setY(y); }); p.g.scale.setScalar(p.size * Math.max(GONE, fade)); });
    if (N) { wet.forEach((w, i) => { const u = h - w.late * 0.5, land = pools[i]; if (u <= 0) O.scale.setScalar(GONE); else if (u < land.t) { P.copy(w.v); P.y -= 9.8 * u; O.position.copy(w.from).addScaledVector(w.v, u); O.position.y -= 4.9 * u * u; O.quaternion.setFromUnitVectors(UP, A.copy(P).normalize()); const q = 1.2 + P.length() * 0.75; O.scale.set(w.s, w.s * q, w.s); } else { const g = w.s * (1.3 + 2.4 * ease(part(u, land.t, land.t + 0.18))) * Math.max(GONE, fade); O.position.copy(land.at); O.quaternion.identity(); O.scale.set(g * 1.15, Math.max(GONE, g * 0.12), g); } O.updateMatrix(); tools.drops.setMatrixAt(i, O.matrix); }); tools.drops.instanceMatrix.needsUpdate = true; } tools.drops.count = h > 0 ? N : 0;
    // The light goes down and the moon comes up behind them.
    gl.toneMappingExposure = base * mixed(1, 0.9, x); const m = tools.moon; m.material.uniforms.a.value = ease(part(x, 0.35, 0.95)); m.visible = x > 0.3; const turn = look + (drift - 0.5) * 0.12 * -side;
    stage.shoot(x, { on: focus, yaw: turn, tilt: mixed(0.13, 0.075, drift), far: (tall ? 11.7 : 7.4) - drift * (tall ? 1.3 : 1) }); m.position.set(end.x - Math.sin(look) * 70, (tall ? 12 : 8.2) - 5 * (1 - x), end.z - Math.cos(look) * 70); m.lookAt(stage.eye.position); m.scale.setScalar(tall ? 24 : 27);
  }, done() { gl.toneMappingExposure = base; tools.all.visible = false; hide.forEach(({ q, size: s }) => { q.size = s; }); hero.size = 1; hero.pos.copy(end); goneKeys.forEach((x) => { crew.list.get(x).hidden = false; }); taken.forEach((p) => { p.bits.forEach((b) => b.g.children.forEach((o) => o.geometry.dispose())); scene.remove(p.all, p.g); p.mats.forEach((m) => m.dispose()); }); crew.sync(); } };
}
