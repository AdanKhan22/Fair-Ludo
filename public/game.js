// The rules of Ludo. The same code runs in the room on the server and on a phone playing alone.
// A piece is -1 in its yard, 0 to 50 on the track, 51 to 55 in its own last lane, and 56 home.
export const HOME = 56, SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const COLOURS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
export const square = (colour, at) => (at < 0 || at > 50 ? null : (colour * 13 + at) % 52);

// House rules. Each one is on or off, and these are the usual ones.
export const USUAL = { teams: false, blocks: false, gate: false, three: true, one: false, bonus: true, moon: true };
export const tidy = (r) => Object.fromEntries(Object.entries(USUAL).map(([k, v]) => [k, typeof r?.[k] === 'boolean' ? r[k] : v]));

// The Blood Moon comes once a game: one turn of warning, two rounds of red, then dawn. It counts turns and never touches the dice.
export const moon = (g) => (!g.moon || g.turns >= g.moon.end ? null : g.turns >= g.moon.red ? 'red' : 'rising');
const START = (sq) => sq % 13 === 0; // the coloured squares where pieces come out stay safe, even then
const safe = (g, sq, soon) => SAFE.has(sq) && (START(sq) || !(moon(g) === 'red' || (soon && moon(g))));

// Small tasks, three for each player in each game: what to count, how many, and the gems for it.
export const TASKS = {
  hit: ['Capture 2 pieces', 'hit', 2, 15], big: ['Capture a piece close to home', 'big', 1, 20], gem: ['Pick up a gem', 'gem', 1, 10],
  safe: ['Stop on 3 stars', 'safe', 3, 10], six: ['Roll 4 sixes', 'six', 4, 10], home: ['Get 2 pieces home', 'home', 2, 10],
  first: ['Be the first to get a piece home', 'first', 1, 15], back: ['Capture whoever last captured you', 'back', 1, 15],
};
export const CLOSE = HOME - 15; // from here on, being captured is a big moment
const deal = (players, seed) => Array.from({ length: players }, (_, s) => {
  const all = Object.keys(TASKS); let x = (seed + s * 7919) >>> 0;
  return [0, 0, 0].map(() => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return all.splice(Math.floor(x / 2 ** 32 * all.length), 1)[0]; });
});

export const start = (players, pieces = 4, first = 0, rules = USUAL, seed = 0) => ({
  colours: COLOURS[players], at: Array.from({ length: players }, () => Array(pieces).fill(-1)),
  turn: first, phase: 'roll', die: 0, sixes: 0, rolls: 0, done: [], rules: { ...tidy(rules), teams: players === 4 && !!rules.teams },
  gem: null, next: 4, turns: 0, fresh: true, moon: null, foe: Array(players).fill(-1), tasks: deal(players, seed),
  tally: Array.from({ length: players }, () => ({ hit: 0, big: 0, gem: 0, safe: 0, six: 0, home: 0, first: 0, back: 0, double: 0 })),
});

const isHome = (g, s) => g.at[s].every((a) => a === HOME);
export const ally = (g, a, b) => a === b || (g.rules.teams && (a + 2) % 4 === b);
// Whose pieces this roll moves. In teams, that's your partner's once yours are all home.
export const mover = (g) => (g.rules.teams && isHome(g, g.turn) ? (g.turn + 2) % 4 : g.turn);
// "No way home without a capture": the last lane stays shut, unless every piece is already waiting in front of it.
const shut = (g, s) => g.rules.gate && !g.tally.some((t, i) => t.hit && ally(g, s, i)) && !g.at[s].every((a) => a >= 50);
const blocked = (g, s, sq) => g.rules.blocks && sq !== null && !SAFE.has(sq) && g.at.some((ps, e) => !ally(g, s, e) && ps.filter((a) => square(g.colours[e], a) === sq).length > 1);

