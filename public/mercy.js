// The rules of No Mercy, shared by the room on the server and a phone playing alone. Classic ludo is in game.js.
// A piece is -1 when it's dead, and 0 to 51 on the ring, counted from its own starting square.
// Only when HOUSE.home is on: 61 to 65 in its own last lane, and 66 home.
import { COLOURS } from './game.js';

// Four things that were changed after playing 52,000 games by computer. Each can be switched back here.
export const HOUSE = {
  fill: true, // always four players: computers take the empty seats
  home: 0, // kills that getting a piece home is worth. 0 closes the last lanes, and pieces go round and round
  six: false, // a six gives another roll
  near: true, // a dead piece comes back on the nearest square still standing. Otherwise it's out once its start has fallen
};
export const LONG = 300e3, TURN = 5000, PICK = 2000, CUT = 6200; // the game, a turn, the least time to pick a piece, and the katana cam
export const READY = 2600; // before the first roll
const FALLS = [60e3, 40e3, 20e3]; // the time left when each row of outer squares falls
export const SPREES = { 2: 'Double Kill', 3: 'Massacre', 4: 'No Mercy' };
export const spree = (n) => SPREES[Math.min(4, n)] ?? '';
export const HOT = 2; // from this spree on, a player glows and is worth double

export const ring = (colour, at) => (at < 0 || at > 51 ? null : (colour * 13 + at) % 52);
// How far a square is from the tip of its arm of the board. The tips fall first.
export const row = (sq) => { const k = sq % 13; return k === 12 ? 0 : k < 5 ? k + 1 : Math.max(0, 10 - k); };
const fallen = (g, sq) => row(sq) < g.gone;

export const start = (players = 4, first = 0, house = HOUSE) => ({
  mode: 'mercy', house: { ...HOUSE, ...house }, colours: COLOURS[players], at: Array.from({ length: players }, () => [0, 4, 8, 12]),
  turn: first, phase: 'roll', die: 0, turns: 0, rolls: 0, run: 0, clock: LONG, gone: 0, late: false,
  score: Array(players).fill(0), kills: Array(players).fill(0), spree: Array(players).fill(0), best: Array(players).fill(0),
  last: null, done: [], rules: { teams: false }, gem: null,
});

// Where a piece goes, square by square. Fallen squares are jumped over and don't count. Null if it can't.
export function way(g, s, p, v) {
  let a = g.at[s][p]; const path = [a], d = Math.sign(v), lane = g.house.home > 0;
  if (a < 0 || a > 65) return null;
  for (let left = Math.abs(v); left;) {
    if (!lane) a = (a + d + 52) % 52; else if (a === 50 && d > 0) a = 61; else if (a === 61 && d < 0) a = 50; else a += d;
    if (a < 0 || a > 66) return null;
    if (a > 51 ? a - 60 < g.gone : fallen(g, ring(g.colours[s], a))) continue;
    path.push(a); left--;
  }
  return path;
}
const under = (g, s, a) => { const sq = ring(g.colours[s], a); return sq === null ? [] : g.at.flatMap((ps, e) => (e === s ? [] : ps.flatMap((b, q) => (ring(g.colours[e], b) === sq ? [[e, q]] : [])))); };
// Everything the player can do with this roll: which piece, forwards (1) or backwards (-1), and who it would kill.
export const options = (g, v = g.die) => g.at[g.turn].flatMap((_, p) => [1, -1].flatMap((d) => { const path = way(g, g.turn, p, d * v); return path ? [{ p, d, path, to: path.at(-1), hits: under(g, g.turn, path.at(-1)) }] : []; }));

function entry(g, s) { // the starting square, or the nearest one still standing
  const c = g.colours[s]; if (!fallen(g, ring(c, 0))) return 0; if (!g.house.near) return -1;
  for (let k = 1; k < 26; k++) for (const a of [k, 52 - k]) if (!fallen(g, ring(c, a)) && !(g.house.home && a > 50)) return a;
  return -1;
}
// The edge falls only between moves, so nobody's choice changes while they look at it.
function crumble(g) {
  const gone = FALLS.filter((t) => g.clock <= t).length; if (gone <= g.gone) return [];
  g.gone = gone; const fell = [];
  g.at.forEach((ps, s) => ps.forEach((a, p) => { if (a >= 0 && (a > 51 ? a < 66 && a - 60 < gone : fallen(g, ring(g.colours[s], a)))) { ps[p] = -1; fell.push([s, p]); } }));
  return [{ is: 'crumble', gone, fell }];
}
function back(g) {
  const s = g.turn, at = entry(g, s), said = []; if (at < 0) return said;
  g.at[s].forEach((a, p) => { if (a < 0 || a === 66) { g.at[s][p] = at; said.push({ is: 'back', seat: s, p, at }); } });
  return said;
}
function pass(g) {
  if (!g.run) g.spree[g.turn] = 0;
  g.run = 0; g.turn = (g.turn + 1) % g.at.length; g.turns++; g.phase = 'roll'; g.late = false;
  return [...crumble(g), ...back(g)];
}

