// Real meme sounds, played from small files in /sounds. See sounds/README.md for where each one comes from.
// To add one: put the file in /sounds, name it here, add it to sw.js, and use its name in app.js or FACE.
export const SOUNDS = { fah: 0.8, 'vine-boom': 0.7, bruh: 0.8, 'windows-xp-error': 0.8, yippee: 0.7, 'anime-wow': 0.9, 'price-is-right-fail': 0.6 }; // name: how loud
export const FACE = { '💀': 'fah', '😡': 'bruh', '😎': 'vine-boom', '😭': 'price-is-right-fail', '🎉': 'yippee', '🥹': 'anime-wow' }; // a reaction that has its own sound
const ready = new Map();
export const load = (ctx, name) => { if (!ready.has(name)) ready.set(name, fetch(`/sounds/${name}.mp3`).then((r) => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch(() => { ready.delete(name); return null; })); return ready.get(name); };
export async function play(ctx, out, name) { const b = await load(ctx, name); if (!b) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = SOUNDS[name]; s.connect(g).connect(out); s.start(); }