export const can = (g, p, v = g.die) => {
  const s = mover(g), a = g.at[s][p];
  if (a === undefined || a === HOME) return false;
  if (a < 0) return v === 6 || (g.rules.one && v === 1);
  return a + v <= (a <= 50 && shut(g, s) ? 50 : HOME) && !blocked(g, s, square(g.colours[s], a + v));
};
export const options = (g) => g.at[mover(g)].flatMap((_, p) => (can(g, p) ? [p] : []));
const left = (g) => g.at.map((_, s) => s).filter((s) => !g.done.includes(s));

function pass(g) {
  g.sixes = 0; g.phase = 'roll'; g.turns++; g.fresh = true;
  do g.turn = (g.turn + 1) % g.at.length; while (g.done.includes(g.turn));
}

// Both return what happened, in order, so a screen can show it.
export function roll(g, v) {
  if (g.phase !== 'roll') return [];
  const seat = g.turn, said = [{ is: 'roll', seat, v }];
  g.die = v; g.rolls++; g.fresh = false; g.sixes = v === 6 ? g.sixes + 1 : 0;
  if (v === 6) g.tally[seat].six++;
  if (g.rules.three && g.sixes === 3) { pass(g); return [...said, { is: 'three', seat }]; }
  const ps = options(g), own = mover(g);
  if (!ps.length) { if (v !== 6) pass(g); return [...said, { is: 'stuck', seat, v }]; }
  g.phase = 'move';
  return new Set(ps.map((p) => g.at[own][p])).size === 1 ? [...said, ...move(g, ps[0])] : said; // nothing to choose
}

export function move(g, p) {
  if (g.phase !== 'move' || !can(g, p)) return [];
  const seat = g.turn, own = mover(g), mine = g.at[own], from = mine[p], to = from < 0 ? 0 : from + g.die, mark = g.tally[seat];
  mine[p] = to;
  const said = [{ is: 'move', seat: own, p, from, to }], sq = square(g.colours[own], to);
  let hits = 0; const red = moon(g) === 'red';
  if (sq !== null && !safe(g, sq)) g.at.forEach((ps, s) => !ally(g, s, own) && ps.forEach((a, q) => {
    if (square(g.colours[s], a) !== sq) return;
    const big = a >= CLOSE, back = g.foe[seat] === s;
    ps[q] = -1; hits++; mark.hit++; if (big) mark.big++; if (back) { mark.back++; g.foe[seat] = -1; } g.foe[s] = seat;
    said.push({ is: 'hit', seat, own, by: p, whose: s, p: q, from: a, big, back, ...(red && { moon: true }) });
  }));
  if (sq !== null && to > 0 && SAFE.has(sq)) mark.safe++;
  if (sq !== null && sq === g.gem) { g.gem = null; g.next = g.rolls + 6; mark.gem++; if (red) mark.double++; said.push({ is: 'gem', seat, sq, ...(red && { moon: true }) }); }
  if (to === HOME) { if (!g.tally.some((t) => t.home)) mark.first++; mark.home++; }
  const again = g.die === 6 || (hits && g.rules.bonus) || to === HOME;
  if (isHome(g, own)) {
    said.push({ is: 'done', seat: own });
    if (g.rules.teams) {
      if (isHome(g, (own + 2) % 4)) { g.done = [own, (own + 2) % 4, (own + 1) % 4, (own + 3) % 4]; g.phase = 'over'; } else g.phase = 'roll';
    } else {
      g.done.push(own);
      const rest = left(g);
      if (rest.length < 2) { g.done.push(...rest); g.phase = 'over'; } else pass(g);
    }
  } else if (again) g.phase = 'roll'; else pass(g);
  return said;
}

// Now and then a gem lands on an empty square. `r` is a random number from 0 up to 1.
export function drop(g, r) {
  if (g.phase === 'over' || g.gem !== null || g.rolls < g.next) return [];
  const taken = new Set(g.at.flatMap((ps, s) => ps.map((a) => square(g.colours[s], a)))), free = Array.from({ length: 52 }, (_, i) => i).filter((i) => !SAFE.has(i) && !taken.has(i));
  g.gem = free[Math.floor(r * free.length)];
  return [{ is: 'drop', sq: g.gem }];
}

