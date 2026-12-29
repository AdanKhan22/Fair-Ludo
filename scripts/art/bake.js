import { cells } from './cells.js';
await document.fonts.load('700 50px Nastaliq', 'دیکھ'); const want = new URL(location).searchParams.get('t'), art = await import(`./${want}.js`), out = await art.bake(cells());
window.OUT = Object.fromEntries(Object.entries(out).map(([k, [c, q, png]]) => [k, c instanceof HTMLCanvasElement ? c.toDataURL(png ? 'image/png' : 'image/webp', q) : c])); window.DONE = true;
