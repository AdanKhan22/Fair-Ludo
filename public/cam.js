// The kill cam and the victory dance. Both happen on the real board: the camera starts exactly
// where the flat board is on the page, dives in, and flies back out to it.
// Every frame is worked out from the time alone, so all phones show the same thing.
import * as T from './three.js';

const PAINT = ['#e0242f', '#0f9a4b', '#f5b400', '#2c67f2'], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const part = (t, a, b) => clamp((t - a) / (b - a)), smooth = (x) => x * x * (3 - 2 * x), mixed = (a, b, x) => a + (b - a) * x, HIT = 1.9;
const back = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2; // goes a little too far, then settles
const chance = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const shiny = (color, more) => new T.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.05, ...more });
const glow = (color, more) => new T.MeshBasicMaterial({ color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, ...more });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };

// A Ludo piece with a face. The skins are worn on top, so the colour stays clear.
const PLAIN = { brow: true };
function pawn(colour, skin, { brow } = PLAIN) {
  const all = new T.Group(), body = new T.Group(), head = new T.Group(), mat = shiny(PAINT[colour]), white = shiny('#ffffff'), dark = shiny('#15151a');
  const line = [[0, 0], [0.4, 0], [0.42, 0.05], [0.4, 0.12], [0.33, 0.18], [0.25, 0.3], [0.18, 0.5], [0.155, 0.66], [0.2, 0.72], [0.2, 0.77], [0.1, 0.8], [0, 0.8]].map((p) => new T.Vector2(...p));
  body.add(mesh(new T.LatheGeometry(line, 40), mat)); const rim = mesh(new T.CylinderGeometry(0.47, 0.47, 0.07, 40), white, 0, 0.035, 0); rim.castShadow = false; body.add(rim); head.position.y = 1.0; head.add(mesh(new T.SphereGeometry(0.3, 40, 28), mat)); body.add(head); all.add(body);
  const eyes = [-1, 1].map((k) => { const e = new T.Group(); e.position.set(k * 0.115, 0.04, 0.24); e.add(mesh(new T.SphereGeometry(0.095, 20, 16), white)); const p = mesh(new T.SphereGeometry(0.048, 14, 12), dark, 0, 0, 0.062); e.add(p); e.pupil = p; for (const m of [e.children[0], p]) m.castShadow = m.receiveShadow = false; head.add(e); return e; });
  const brows = [-1, 1].map((k) => { const b = mesh(new T.CapsuleGeometry(0.021, 0.12, 4, 8), dark, k * 0.12, 0.175, 0.255); b.rotation.z = Math.PI / 2; b.visible = brow; b.castShadow = b.receiveShadow = false; head.add(b); return b; });
  const mouth = mesh(new T.SphereGeometry(0.05, 16, 12), dark, 0, -0.115, 0.262); mouth.scale.set(1, 0.4, 0.4); head.add(mouth);
  const smile = mesh(new T.TorusGeometry(0.085, 0.018, 8, 24, Math.PI), dark, 0, -0.085, 0.275); smile.rotation.z = Math.PI; smile.visible = false; head.add(smile);
  if (skin === 'cat') for (const k of [-1, 1]) { const e = mesh(new T.ConeGeometry(0.12, 0.24, 4), mat, k * 0.18, 0.3, 0); e.rotation.z = -k * 0.35; const i = mesh(new T.ConeGeometry(0.065, 0.14, 4), shiny('#ffc2cf'), k * 0.182, 0.295, 0.055); i.rotation.z = -k * 0.35; head.add(e, i); for (const j of [-1, 1]) { const w = mesh(new T.CylinderGeometry(0.006, 0.006, 0.2, 5), white, k * 0.25, -0.07 + j * 0.02, 0.2); w.rotation.z = Math.PI / 2 + j * k * 0.16; head.add(w); } }
  if (skin === 'robot') { const steel = shiny('#c9ced8', { metalness: 0.9, roughness: 0.25 }); head.add(mesh(new T.CylinderGeometry(0.014, 0.014, 0.2, 8), steel, 0, 0.38, 0), mesh(new T.SphereGeometry(0.05, 14, 12), new T.MeshBasicMaterial({ color: '#8ff7ff' }), 0, 0.5, 0)); for (const k of [-1, 1]) { const e = mesh(new T.CylinderGeometry(0.1, 0.1, 0.09, 20), steel, k * 0.31, 0, 0); e.rotation.z = Math.PI / 2; head.add(e); } const ring = mesh(new T.TorusGeometry(0.2, 0.035, 10, 32), steel, 0, 0.74, 0); ring.rotation.x = Math.PI / 2; body.add(ring); }
  if (skin === 'crown') { const gold = shiny('#ffc93c', { metalness: 0.95, roughness: 0.2, side: T.DoubleSide }); head.add(mesh(new T.CylinderGeometry(0.21, 0.19, 0.11, 28, 1, true), gold, 0, 0.29, 0)); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; head.add(mesh(new T.ConeGeometry(0.055, 0.15, 4), gold, Math.sin(a) * 0.2, 0.41, Math.cos(a) * 0.2), mesh(new T.SphereGeometry(0.024, 10, 8), shiny(i % 2 ? '#ff4d6d' : '#5ad1ff'), Math.sin(a) * 0.2, 0.5, Math.cos(a) * 0.2)); } }
  if (skin === 'ghost') { mat.transparent = true; mat.opacity = 0.6; mat.emissive.set(PAINT[colour]); mat.emissiveIntensity = 0.45; const halo = mesh(new T.TorusGeometry(0.17, 0.02, 10, 32), new T.MeshBasicMaterial({ color: '#fff7c2' }), 0, 0.42, 0); halo.rotation.x = Math.PI / 2; head.add(halo); }
  const mood = (angry, fear, look = [0, 0], glad = false) => {
    smile.visible = glad; mouth.visible = !glad;
    brows.forEach((b, i) => { const k = i ? 1 : -1; b.rotation.z = Math.PI / 2 + k * (angry * 0.55 - fear * 0.45); b.position.y = 0.175 - angry * 0.03 + fear * 0.045; });
    eyes.forEach((e) => { e.scale.setScalar(1 + fear * 0.28); e.pupil.scale.setScalar(1 - fear * 0.42); e.pupil.position.set(look[0] * 0.035, look[1] * 0.035, 0.062); });
    mouth.scale.set(1 + angry * 0.5, 0.4 + fear * 1.1, 0.4);
  };
  mood(0, 0); return { all, body, head, mood, mat };
}

