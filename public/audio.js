// Everything you hear is a recording: real dice on real wood, stones, coins, the sea, and music by a composer.
// Where each one comes from is written in sounds/README.md. Nothing plays before the first tap.
const WOOD = { roll: ['roll-1', 'roll-2', 'roll-3'], step: ['step-1', 'step-2'] }, STONE = { roll: ['stone-roll-1', 'stone-roll-2'], step: ['stone-step-1', 'stone-step-2'] };
const WORLDS = { truck: { ...WOOD, pitch: 1, hum: null }, lava: { ...STONE, pitch: 1, hum: ['fire', 0.3] }, island: { ...WOOD, pitch: 1.18, hum: ['waves', 0.16] } };
const LOUD = { roll: 0.9, step: 0.42, shake: 0.5, hit: 0.8, 'stone-hit': 0.8, smash: 0.75, coin: 0.6, bell: 0.55, click: 0.35, thunder: 0.9, cheer: 0.5, clap: 0.35 };
export const audio = { ctx: null, on: true, music: true, name: 'truck', red: false, busy: false };
const files = new Map(), load = (n) => { if (!files.has(n)) files.set(n, fetch(`/sounds/real/${n}.mp3`).then((r) => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then((b) => audio.ctx.decodeAudioData(b)).catch(() => { files.delete(n); return null; })); return files.get(n); };
let fx, tune, hum, humming = '', song = null, last = '';
// One volume for all short sounds and a limiter, so several at once never get too loud.
export function desk() {
  if (!audio.ctx) { const c = audio.ctx = new AudioContext(), l = c.createDynamicsCompressor(); l.threshold.value = -14; l.ratio.value = 8; l.connect(c.destination); fx = c.createGain(); fx.gain.value = 0.8; fx.connect(l); tune = c.createGain(); tune.gain.value = 0; tune.connect(c.destination); hum = c.createGain(); hum.gain.value = 0; hum.connect(c.destination); }
  if (audio.ctx.state === 'suspended' && !document.hidden) audio.ctx.resume().catch(() => {}); return fx;
}
const slide = (g, to, long = 1.2) => { const t = audio.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(to, t + long); };
export async function play(kind, { rate = 1, vol = 1, late = 0 } = {}) {
  if (!audio.on || document.hidden || !audio.ctx) return; const w = WORLDS[audio.name]; let n = kind, r = rate;
  if (w[kind]) { const all = w[kind]; n = all[Math.floor(Math.random() * all.length)]; if (n === last && all.length > 1) n = all[(all.indexOf(n) + 1) % all.length]; last = n; r *= w.pitch * (0.96 + Math.random() * 0.08); } else if (kind === 'hit') { n = audio.name === 'lava' ? 'stone-hit' : 'step-1'; if (n === 'step-1') r *= 0.55; }
  const b = await load(n); if (!b || !audio.on) return; const s = audio.ctx.createBufferSource(), g = audio.ctx.createGain(); s.buffer = b; s.playbackRate.value = r; g.gain.value = (LOUD[kind] ?? 0.6) * vol; s.connect(g).connect(fx); s.start(audio.ctx.currentTime + late);
}
// The place itself: fire or waves, and wind while the Blood Moon is up.
async function place() {
  const want = !audio.on ? null : audio.red ? ['wind', 0.3] : WORLDS[audio.name].hum, key = want?.[0] ?? ''; if (key === humming) return; humming = key; slide(hum, 0, 0.8); const old = place.now; if (old) old.stop(audio.ctx.currentTime + 0.9); place.now = null; if (!want) return;
  const b = await load(key); if (!b || humming !== key) return; const s = audio.ctx.createBufferSource(), own = audio.ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.2; s.loopEnd = b.duration - 0.35; s.connect(own).connect(hum); s.start(0, 0.2); place.now = s; slide(hum, want[1], 2);
}
async function sing() {
  const want = audio.on && audio.music ? (audio.red ? 'moon' : audio.name) : ''; if (song?.name === want || (!song && !want)) return; const old = song; song = want ? { name: want } : null; const mine = song; slide(tune, 0, 0.7); if (old?.el) setTimeout(() => { old.el.pause(); URL.revokeObjectURL(old.el.src); old.node.disconnect(); }, 750); if (!mine) return;
  try { const r = await fetch(`/music/${want}.mp3`); if (!r.ok) throw Error(r.status); const b = await r.blob(); await new Promise((k) => setTimeout(k, old ? 800 : 0)); if (song !== mine) return; const el = new Audio(URL.createObjectURL(b)); el.loop = true; mine.el = el; mine.node = audio.ctx.createMediaElementSource(el); mine.node.connect(tune); if (!document.hidden) await el.play(); slide(tune, level(), 1.6); } catch { if (song === mine) song = null; }
}
const level = () => (audio.busy ? 0.16 : 0.34);
export function tuneIn() { if (!audio.ctx) return; place(); sing(); } // after a tap, or when a setting changes
export const duck = (on) => { audio.busy = on; if (audio.ctx && song?.el) slide(tune, level(), 0.5); };
export function wake() { desk(); if (!wake.done) { wake.done = true; const w = WORLDS[audio.name]; [...w.roll, ...w.step, 'click', 'coin'].forEach(load); } tuneIn(); }
export const world = (name) => { audio.name = name; wake.done = false; if (audio.ctx) wake(); };
export const moonlight = (red) => { if (audio.red === red) return; audio.red = red; tuneIn(); };
document.addEventListener('visibilitychange', () => { if (!audio.ctx) return; if (document.hidden) { song?.el?.pause(); audio.ctx.suspend(); } else { audio.ctx.resume(); if (audio.on && audio.music) song?.el?.play().catch(() => {}); } });
export const facts = () => ({ state: audio.ctx?.state ?? 'none', song: song?.name ?? '', playing: !!song?.el && !song.el.paused, hum: humming, loaded: files.size });