const hunted = (g) => g.at.some((ps, s) => ps.some((a) => { const sq = square(g.colours[s], a); return sq !== null && SAFE.has(sq) && !START(sq) && g.at.some((es, e) => !ally(g, s, e) && es.some((b) => { const q = square(g.colours[e], b), gap = q === null ? 0 : (sq - q + 52) % 52; return gap > 0 && gap <= 12 && b + gap <= 50; })); }));
// Called after every roll and move, like `drop`. The moon rises at a random turn in the middle of the game,
// and is likelier when a piece on a star has an enemy close behind, so that it matters.
export function sky(g, r) {
  if (g.phase === 'over' || !g.rules.moon) return [];
  if (g.moon) {
    const is = moon(g) ?? 'dawn'; if (is === g.moon.said) return [];
    g.moon.said = is; return [{ is: 'moon', now: is }];
  }
  const far = Math.max(...g.at.map((ps) => ps.reduce((n, a) => n + Math.max(0, a), 0) / (HOME * ps.length)));
  if (!g.fresh || far < 0.4 || r >= (far > 0.75 ? 0.5 : hunted(g) ? 0.4 : 0.02)) return [];
  g.moon = { red: g.turns + 1, end: g.turns + 1 + 2 * left(g).length, said: 'rising' };
  return [{ is: 'moon', now: 'rising' }];
}

export const won = (g, s) => g.done.length > 0 && ally(g, g.done[0], s);
// The gems a player has earned in this game so far. It never goes down.
export const worth = (g, s, tasks = true) => {
  const t = g.tally[s];
  return (t.gem + (t.double ?? 0)) * 5 + t.big * 10 + t.back * 5 + (tasks ? g.tasks[s].reduce((n, k) => n + (t[TASKS[k][1]] >= TASKS[k][2] ? TASKS[k][3] : 0), 0) : 0) + (g.phase === 'over' ? 10 + (won(g, s) ? 10 : 0) : 0);
};

// How long a screen takes to show all this, so nobody's time runs out while they watch.
export const CAM = 5600;
export const time = (ev) => ev.reduce((t, e) => t + (e.is === 'roll' ? 1000 : e.is === 'move' ? 150 * Math.max(1, e.to - e.from) + 200 : e.is === 'hit' ? 450 : e.is === 'gem' ? 500 : e.is === 'moon' ? 1800 : e.is === 'drop' ? 0 : 900), 0) + (ev.some((e) => e.big || e.moon && e.is === 'hit') ? CAM + 400 : 0);

// How near an enemy is behind a square, for the computer player.
const danger = (g, seat, at) => {
  const sq = square(g.colours[seat], at);
  if (sq === null || safe(g, sq, true)) return 0;
  return g.at.reduce((n, ps, s) => (ally(g, s, seat) ? n : n + ps.filter((a) => { const e = square(g.colours[s], a); if (e === null) return false; const gap = (sq - e + 52) % 52; return gap > 0 && gap <= 6 && a + gap <= 50; }).length), 0);
};
export function pick(g) {
  const seat = mover(g);
  let best = -1, top = -Infinity;
  for (const p of options(g)) {
    const from = g.at[seat][p], to = from < 0 ? 0 : from + g.die, sq = square(g.colours[seat], to);
    const hits = sq === null || safe(g, sq) ? 0 : Math.max(0, ...g.at.flatMap((ps, s) => (ally(g, s, seat) ? [] : ps.map((a) => (square(g.colours[s], a) === sq ? 40 + a : 0)))));
    const score = hits * 2 + (to === HOME ? 60 : 0) + (from < 0 ? 45 : 0) + (to > 50 && from <= 50 ? 30 : 0) + (sq !== null && safe(g, sq, true) ? 15 : 0) + 25 * (danger(g, seat, from) - danger(g, seat, to)) + (sq !== null && sq === g.gem ? 6 : 0) + to / 10;
    if (score > top) { top = score; best = p; }
  }
  return best;
}