let left = 1; // bits shrink away as the camera leaves
// Bits that fly off, bounce once or twice, and stay on the floor.
function bits(scene, n, colors, { seed = 5, size = 0.09, speed = 3, up = 4, metal = 0, from = 0.45, at = 0 } = {}) {
  const r = chance(seed), many = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: 0.35, metalness: metal, flatShading: true }), n), o = new T.Object3D(), c = new T.Color();
  const all = Array.from({ length: n }, (_, i) => { const a = r() * Math.PI * 2, v = speed * (0.25 + r()); many.setColorAt(i, c.set(colors[i % colors.length])); return { x: Math.cos(a) * v, z: Math.sin(a) * v, y: up * (0.25 + r()), h: from * (0.3 + r() * 1.8), s: size * (0.35 + r()), w: r() * 9 }; });
  many.castShadow = true; many.frustumCulled = false; scene.add(many);
  return (t) => { many.visible = t > 0; if (t <= 0) return; all.forEach((b, i) => {
    let rest = t, y = b.h, v = b.y, far = 0, drag = 1; const g = 9.8;
    for (let k = 0; k < 3; k++) { const fall = (v + Math.sqrt(v * v + 2 * g * Math.max(0, y - 0.04))) / g; if (rest < fall) { y += v * rest - g * rest * rest / 2; far += rest * drag; rest = 0; break; } far += fall * drag; rest -= fall; y = 0.04; v = (g * fall - v) * 0.36; drag *= 0.5; }
    o.position.set(at + b.x * far, Math.max(0.03, y), b.z * far); const spin = b.w * far * 1.4; o.rotation.set(spin, spin * 0.7, b.w); o.scale.setScalar(b.s * left); o.updateMatrix(); many.setMatrixAt(i, o.matrix);
  }); many.instanceMatrix.needsUpdate = true; };
}
const ripple = (scene, color, y = 0.03) => { const m = new T.Mesh(new T.RingGeometry(0.72, 1, 64), glow(color, { side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m); return (t, far = 3.4, long = 0.6) => { const x = part(t, 0, long); m.visible = t > 0 && x < 1; m.scale.setScalar(0.2 + far * (1 - (1 - x) ** 3)); m.material.opacity = (1 - x) * 0.9; }; };
const flatten = (v, t, to = 0.09) => { if (t <= 0) return; const x = part(t, 0, 0.07), wob = 1 + Math.sin(t * 34) * 0.35 * Math.exp(-t * 6); v.body.scale.set(mixed(1, 1.75, x) * (2 - wob), mixed(1, to, x) * wob, mixed(1, 1.75, x) * (2 - wob)); };

// Each finisher builds its things and returns what happens at a moment. `h` is the time since the hit.
const FINISH = {
  hammer(s, v, a) {
    const it = new T.Group(), steel = shiny('#aab2c0', { metalness: 0.95, roughness: 0.22 }), gold = shiny('#ffc93c', { metalness: 0.9, roughness: 0.25 });
    it.add(mesh(new T.CylinderGeometry(0.055, 0.07, 1.5, 16), shiny('#6b3f22', { roughness: 0.7 }), 0, 0.6, 0)); const head = mesh(new T.CylinderGeometry(0.34, 0.34, 0.95, 32), steel, 0, 1.35, 0); head.rotation.z = Math.PI / 2; it.add(head);
    for (const k of [-1, 1]) { const b = mesh(new T.TorusGeometry(0.34, 0.045, 12, 36), gold, k * 0.4, 1.35, 0); b.rotation.y = Math.PI / 2; it.add(b); } it.position.set(-1.3, 0.3, 0.12); s.add(it);
    const chips = bits(s, 70, [v.paint, v.paint, '#ffffff'], { size: 0.07, speed: 2.8, up: 3 }), ring = ripple(s, '#fff2cc');
    return (t, h) => { it.scale.setScalar(Math.max(0.001, back(part(t, 0.85, 1.2)) * left)); const up = smooth(part(t, 1.1, 1.62)), hit = part(t, 1.68, HIT) ** 3; it.rotation.z = up * 0.75 - hit * (0.75 + Math.PI / 2) + (h > 0 ? Math.sin(h * 30) * 0.1 * Math.exp(-h * 9) : 0) + smooth(part(h, 0.75, 1.2)) * 1.5; a.body.rotation.z = up * 0.22 - hit * 0.4 + smooth(part(h, 0.6, 1.1)) * 0.18; flatten(v, h); chips(h); ring(h); };
  },
  foot(s, v) {
    const it = new T.Group(), skin = shiny('#e9b48c', { roughness: 0.55 }), nail = shiny('#fbe3d6', { roughness: 0.3 }), sole = mesh(new T.SphereGeometry(0.62, 40, 28), skin, -0.15, 0.27, 0); sole.scale.set(1.55, 0.46, 0.92); it.add(sole);
    const heel = mesh(new T.SphereGeometry(0.45, 32, 24), skin, -0.78, 0.38, 0); it.add(heel, mesh(new T.CylinderGeometry(0.42, 0.36, 5, 32), skin, -0.8, 2.9, 0));
    [[0.76, -0.4, 0.21], [0.86, -0.13, 0.155], [0.85, 0.11, 0.14], [0.78, 0.32, 0.125], [0.67, 0.5, 0.11]].forEach(([x, z, r]) => { const toe = mesh(new T.SphereGeometry(r, 24, 18), skin, x, r + 0.03, z); toe.scale.x = 1.25; const n = mesh(new T.SphereGeometry(r * 0.55, 16, 12), nail, x + r * 0.75, r * 1.65, z); n.scale.y = 0.4; it.add(toe, n); });
    const cuff = mesh(new T.TorusGeometry(0.45, 0.1, 14, 40), shiny('#3b3f8f', { roughness: 0.8 }), -0.8, 1.6, 0); cuff.rotation.x = Math.PI / 2; it.add(cuff, mesh(new T.CylinderGeometry(0.62, 0.48, 3.4, 32), shiny('#3b3f8f', { roughness: 0.85 }), -0.8, 3.3, 0));
    it.rotation.y = -0.9; it.position.z = -0.1; s.add(it); const chips = bits(s, 46, [v.paint, '#d8d8de'], { size: 0.06, speed: 3.4, up: 2.4, from: 0.1 }), ring = ripple(s, '#ffffff');
    return (t, h) => { it.scale.setScalar(Math.max(0.001, left)); it.visible = t > 1.4; const down = part(t, 1.45, HIT) ** 3, up = smooth(part(h, 0.85, 1.4)); it.position.y = mixed(6, 0, down) + up * 3.6; it.position.x = up * -0.4 + (h > 0.2 && h < 0.85 ? Math.sin(h * 26) * 0.05 : 0); it.rotation.x = h > 0.2 && h < 0.85 ? Math.sin(h * 26) * 0.05 : 0; flatten(v, h, 0.05); chips(h); ring(h); };
  },
  lightning(s, v) {
    const r = chance(11), cloud = new T.Group(), fluff = shiny('#4a4f63', { roughness: 1 }); for (let i = 0; i < 13; i++) cloud.add(mesh(new T.SphereGeometry(0.2 + r() * 0.2, 20, 16), fluff, (r() - 0.5) * 1.7, (r() - 0.5) * 0.25, (r() - 0.5) * 0.9)); cloud.position.y = 2.42; s.add(cloud);
    const bolts = [0, 1, 2].map((k) => { const g = new T.Group(), q = chance(k + 3); let x = 0, z = 0; for (let y = 2.35; y > 1.25; y -= 0.16) { const nx = y < 1.45 ? 0 : (q() - 0.5) * 0.6, nz = (q() - 0.5) * 0.25, len = Math.hypot(nx - x, 0.16), b = new T.Mesh(new T.BoxGeometry(0.055, len + 0.04, 0.055), new T.MeshBasicMaterial({ color: '#ffffff' })), w = new T.Mesh(new T.BoxGeometry(0.2, len + 0.1, 0.2), glow('#6fb6ff', { opacity: 0.45 })); for (const m of [b, w]) { m.position.set((x + nx) / 2, y - 0.08, (z + nz) / 2); m.rotation.z = Math.atan2(x - nx, -0.16) + Math.PI; g.add(m); } x = nx; z = nz; } s.add(g); return g; });
    const lamp = new T.PointLight('#9fd0ff', 0, 12); lamp.position.set(0, 1.6, 1); s.add(lamp); const ash = bits(s, 130, ['#1c1c20', '#2c2c33', '#46464f'], { size: 0.055, speed: 0.7, up: 0.7, from: 0.5 }), ring = ripple(s, '#8cc8ff'), was = v.mat.color.clone(), soot = new T.Color('#141417');
    return (t, h) => { const on = back(part(t, 0.85, 1.35)); cloud.scale.setScalar(Math.max(0.001, on * (1 - smooth(part(h, 0.9, 1.4))))); cloud.position.x = Math.sin(t * 9) * 0.03; const zap = h > 0 && h < 0.42; bolts.forEach((b, i) => { b.visible = zap && Math.floor(h * 22) % 3 === i; }); lamp.intensity = zap ? 26 * (0.5 + 0.5 * Math.sin(h * 90)) : t > 1.4 && t < 1.55 ? 14 : 0;
      v.mat.color.copy(was).lerp(soot, part(h, 0.05, 0.4)); if (zap) v.body.position.x = Math.sin(h * 120) * 0.045; const fall = part(h, 0.72, 1); v.body.visible = h < 1; v.body.scale.set(1 + fall * 0.4, 1 - fall * 0.95, 1 + fall * 0.4); ash(h - 0.74); ring(h, 2.6); };
  },
  meteor(s, v) {
    const it = new T.Group(), rock = mesh(new T.IcosahedronGeometry(0.62, 1), new T.MeshStandardMaterial({ color: '#4a2c22', roughness: 0.9, flatShading: true, emissive: '#ff4a12', emissiveIntensity: 0.7 })); it.add(rock);
    const trail = Array.from({ length: 40 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(0.64 - i * 0.0145, 18, 14), glow(i < 8 ? '#ffb347' : i < 22 ? '#ff6a1a' : '#b81f0a', { opacity: 0.13 - i * 0.0026 })); m.position.set(-i * 0.09, i * 0.128, -i * 0.049); it.add(m); return m; }); s.add(it);
    const lamp = new T.PointLight('#ff8a3c', 0, 14); s.add(lamp); const blast = new T.Mesh(new T.SphereGeometry(1, 32, 24), glow('#ffb35c')); s.add(blast); const fire = bits(s, 150, [v.paint, v.paint, '#ff8a2a', '#3a2620'], { size: 0.1, speed: 4.6, up: 6 }), ring = ripple(s, '#ff9a3c'), ring2 = ripple(s, '#ffffff', 0.06);
    const scar = new T.Mesh(new T.CircleGeometry(0.62, 40), new T.MeshBasicMaterial({ color: '#0a0706', transparent: true, opacity: 0.85 })); scar.rotation.x = -Math.PI / 2; scar.position.y = 0.012; s.add(scar);
    return (t, h) => { const x = part(t, 1.1, HIT) ** 1.7; it.visible = t > 1.1 && h < 0.02; it.position.set(mixed(-4.6, 0, x), mixed(7, 0.5, x), mixed(-2.5, 0, x)); rock.rotation.set(t * 7, t * 5, 0); trail.forEach((m, i) => m.scale.setScalar(1 + Math.sin(t * 40 + i * 2) * 0.1)); lamp.position.copy(it.position); lamp.intensity = h < 0 ? 22 * x : 40 * Math.exp(-h * 5); const b = part(h, 0, 0.16); blast.visible = h > 0 && b < 1; blast.position.y = 0.4; blast.scale.setScalar(0.3 + 0.9 * (1 - (1 - b) ** 3)); blast.material.opacity = (1 - b) * 0.5; v.all.visible = h < 0; scar.visible = h > 0; scar.scale.setScalar(Math.max(0.001, left)); fire(h); ring(h, 4.6, 0.7); ring2(h - 0.08, 3, 0.5); };
  },
  hole(s, v) {
    const disc = new T.Mesh(new T.CircleGeometry(0.8, 64), new T.MeshBasicMaterial({ color: '#000000' })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.025;
    const arms = ['#b06cff', '#5fd0ff', '#ff6ad5'].map((c, i) => { const m = new T.Mesh(new T.TorusGeometry(0.84 + i * 0.1, 0.05 - i * 0.01, 10, 90, Math.PI * (1.7 - i * 0.25)), glow(c, { opacity: 0.9 - i * 0.18 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.04 + i * 0.01; return m; }); s.add(disc, ...arms);
    const r = chance(21), dust = Array.from({ length: 60 }, () => ({ a: r() * 6.3, d: 0.8 + r() * 1.6, s: 0.6 + r(), h: r() * 0.7 })), many = new T.InstancedMesh(new T.SphereGeometry(0.02, 6, 5), glow('#d9b8ff'), 60), o = new T.Object3D(); many.frustumCulled = false; s.add(many); const lamp = new T.PointLight('#a066ff', 0, 8); lamp.position.set(0, 0.5, 0.6); s.add(lamp); const pop = ripple(s, '#c79bff');
    return (t, h) => { const open = back(part(t, 0.95, 1.4)) * (1 - smooth(part(h, 0.95, 1.25))), size = Math.max(0.001, open); disc.scale.setScalar(size); arms.forEach((m, i) => { m.scale.setScalar(size); m.rotation.z = t * (7 - i * 1.6); }); lamp.intensity = 22 * open;
      dust.forEach((p, i) => { const x = (t * p.s * 0.9 + p.h) % 1, d = p.d * (1 - x) * size; o.position.set(Math.cos(p.a + x * 5) * d, 0.08 + p.h * (1 - x), Math.sin(p.a + x * 5) * d); o.scale.setScalar(size * (1 - x * 0.5)); o.updateMatrix(); many.setMatrixAt(i, o.matrix); }); many.instanceMatrix.needsUpdate = true;
      const pull = part(t, 1.45, HIT), sink = part(h, 0, 0.85) ** 1.6; v.all.position.y = -sink * 2.6; v.all.rotation.y += (pull * 1.2 + part(h, 0, 0.85) * 22) * 0.9; v.body.scale.set(1 - sink * 0.75, 1 + pull * 0.25 + sink * 0.7, 1 - sink * 0.75); v.all.visible = h < 0.86; pop(h - 1.2, 2.2); };
  },
};
const DANCE = { hop: (p, t) => { const x = t * 2.2 % 1; p.all.position.y = Math.sin(x * Math.PI) * 0.55; p.body.scale.y = 1 - Math.max(0, 0.16 - Math.abs(x - 0.02) * 1.4) + Math.sin(x * Math.PI) * 0.08; p.body.rotation.z = Math.sin(t * 7) * 0.16; }, spin: (p, t) => { p.all.rotation.y += t * 9; p.all.position.y = 0.18 + Math.sin(t * 6) * 0.16; p.body.rotation.z = 0.2; }, wiggle: (p, t) => { p.body.rotation.z = Math.sin(t * 13) * 0.34; p.all.position.x += Math.sin(t * 6.500) * 0.2; p.body.scale.y = 1 + Math.sin(t * 26) * 0.06; }, flip: (p, t) => { const x = t * 0.95 % 1, f = part(x, 0.18, 0.72); p.all.position.y = Math.sin(f * Math.PI) * 1.15; p.body.position.y = 0.6 - 0.6 * Math.cos(f * 2 * Math.PI); p.body.position.z = 0.6 * Math.sin(f * 2 * Math.PI); p.body.rotation.x = -f * Math.PI * 2; p.body.scale.y = 1 - Math.sin(part(x, 0, 0.18) * Math.PI) * 0.2; } };

let gl, room, sheet, sharp = 2; // one renderer, used again each time
function studio(canvas) {
  if (gl && sheet === canvas) return gl;
  gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); sheet = canvas; gl.setClearColor(0, 0); gl.toneMapping = T.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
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
  const sun = new T.DirectionalLight('#ffffff', 2); sun.position.set(-5, 11, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 28 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  const sky = new T.HemisphereLight('#ffffff', '#d8d8e0', 1), spot = new T.SpotLight('#fff3e0', 0, 20, 0.42, 0.8); s.add(sun, sky, spot, spot.target);
  return { s, mood(dim) { sun.intensity = mixed(1.75, 0.5, dim); sky.intensity = mixed(1.35, 0.16, dim); s.environmentIntensity = mixed(0.35, 0.4, dim); spot.intensity = 210 * dim; }, aim(p) { spot.position.set(p.x * 0.8, 8, p.z * 0.8 + 0.01); spot.target.position.copy(p); } };
}

// The camera: from exactly above the flat board to a place near the action.
const DOWN = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2), probe = new T.PerspectiveCamera(), Q = new T.Quaternion();
function lookFrom(eye, box, near, target, x) {
  const w = innerWidth, h = innerHeight; eye.aspect = w / h; eye.fov = w < h ? 2 * Math.atan(Math.tan(0.3) * Math.min(2.3, h / w * 1.2)) * 180 / Math.PI : 36; eye.updateProjectionMatrix();
  const unit = 15 / box.w, top = new T.Vector3(-(box.x - w / 2) * unit, h * unit / 2 / Math.tan(eye.fov * Math.PI / 360), -(box.y - h / 2) * unit);
  probe.position.copy(near); probe.lookAt(target); Q.copy(DOWN).slerp(probe.quaternion, smooth(clamp(x * 1.12 - 0.06)));
  const y = 1 - (1 - x) ** 2.2; eye.position.set(mixed(top.x, near.x, x), mixed(top.y, near.y, y), mixed(top.z, near.z, x)); eye.quaternion.copy(Q);
}
const squash = (p, x) => p.all.scale.set(p.size, p.size * mixed(0.12, 1, x), p.size); // from a flat piece to a standing one

// move: { s, p, path: [[r, c], …] from where it stands to the square it takes, hits: [{ s, p, home: [r, c] }] }
export function kill({ model, paint, move, finish }) {
  const w = world(model, paint), { s } = w, is = (a, b) => a.s === b.s && a.p === b.p, find = (x) => model.pieces.find((q) => is(q, x));
  const path = move.path.map((p) => at3(p)), end = path.at(-1), before = path.at(-2), way = end.clone().sub(before), gap = way.length(), stage = new T.Group(); way.normalize();
  stage.position.copy(end); stage.rotation.y = Math.atan2(-way.z, way.x); if (-way.z * end.x + way.x * end.z < 0) stage.scale.z = -1; s.add(stage); stage.updateMatrixWorld(true); w.aim(end);
  const lane = path.map((p) => stage.worldToLocal(p.clone())), hero = find(move), first = find(move.hits[0]), a = pawn(hero.colour, hero.skin), v = pawn(first.colour, first.skin); v.paint = PAINT[first.colour]; a.size = v.size = 1; stage.add(a.all, v.all);
  const crowd = model.pieces.filter((q) => !is(q, hero) && !is(q, first)).map((q) => { const p = pawn(q.colour, q.skin, {}); p.size = q.size; p.spot = at3([q.r, q.c]); const near = stage.worldToLocal(p.spot.clone()); p.far = p.spot.distanceTo(end); p.duck = near.z > 0.55 && near.z < 6 && Math.abs(near.x + 0.4) < 1 + near.z * 0.75; if (near.distanceTo(lane.at(-2)) < 0.6 && !move.hits.some((x) => is(x, q))) p.aside = true; p.hit = move.hits.some((x) => is(x, q)); s.add(p.all); return p; });
  const back = move.hits.map((x) => { const q = find(x), p = pawn(q.colour, q.skin, {}); p.size = 1; p.spot = at3(x.home); s.add(p.all); return p; });
  const act = (FINISH[finish] ?? FINISH.hammer)(stage, v, a), eye = new T.PerspectiveCamera(36, 1, 0.1, 80), hops = lane.length - 2, HOP = 0.23, ready = Math.max(1.2, 0.5 + hops * HOP) + 0.05, hit = ready + 0.9 + 0.75, out = hit + 0.25 + 1.3, long = out + 1.15;
  const near = new T.Vector3(), target = new T.Vector3();
  return { s, eye, end: long, cues: [...Array.from({ length: hops }, (_, i) => [0.5 + (i + 1) * HOP, 'step']), [hit, 'hit'], [out + 0.28, 'step'], [out + 0.72, 'step']], say: [ready - 0.5, hit + 0.05, out + 0.1], frame(real) {
    const k = real - ready + 0.82, t = k < 1.72 ? k : k < 2.72 ? 1.72 + (k - 1.72) * 0.24 : 1.96 + (k - 2.72), h = t - HIT; // slow while it lands
    const dive = smooth(part(real, 0.12, 1.25)), rise = smooth(part(real, out + 0.12, long - 0.12)), x = dive * (1 - rise), stand = back3(part(real, 0.12, 0.62)) * (1 - smooth(part(real, long - 0.6, long - 0.15))), dim = smooth(part(real, ready - 0.45, ready + 0.55)) * (1 - smooth(part(real, out - 0.3, out + 0.5)));
    left = 1 - smooth(part(real, out - 0.15, out + 0.45)); w.mood(dim); w.dim = dim; w.cover = part(real, 0.16, 0.6) * (1 - part(real, long - 0.42, long - 0.08));
    // the attacker takes its real steps
    const walk = clamp((real - 0.5) / HOP, 0, hops), n = Math.min(hops - 1, Math.floor(walk)), f = hops ? walk - Math.max(0, n) : 0, from = lane[Math.max(0, n)], to = hops ? lane[n + 1] : from, last = part(real, out - 0.02, out + 0.3), scared = smooth(part(t, 0.7, 1));
    a.all.position.set(mixed(from.x, to.x, f), Math.sin(f * Math.PI) * 0.5, mixed(from.z, to.z, f)); const turned = walk >= hops ? smooth(part(real, 0.5 + hops * HOP, 0.65 + hops * HOP)) : 0; a.all.rotation.y = mixed(hops ? Math.atan2(to.x - from.x, to.z - from.z) : 0.95, 0.95, turned);
    a.body.scale.y = 1 + (hops && walk < hops ? Math.sin(f * Math.PI) * 0.12 - Math.max(0, 0.12 - f) * 1.5 : 0); a.body.rotation.z = 0; a.mood(h > 0.9 ? 0.2 : 1, 0, [h > 0.9 ? 0 : 0.5, 0], h > 0.95);
    v.all.position.set(0, scared ? 0 : Math.abs(Math.sin(real * 9)) * 0.05, 0); v.all.rotation.y = mixed(0.75, -0.42, scared); v.body.position.x = scared && h < 0 ? Math.sin(t * 95) * 0.012 : 0; v.body.scale.set(1, 1, 1); v.mood(0, scared, scared ? [-0.4 + part(t, 1.3, 1.5) * 0.4, part(t, 1.3, 1.5) * 0.9] : [0.5, 0.1]);
    act(t, h); if (last > 0) { a.all.position.set(mixed(-gap, 0, last), Math.sin(last * Math.PI) * 0.7, 0); a.body.rotation.z = 0; }
    if (h > 0) v.body.scale.multiplyScalar(Math.max(0.001, 1 - smooth(part(real, out - 0.1, out + 0.12)))); v.body.scale.y = Math.max(v.body.scale.y, 0.001);
    a.size = 1; squash(a, stand); squash(v, stand); if (stage.scale.z < 0 || true) stage.updateMatrixWorld(true);
    // everyone else watches, and jumps when it lands
    crowd.forEach((p) => { const wave = part(h, p.far * 0.035, p.far * 0.035 + 0.24), low = p.duck ? 1 - 0.95 * smooth(part(real, 0.35, 0.8)) * (1 - rise) : 1; p.all.position.copy(p.spot); p.all.position.y = Math.sin(wave * Math.PI) * Math.max(0, 0.42 - p.far * 0.025); if (p.aside) p.all.position.add(new T.Vector3(way.z, 0, -way.x).multiplyScalar(-0.62 * x * stage.scale.z)); const yaw = Math.atan2(end.x - p.spot.x, end.z - p.spot.z); p.all.rotation.y = yaw * x; squash(p, stand * low); p.mood(0, dim * 0.8, [0, 0]); if (p.hit) p.all.scale.multiplyScalar(Math.max(0.001, 1 - part(h, 0, 0.12))); });
    // and the captured piece lands back in its yard
    back.forEach((p, i) => { const d = part(real, out + 0.38 + i * 0.08, out + 0.74 + i * 0.08), b = part(real, out + 0.74 + i * 0.08, out + 0.94 + i * 0.08); p.all.visible = d > 0; p.all.position.copy(p.spot); p.all.position.y = 6 * (1 - d * d) + Math.sin(b * Math.PI) * 0.3; squash(p, stand); p.mood(0, 0.5, [0, -0.3]); });
    const go = smooth(part(t, 0.5, HIT)), round = smooth(part(h, 0.1, 1.7)), shake = h > 0 ? Math.exp(-h * 5) * 0.12 : 0, angle = mixed(0.5, 0.02, go) + round * 0.5, far = mixed(4.9, 3.9, go) + round * 0.9, tall = mixed(1.7, 1.25, go) + round * 0.9 + (innerHeight > innerWidth ? 1.1 : 0);
    near.set(-0.45 + Math.sin(angle) * far + Math.sin(real * 87) * shake, tall + Math.sin(real * 101) * shake, Math.cos(angle) * far); target.set(-gap * 0.4 - round * 0.05, mixed(0.6, 0.72, go) - round * 0.2, 0); stage.localToWorld(near); stage.localToWorld(target); lookFrom(eye, model.box, near, target, x);
  }, world: w };
}
const back3 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : back(x));

// The winner's pieces become one big one, which dances in the middle of the board.
export function party({ model, paint, winners }) {
  const w = world(model, paint), { s } = w, all = winners.map((q, i) => { const g = new T.Group(), p = pawn(q.colour, q.skin); g.add(p.all); s.add(g); g.position.x = (i - (winners.length - 1) / 2) * 2.3; p.g = g; p.dance = DANCE[q.dance] ?? DANCE.hop; return p; }), mine = new Set(winners.map((q) => q.colour)), rest = model.pieces.map((q) => { const p = pawn(q.colour, q.skin, {}); p.size = q.size; p.spot = at3([q.r, q.c]); p.in = mine.has(q.colour); s.add(p.all); return p; });
  const r = chance(8), eye = new T.PerspectiveCamera(36, 1, 0.1, 80), n = 220, paper = new T.InstancedMesh(new T.BoxGeometry(0.13, 0.008, 0.08), new T.MeshStandardMaterial({ roughness: 0.6 }), n), o = new T.Object3D(), c = new T.Color(), fall = Array.from({ length: n }, (_, i) => { paper.setColorAt(i, c.set([...PAINT, '#ffffff'][i % 5])); return { x: (r() - 0.5) * 12, z: (r() - 0.5) * 10, y: 4 + r() * 7, v: 1.6 + r() * 1.2, w: r() * 8 }; }); paper.frustumCulled = false; s.add(paper); w.aim(new T.Vector3(0, 0, 0));
  return { s, eye, end: 5.2, cues: [[0.9, 'hit']], say: [0.9, 0.9, 4.5], world: w, frame(t) {
    const dive = smooth(part(t, 0.12, 1.3)), rise = smooth(part(t, 4.2, 5.1)), x = dive * (1 - rise), stand = back3(part(t, 0.12, 0.62)) * (1 - smooth(part(t, 4.6, 5.05))), join = smooth(part(t, 0.4, 0.9)), big = back3(part(t, 0.75, 1.15)) * (1 - smooth(part(t, 4.2, 4.6))), dim = smooth(part(t, 0.7, 1.3)) * (1 - smooth(part(t, 4, 4.6)));
    w.mood(dim * 0.6); w.dim = dim * 0.6; w.cover = part(t, 0.16, 0.6) * (1 - part(t, 4.78, 5.12));
    rest.forEach((p) => { p.all.position.copy(p.spot); p.all.rotation.y = Math.atan2(-p.spot.x, -p.spot.z) * x; squash(p, stand); if (p.in) { p.all.position.multiplyScalar(1 - join * (1 - rise)); p.all.scale.multiplyScalar(Math.max(0.001, 1 - part(t, 0.7, 0.9) * (1 - part(t, 4.3, 4.6)))); } else p.all.position.y = Math.abs(Math.sin(t * 5 + p.spot.x)) * 0.12 * dim; p.mood(0, 0.2, [0, 0], p.in); });
    all.forEach((p, i) => { p.g.scale.setScalar(Math.max(0.001, 1.75 * big)); p.all.position.set(0, 0, 0); p.all.rotation.y = 0; p.body.position.set(0, 0, 0); p.body.rotation.set(0, 0, 0); p.body.scale.set(1, 1, 1); p.dance(p, t + i * 0.22); p.mood(0, 0.35, [0, 0.2], true); });
    fall.forEach((p, i) => { const q = Math.max(0, t - 0.9), y = p.y - p.v * q, on = y > 0.04; o.position.set(p.x + (on ? Math.sin(t * 3 + p.w) * 0.2 : 0), Math.max(0.03, y), p.z); o.rotation.set(on ? t * p.w : 0, p.w, on ? t * 3 : 0); o.scale.setScalar(t > 0.9 ? Math.max(0.001, 1 - rise) : 0.001); o.updateMatrix(); paper.setMatrixAt(i, o.matrix); }); paper.instanceMatrix.needsUpdate = true;
    const k = Math.sin((t - 1) * 0.6) * 0.4, d = winners.length > 1 ? 8.6 : 7.4; lookFrom(eye, model.box, new T.Vector3(Math.sin(k) * d, 3.1, Math.cos(k) * d), new T.Vector3(0, 1.25, 0), x);
  } };
}
const wipe = (s) => s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); o.dispose?.(); });
const tone = new T.Color(), night = new T.Color('#101016');
export function draw(canvas, it, t, paper = '#ffffff') {
  const g = studio(canvas); g.setPixelRatio(Math.min(sharp, devicePixelRatio)); if (canvas.w !== innerWidth || canvas.h !== innerHeight || canvas.q !== sharp) { canvas.q = sharp; g.setSize(innerWidth, innerHeight, false); canvas.w = innerWidth; canvas.h = innerHeight; }
  it.world.s.environment = room; it.frame(t); g.render(it.s, it.eye);
  tone.set(paper).lerp(night, it.world.dim * 0.94); canvas.style.backgroundColor = `rgb(${tone.getStyle().match(/\d+/g).slice(0, 3).join(' ')} / ${it.world.cover})`; // the page's own colour, so nothing jumps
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
