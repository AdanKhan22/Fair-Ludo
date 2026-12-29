// Shrinks a Poly Haven sky (.hdr) to 256 by 128 for reflections. Run: node scripts/art/sky.mjs in.hdr out.bin
import fs from 'node:fs';
const b = fs.readFileSync(process.argv[2]); let i = 0, head = ''; while (!/-Y (\d+) \+X (\d+)\n$/.test(head)) head += String.fromCharCode(b[i++]);
const [, H, W] = head.match(/-Y (\d+) \+X (\d+)\n$/).map(Number), px = new Float32Array(W * H * 3);
for (let y = 0; y < H; y++) { i += 4; const row = new Uint8Array(W * 4); for (let c = 0; c < 4; c++) for (let x = 0; x < W;) { const n = b[i++]; if (n > 128) { row.fill(b[i++], c * W + x, c * W + x + n - 128); x += n - 128; } else for (let k = 0; k < n; k++) row[c * W + x++] = b[i++]; } for (let x = 0; x < W; x++) { const f = 2 ** (row[3 * W + x] - 136); for (let c = 0; c < 3; c++) px[(y * W + x) * 3 + c] = row[c * W + x] * f; } }
const w = 256, h = 128, k = W / w, out = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = [0, 0, 0]; for (let a = 0; a < k; a++) for (let c = 0; c < k; c++) for (let j = 0; j < 3; j++) s[j] += Math.min(60, px[((y * k + a) * W + x * k + c) * 3 + j]) / k / k; const m = Math.max(...s, 1e-6), e = Math.ceil(Math.log2(m)); for (let j = 0; j < 3; j++) out[(y * w + x) * 4 + j] = Math.min(255, s[j] / 2 ** e * 256); out[(y * w + x) * 4 + 3] = e + 128; }
fs.writeFileSync(process.argv[3], out);
