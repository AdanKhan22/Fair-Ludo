import test from 'node:test';
import assert from 'node:assert/strict';
import { CUT, HOUSE, LONG, guess, move, options, pick, ring, roll, row, spend, spree, start, still, time, way, winners } from '../public/mercy.js';

// Colour c's piece on ring square q stands at (q - 13c). Everyone else is put out of the way, dead.
const on = (c, q) => (q - 13 * c + 52) % 52;
const set = (at, more = {}) => Object.assign(start(), { at: at.map((ps, c) => [0, 1, 2, 3].map((i) => (ps[i] === undefined ? -1 : on(c, ps[i])))), ...more });
const kinds = (ev) => ev.map((e) => e.is);

test('everyone starts on the board, four squares apart, and nothing overlaps', () => {
  const g = start(), all = g.at.flatMap((ps, s) => ps.map((a) => ring(g.colours[s], a)));
  assert.equal(new Set(all).size, 16); assert.equal(g.clock, LONG); assert.deepEqual(HOUSE, { fill: true, home: 0, six: false, near: true });
});
test('any piece goes forwards or backwards, round and round, and there are no safe squares', () => {
  const g = set([[0], [8], [30], [40]]); roll(g, 3); assert.deepEqual(options(g).map((o) => [o.d, ring(0, o.to)]), [[1, 3], [-1, 49]]);
  const h = set([[5], [8], [30], [40]]); roll(h, 3); const ev = move(h, 0, 1); assert.deepEqual(kinds(ev), ['move', 'hit']); assert.equal(h.at[1][0], -1); // 8 is a star in the classic game
  const k = set([[16], [13], [30], [40]]); roll(k, 3); assert.equal(kinds(move(k, 0, -1))[1], 'hit'); assert.deepEqual(k.score, [1, 0, 0, 0]); // even on its own starting square
});
test('a kill gives another roll, a six doesn’t, and the dead come back on their next turn', () => {
  const g = set([[5], [8, 20], [30], [40]]); roll(g, 3); move(g, 0, 1); assert.equal(g.turn, 0); assert.equal(g.phase, 'roll');
  roll(g, 6); const ev = move(g, 0, 1); assert.equal(g.turn, 1); assert.deepEqual(ev.filter((e) => e.is === 'back').map((e) => [e.seat, e.p]), [[1, 0], [1, 2], [1, 3]]); assert.equal(ring(1, g.at[1][0]), 13); assert.equal(g.at[2][1], -1);
});
test('sprees grow over turns, end with a turn without a kill or with a death, and make that player worth double', () => {
  const g = set([[5], [8], [12], [40]]); roll(g, 3); move(g, 0, 1); roll(g, 4); assert.equal(move(g, 0, 1)[1].n, 2); roll(g, 1); move(g, 0, 1); assert.equal(g.turn, 1); assert.equal(g.spree[0], 2); // it had kills this turn, so the spree lives on
  g.at[1] = [on(1, 15), -1, -1, -1]; roll(g, 2); const [, hit] = move(g, 0, -1); assert.equal(hit.worth, 2); assert.equal(g.score[1], 2); assert.equal(g.kills[1], 1); assert.equal(g.spree[0], 0);
  const h = set([[5], [30], [31], [32]], { spree: [3, 0, 0, 0] }); roll(h, 1); move(h, 0, 1); assert.equal(h.spree[0], 0); assert.deepEqual([1, 2, 3, 4, 9].map(spree), ['', 'Double Kill', 'Massacre', 'No Mercy', 'No Mercy']);
});
test('only the fourth kill in a row draws the katana, and the clock stands still for it', () => {
  const g = set([[5], [8], [20], [40]], { spree: [3, 0, 0, 0] }); roll(g, 3); const ev = move(g, 0, 1); assert.equal(ev[1].cut, true); assert.equal(still(ev), CUT); assert.ok(time(ev) > CUT);
  g.at[2][0] = on(2, 9); roll(g, 1); const more = move(g, 0, 1); assert.equal(more[1].n, 5); assert.equal(more[1].cut, undefined); assert.equal(still(more), 0);
  const two = set([[5], [8, 8], [20], [40]], { spree: [2, 0, 0, 0] }); roll(two, 3); assert.deepEqual(move(two, 0, 1).map((e) => !!e.cut), [false, false, true]);
});
test('in the last minute the edge falls, row by row, and only between moves', () => {
  assert.deepEqual([0, 1, 2].map((n) => 52 - Array.from({ length: 52 }, (_, q) => q).filter((q) => row(q) <= n).length), [40, 32, 24]);
  const g = set([[5], [24, 30], [27], [40]]); roll(g, 2); assert.deepEqual(spend(g, LONG - 59e3), []); assert.equal(g.gone, 0);
  const ev = move(g, 0, 1), fall = ev.find((e) => e.is === 'crumble'); assert.equal(g.gone, 1); assert.deepEqual(fall.fell, [[1, 0]]); assert.equal(g.at[1][0], 0); // its turn is next, so it's already back
  assert.deepEqual(way(set([[9], [], [], []], { gone: 1 }), 0, 0, 1).map((a) => ring(0, a)), [9, 13]); // over the gap: 10, 11 and 12 are gone
});
test('the dead come back on the nearest square still standing', () => {
  const g = set([[5], [], [30], [40]], { gone: 2, clock: 30e3 }); roll(g, 1); const ev = move(g, 0, 1).filter((e) => e.is === 'back'); assert.equal(ev.length, 4); assert.equal(ring(1, ev[0].at), 14);
  const h = set([[5], [], [30], [40]], { gone: 2, clock: 30e3 }); h.house.near = false; roll(h, 1); move(h, 0, 1); assert.equal(h.at[1][0], -1); assert.deepEqual(kinds(roll(h, 1)).slice(0, 2), ['roll', 'stuck']); assert.equal(h.turn, 2);
});
test('when the time is up the most kills win, and equal kills share it', () => {
  const g = start(); g.score = [2, 5, 1, 5]; assert.deepEqual(kinds(spend(g, LONG)), ['end']); assert.equal(g.phase, 'over'); assert.deepEqual(winners(g), [1, 3]); assert.deepEqual(g.done, [1, 3, 0, 2]); assert.deepEqual(roll(g, 3), []); assert.deepEqual(spend(g, 5), []);
});
test('the switches bring back what was agreed first: home is worth three kills, and a six rolls again', () => {
  const g = start(4, 0, { home: 3, six: true }); g.at[0] = [50, 20, 0, 63]; roll(g, 6); assert.deepEqual(way(g, 0, 0, 6), [50, 61, 62, 63, 64, 65, 66]); assert.equal(way(g, 0, 2, -1), null); assert.equal(way(g, 0, 3, 6), null);
  assert.deepEqual(kinds(move(g, 0, 1)), ['move', 'home']); assert.equal(g.score[0], 3); assert.equal(g.turn, 0); g.at[1] = [30, 31, 32, 33]; roll(g, 6); move(g, 1, 1); assert.equal(g.turn, 0);
  roll(g, 1); move(g, 1, 1); assert.equal(g.turn, 1); assert.equal(g.at[0][0], 66);
});
test('moves that aren’t allowed do nothing', () => {
  const g = start(); assert.deepEqual(move(g, 0, 1), []); roll(g, 2); for (const [p, d] of [[9, 1], [0, 2], ['0', 1], [undefined, undefined]]) assert.deepEqual(move(g, p, d), []); assert.deepEqual(roll(g, 2), []); assert.equal(g.phase, 'move');
});
test('hundreds of whole games end, stay on standing squares, and favour nobody', () => {
  const wins = [0, 0, 0, 0]; let kills = 0, cuts = 0; const N = 600;
  for (let n = 0; n < N; n++) {
    const g = start(4, n % 4); let steps = 0;
    while (g.phase !== 'over') {
      const ev = g.phase === 'roll' ? roll(g, 1 + Math.floor(Math.random() * 6)) : (() => { const o = n % 5 ? pick(g) : guess(g); return move(g, o.p, o.d); })();
      cuts += ev.filter((e) => e.cut).length; assert.ok(ev.length); assert.ok(++steps < 2000); assert.ok(g.at.every((ps, s) => ps.every((a) => a < 0 || row(ring(g.colours[s], a)) >= g.gone)));
      spend(g, time(ev) - still(ev) + (g.phase === 'move' ? 900 : 500));
    }
    kills += g.kills.reduce((a, b) => a + b); const w = winners(g); w.forEach((s) => { wins[s] += 1 / w.length; });
  }
  console.log(`   kills a game ${(kills / N).toFixed(1)}, katana ${(cuts / N).toFixed(1)}, wins ${wins.map((w) => Math.round(w / N * 100)).join(' ')}`);
  assert.ok(kills / N > 12); assert.ok(wins.every((w) => w / N > 0.17 && w / N < 0.33));
});
