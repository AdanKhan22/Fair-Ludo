// The rules of Ludo. The same code runs in the room on the server and on a phone playing alone.
// A piece is -1 in its yard, 0 to 50 on the track, 51 to 55 in its own last lane, and 56 home.
export const HOME = 56, SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const COLOURS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
export const square = (colour, at) => (at < 0 || at > 50 ? null : (colour * 13 + at) % 52);

export const start = (players, pieces = 4, first = 0) => ({
  colours: COLOURS[players], at: Array.from({ length: players }, () => Array(pieces).fill(-1)),
  turn: first, phase: 'roll', die: 0, sixes: 0, rolls: 0, done: [],
});

export const can = (g, p, v = g.die) => { const a = g.at[g.turn][p]; return a < 0 ? v === 6 : a !== HOME && a + v <= HOME; };
export const options = (g) => g.at[g.turn].flatMap((_, p) => (can(g, p) ? [p] : []));
const left = (g) => g.at.map((_, s) => s).filter((s) => !g.done.includes(s));

function pass(g) {
  g.sixes = 0; g.phase = 'roll';
  do g.turn = (g.turn + 1) % g.at.length; while (g.done.includes(g.turn));
}

// Both return what happened, in order, so a screen can show it.
export function roll(g, v) {
  if (g.phase !== 'roll') return [];
  const seat = g.turn, said = [{ is: 'roll', seat, v }];
  g.die = v; g.rolls++; g.sixes = v === 6 ? g.sixes + 1 : 0;
  if (g.sixes === 3) { pass(g); return [...said, { is: 'three', seat }]; }
  const ps = options(g);
  if (!ps.length) { if (v !== 6) pass(g); return [...said, { is: 'stuck', seat, v }]; }
  g.phase = 'move';
  return new Set(ps.map((p) => g.at[seat][p])).size === 1 ? [...said, ...move(g, ps[0])] : said; // nothing to choose
}

export function move(g, p) {
  if (g.phase !== 'move' || !can(g, p)) return [];
  const seat = g.turn, mine = g.at[seat], from = mine[p], to = from < 0 ? 0 : from + g.die;
  mine[p] = to;
  const said = [{ is: 'move', seat, p, from, to }], sq = square(g.colours[seat], to);
  if (sq !== null && !SAFE.has(sq)) g.at.forEach((ps, s) => s !== seat && ps.forEach((a, q) => { if (square(g.colours[s], a) === sq) { ps[q] = -1; said.push({ is: 'hit', seat, by: p, whose: s, p: q, from: a }); } }));
  const again = g.die === 6 || said.length > 1 || to === HOME;
  if (mine.every((a) => a === HOME)) {
    g.done.push(seat); said.push({ is: 'done', seat, place: g.done.length });
    const rest = left(g);
    if (rest.length < 2) { g.done.push(...rest); g.phase = 'over'; } else pass(g);
  } else if (again) g.phase = 'roll'; else pass(g);
  return said;
}

// How near an enemy is behind a square, for the computer player.
const danger = (g, seat, at) => {
  const sq = square(g.colours[seat], at);
  if (sq === null || SAFE.has(sq)) return 0;
  return g.at.reduce((n, ps, s) => (s === seat ? n : n + ps.filter((a) => { const e = square(g.colours[s], a); if (e === null) return false; const gap = (sq - e + 52) % 52; return gap > 0 && gap <= 6 && a + gap <= 50; }).length), 0);
};
export function pick(g) {
  const seat = g.turn;
  let best = -1, top = -Infinity;
  for (const p of options(g)) {
    const from = g.at[seat][p], to = from < 0 ? 0 : from + g.die, sq = square(g.colours[seat], to);
    const hits = sq === null || SAFE.has(sq) ? 0 : Math.max(0, ...g.at.flatMap((ps, s) => (s === seat ? [] : ps.map((a) => (square(g.colours[s], a) === sq ? 40 + a : 0)))));
    const score = hits * 2 + (to === HOME ? 60 : 0) + (from < 0 ? 45 : 0) + (to > 50 && from <= 50 ? 30 : 0) + (sq !== null && SAFE.has(sq) ? 15 : 0) + 25 * (danger(g, seat, from) - danger(g, seat, to)) + to / 10;
    if (score > top) { top = score; best = p; }
  }
  return best;
}