// These return what happened, in order, so a screen can show it.
export function roll(g, v) {
  if (g.phase !== 'roll') return [];
  g.die = v; g.rolls++; const said = [{ is: 'roll', seat: g.turn, v }];
  if (options(g).length) { g.phase = 'move'; return said; }
  return [...said, { is: 'stuck', seat: g.turn, v }, ...(g.house.six && v === 6 ? [] : pass(g))];
}
export function move(g, p, d) {
  const it = g.phase === 'move' && options(g).find((o) => o.p === p && o.d === d); if (!it) return [];
  const s = g.turn, was = structuredClone(g.at), from = g.at[s][p], hits = []; g.at[s][p] = it.to;
  for (const [e, q] of it.hits) {
    const worth = g.spree[e] >= HOT ? 2 : 1; g.at[e][q] = -1; g.score[s] += worth; g.kills[s]++; g.run++; g.spree[s]++; g.spree[e] = 0; g.best[s] = Math.max(g.best[s], g.spree[s]);
    hits.push({ is: 'hit', seat: s, by: p, whose: e, p: q, worth, n: g.spree[s], ...(g.spree[s] === 4 && { cut: true }) });
  }
  const said = [{ is: 'move', seat: s, p, from, to: it.to, path: it.path }, ...hits];
  if (hits.length) g.last = { seat: s, p, path: it.path, hits: hits.map((h) => [h.whose, h.p]), at: was, gone: g.gone, n: g.spree[s] };
  if (it.to === 66) { g.score[s] += g.house.home; said.push({ is: 'home', seat: s, p }); }
  if (hits.length || it.to === 66 || (g.house.six && g.die === 6)) { g.phase = 'roll'; g.late = false; return [...said, ...crumble(g)]; }
  return [...said, ...pass(g)];
}
// Real time goes by. When it's up, the most kills win, and equal kills share the win.
export function spend(g, ms) {
  if (g.phase === 'over') return [];
  g.clock = Math.max(0, g.clock - Math.max(0, ms)); if (g.clock) return [];
  g.phase = 'over'; g.done = g.at.map((_, s) => s).sort((a, b) => g.score[b] - g.score[a] || a - b); return [{ is: 'end' }];
}
export const winners = (g) => { const top = Math.max(...g.score); return g.score.flatMap((n, s) => (n === top ? [s] : [])); };

// How long a screen takes to show all this. `still` is the part when the game clock stands still.
export const HOP = 115, HITS = 420;
export const still = (ev) => (ev.some((e) => e.cut) ? CUT : 0) + (ev.some((e) => e.is === 'go') ? READY : 0);
export const time = (ev) => ev.reduce((t, e) => t + (e.is === 'roll' ? 900 : e.is === 'move' ? HOP * (e.path.length - 1) + 120 : e.is === 'hit' ? HITS : e.is === 'crumble' ? 1100 : e.is === 'stuck' ? 700 : 0), ev.some((e) => e.is === 'back') ? 350 : 0) + still(ev);

// When the time is up: any piece, any direction.
export const guess = (g, r = Math.random()) => { const all = options(g); return all[Math.floor(r * all.length)]; };
// The computer goes for kills, likes the ones that are worth double, and keeps out of reach.
export function pick(g, r = Math.random) {
  let best = null, top = -Infinity;
  for (const o of options(g)) {
    const sq = ring(g.colours[g.turn], o.to); let n = r() * 3 + o.hits.reduce((t, [e]) => t + 20 + (g.spree[e] >= HOT ? 12 : 0), 0) + (o.to === 66 ? 14 * g.house.home : 0);
    if (sq !== null) g.at.forEach((ps, e) => e !== g.turn && ps.forEach((b, q) => { if (o.hits.some(([x, y]) => x === e && y === q)) return; const k = ring(g.colours[e], b); if (k === null) return; const gap = (k - sq + 52) % 52; if (gap <= 6 || gap >= 46) n -= 2; }));
    if (n > top) { top = n; best = o; }
  }
  return best;
}
