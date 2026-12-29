// A small paint box. Every stroke is a little uneven, so nothing on the boards is a perfect copy.
let seed = 11;
export const reseed = (n) => { seed = n; };
export const R = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const x = seed / 2147483647; return b === undefined ? x * a : a + x * (b - a); };
export const mixc = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
export const light = (c, t) => mixc(c, '#fff6dc', t), dark = (c, t) => mixc(c, '#14060a', t);
// A smooth line through points.
export function curve(pts, n = 14) {
  const out = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b, c, d] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } out.push(pts.at(-1)); return out;
}
// One pull of the brush: fat in the middle or at one end, with streaks from the hairs.
export function stroke(x, pts, w, c, { from = 0.15, to = 0.1, belly = 0.45, hair = 5, a = 1 } = {}) {
  const p = curve(pts.map(([u, v]) => [u + R(-1, 1) * w * 0.05, v + R(-1, 1) * w * 0.05])), N = p.length - 1, side = p.map((q, i) => { const s = p[Math.max(0, i - 1)], e = p[Math.min(N, i + 1)], d = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1, t = i / N, k = t < belly ? from + (1 - from) * Math.sin(t / belly * Math.PI / 2) : to + (1 - to) * Math.cos((t - belly) / (1 - belly) * Math.PI / 2); return [-(e[1] - s[1]) / d * w / 2 * k, (e[0] - s[0]) / d * w / 2 * k]; });
  x.save(); x.globalAlpha *= a; x.fillStyle = c; x.beginPath(); p.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](q[0] + side[i][0], q[1] + side[i][1])); for (let i = N; i >= 0; i--) x.lineTo(p[i][0] - side[i][0], p[i][1] - side[i][1]); x.closePath(); x.fill();
  for (let h = 0; h < hair; h++) { const o = R(-0.8, 0.8), s = Math.floor(R(0, N * 0.4)), e = Math.floor(R(N * 0.55, N)); x.strokeStyle = R() < 0.55 ? light(c, 0.3) : dark(c, 0.25); x.globalAlpha = a * R(0.12, 0.4); x.lineWidth = Math.max(0.6, w * R(0.03, 0.09)); x.beginPath(); for (let i = s; i <= e; i++) x[i === s ? 'moveTo' : 'lineTo'](p[i][0] + side[i][0] * o, p[i][1] + side[i][1] * o); x.stroke(); } x.restore();
}
export const at = (x, cx, cy, a, job) => { x.save(); x.translate(cx, cy); x.rotate(a); job(); x.restore(); };
export const dot = (x, cx, cy, r, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, r * R(0.92, 1.08), r * R(0.92, 1.08), R(3), 0, 7); x.fill(); };
// A leaf in two halves, one lit, with a vein.
export function leaf(x, cx, cy, r, a, c = '#0f7a44') {
  at(x, cx, cy, a + R(-0.1, 0.1), () => { const b = R(-0.18, 0.18) * r, k = R(0.3, 0.38) * r; for (const [s, col] of [[-1, dark(c, 0.25)], [1, light(c, 0.12)]]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(s * k, -r * 0.25, s * k + b, -r * 0.7, b, -r); x.quadraticCurveTo(b * 0.4, -r * 0.5, 0, 0); x.fill(); }
    for (let i = 1; i < 5; i++) for (const s of [-1, 1]) stroke(x, [[b * i / 6, -r * i / 6], [s * k * 0.62 + b * i / 6, -r * (i / 6 + 0.17)]], r * 0.035, light(c, 0.55), { hair: 0, a: 0.8 }); stroke(x, [[0, r * 0.12], [b * 0.35, -r * 0.5], [b, -r * 0.96]], r * 0.06, light(c, 0.7), { hair: 0 }); });
}
// The truck painters' rose: dark in the middle, each petal pulled from dark to light, then white edges.
export function rose(x, cx, cy, r, c, turn = R(6)) {
  at(x, cx, cy, turn, () => {
    dot(x, 0, 0, r * 0.8, dark(c, 0.45));
    for (const [ring, n, far, wide] of [[0, 6, 0.6, 0.47], [1, 5, 0.4, 0.4], [2, 4, 0.2, 0.3]]) for (let i = 0; i < n; i++) at(x, 0, 0, (i + ring * 0.4) / n * 2 * Math.PI + R(-0.1, 0.1), () => {
      const w = r * wide * R(0.92, 1.1), y = -r * far; for (let k = 0; k < 5; k++) { x.fillStyle = k < 2 ? dark(c, 0.36 - k * 0.2) : light(c, (k - 2) * 0.22); x.beginPath(); x.ellipse(0, y - k * w * 0.13, w * (1 - k * 0.1), w * (0.82 - k * 0.15), 0, Math.PI * (1 + k * 0.03), Math.PI * (2 - k * 0.03)); x.quadraticCurveTo(w * 0.5, y + w * (0.45 - k * 0.12), 0, y + w * (0.5 - k * 0.14)); x.quadraticCurveTo(-w * 0.5, y + w * (0.45 - k * 0.12), -w * (1 - k * 0.1), y - k * w * 0.13); x.fill(); }
      stroke(x, [[-w * 0.86, y - w * 0.12], [-w * 0.5, y - w * 0.72], [R(-0.1, 0.1) * w, y - w * 0.86], [w * 0.55, y - w * 0.66], [w * 0.84, y - w * 0.1]], r * 0.05, '#fff3df', { hair: 1, a: 0.92 }); });
    for (let i = 0; i < 3; i++) stroke(x, [[Math.cos(i * 2.1) * r * 0.05, Math.sin(i * 2.1) * r * 0.05], [Math.cos(i * 2.1 + 1) * r * 0.13, Math.sin(i * 2.1 + 1) * r * 0.13], [Math.cos(i * 2.1 + 2) * r * 0.15, Math.sin(i * 2.1 + 2) * r * 0.15]], r * 0.05, '#ffe9b0', { hair: 0 });
  });
}
// An open flower with separate pulls of the brush for every petal.
export function daisy(x, cx, cy, r, c, n = 8, eye = '#ffcb2e') { const t = R(6); for (let i = 0; i < n; i++) at(x, cx, cy, t + i / n * 2 * Math.PI + R(-0.07, 0.07), () => { const l = r * R(0.9, 1.06); stroke(x, [[0, -r * 0.14], [R(-0.05, 0.05) * r, -l * 0.6], [0, -l]], r * 0.52 * 8 / n, c, { from: 0.2, to: 0.35, belly: 0.72, hair: 6 }); stroke(x, [[0, -r * 0.2], [0, -l * 0.72]], r * 0.1, dark(c, 0.35), { hair: 0, a: 0.6 }); }); dot(x, cx, cy, r * 0.22, dark(eye, 0.3)); dot(x, cx - r * 0.02, cy - r * 0.03, r * 0.17, eye); for (let i = 0; i < 7; i++) dot(x, cx + Math.cos(i * 0.9) * r * 0.12, cy + Math.sin(i * 0.9) * r * 0.12, r * 0.025, '#8c3a08'); }
// Cut reflective tape: chamak patti. Each piece is its own bit of foil.
export function patti(x, X, Y, w, h, cols) {
  const n = Math.max(1, Math.round(w / h)), s = w / n; x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.fillStyle = cols[0]; x.fillRect(X, Y, w, h);
  const bit = (pts, c) => { const b = R(-0.16, 0.22); x.fillStyle = b > 0 ? light(c, b) : dark(c, -b); x.beginPath(); pts.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u + R(-1, 1) * h * 0.012, v + R(-1, 1) * h * 0.012)); x.closePath(); x.fill(); };
  for (let i = 0; i < n; i++) { const a = X + i * s, m = a + s / 2, y = Y + h / 2; bit([[a, Y], [m, y], [a, Y + h]], cols[1]); bit([[a + s, Y], [m, y], [a + s, Y + h]], cols[1]); bit([[m, Y + h * 0.1], [a + s * 0.86, y], [m, Y + h * 0.9], [a + s * 0.14, y]], cols[2]); bit([[m, Y + h * 0.26], [a + s * 0.68, y], [m, Y + h * 0.74], [a + s * 0.32, y]], cols[3]); bit([[m, y - h * 0.09], [m + h * 0.09, y], [m, y + h * 0.09], [m - h * 0.09, y]], '#fff7df'); }
  for (let i = 0; i < w * h / 160; i++) { x.fillStyle = R() < 0.6 ? '#ffffff' : '#000000'; x.globalAlpha = R(0.03, 0.14); x.fillRect(X + R(w), Y + R(h), R(1, 3), R(1, 3)); } x.restore();
}
// Years of use: scratches, chips along edges, dust in the paint.
export function wear(x, w, h, { chips = 200, scratches = 160, chip = '#6a5a4c', edge = () => [R(w), R(h)] } = {}) {
  x.save(); for (let i = 0; i < scratches; i++) { const a = R(w), b = R(h), l = R(10, 90), t = R(6); x.strokeStyle = R() < 0.6 ? '#fff4dc' : '#2a140c'; x.globalAlpha = R(0.05, 0.22); x.lineWidth = R(0.5, 1.6); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(t) * l / 2 + R(-6, 6), b + Math.sin(t) * l / 2 + R(-6, 6), a + Math.cos(t) * l, b + Math.sin(t) * l); x.stroke(); }
  for (let i = 0; i < chips; i++) { const [a, b] = edge(), s = R(1, 5.5); x.globalAlpha = R(0.5, 0.95); const shape = (k, c) => { x.fillStyle = c; x.beginPath(); for (let j = 0; j < 8; j++) { const t = j / 8 * 6.283, q = s * k * R(0.55, 1.25); x[j ? 'lineTo' : 'moveTo'](a + Math.cos(t) * q, b + Math.sin(t) * q * 0.75); } x.closePath(); x.fill(); }; x.globalAlpha = 0.5; shape(1.3, '#fff4dc'); x.globalAlpha = R(0.5, 0.8); shape(0.9, chip); } x.restore();
}
