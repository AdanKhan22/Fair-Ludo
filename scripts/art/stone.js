// Turns a height picture into the light directions a graphics card wants, and loads the photographs.
export const photo = async (n) => { const i = new Image(); i.src = `/.cache/assets/mat/${n}.jpg`; await i.decode(); return i; };
export const sheet = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.lineCap = x.lineJoin = 'round'; return [c, x]; };
export function normals(heights, strength, extra, more = 1) { // heights: a grey canvas, white is high; extra: a photographed normal map laid on top
  const w = heights.width, h = heights.height, src = heights.getContext('2d').getImageData(0, 0, w, h).data, [c, x] = sheet(w, h); if (extra) x.drawImage(extra, 0, 0, w, h); const im = x.getImageData(0, 0, w, h), d = im.data, H = (a, b) => src[(Math.min(h - 1, Math.max(0, b)) * w + Math.min(w - 1, Math.max(0, a))) * 4];
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const o = (b * w + a) * 4; let nx = (H(a - 1, b) - H(a + 1, b)) / 255 * strength, ny = (H(a, b + 1) - H(a, b - 1)) / 255 * strength; if (extra) { nx += (d[o] / 127.5 - 1) * more; ny += (d[o + 1] / 127.5 - 1) * more; } const l = Math.hypot(nx, ny, 1); d[o] = (nx / l + 1) * 127.5; d[o + 1] = (ny / l + 1) * 127.5; d[o + 2] = (1 / l + 1) * 127.5; d[o + 3] = 255; }
  x.putImageData(im, 0, 0); return c;
}
export const grey = (c, x, { mul = 1, add = 0, tint = [1, 1, 1], sat = 0 } = {}) => { const im = x.getImageData(0, 0, c.width, c.height), d = im.data; for (let i = 0; i < d.length; i += 4) { const g = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; for (let k = 0; k < 3; k++) d[i + k] = ((g + (d[i + k] - g) * sat) * mul + add) * tint[k]; } x.putImageData(im, 0, 0); };
