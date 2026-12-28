import test from 'node:test';
import assert from 'node:assert/strict';
import { HOME, SAFE, can, move, options, pick, roll, square, start } from '../public/game.js';
import { LINKS, chain, check, die, first, hex, mix, plain, print, rand } from '../public/fair.js';

const set = (at, turn = 0) => Object.assign(start(at.length, at[0].length), { at, turn });

test('a piece comes out only on a six, which also gives another roll', () => {
  const g = start(2); roll(g, 5); assert.equal(g.turn, 1); roll(g, 3); assert.equal(g.turn, 0);
  const ev = roll(g, 6); assert.deepEqual(ev.map((e) => e.is), ['roll', 'move']); assert.equal(g.at[0][0], 0); assert.equal(g.turn, 0); assert.equal(g.phase, 'roll');
});
test('a third six in a row is lost, with the turn', () => {
  const g = set([[0, 5, -1, -1], [0, 0, 0, 0]]); roll(g, 6); move(g, 0); roll(g, 6); move(g, 0); const at = structuredClone(g.at);
  assert.deepEqual(roll(g, 6).map((e) => e.is), ['roll', 'three']); assert.deepEqual(g.at, at); assert.equal(g.turn, 1); assert.equal(g.sixes, 0);
});
test('landing on others sends them back and gives another roll, except on safe squares', () => {
  // Colour 2 starts at square 26, so its 30 is square 4.
  const g = set([[1, 20, -1, -1], [30, 30, -1, -1]]); roll(g, 3); const ev = move(g, 0);
  assert.equal(ev.filter((e) => e.is === 'hit').length, 2); assert.deepEqual(g.at[1], [-1, -1, -1, -1]); assert.equal(g.turn, 0); assert.equal(g.phase, 'roll');
  const h = set([[5, 20, -1, -1], [34, -1, -1, -1]]); roll(h, 3); move(h, 0); assert.equal(square(0, 8), square(2, 34)); assert.ok(SAFE.has(8)); assert.equal(h.at[1][0], 34); assert.equal(h.turn, 1);
});
test('home needs the exact number', () => {
  const g = set([[54, 10, -1, -1], [-1, -1, -1, -1]]); g.die = 3; assert.equal(can(g, 0), false); g.die = 2; assert.equal(can(g, 0), true);
  roll(g, 2); move(g, 0); assert.equal(g.at[0][0], HOME); assert.equal(g.turn, 0);
});
test('moves out of turn or not allowed do nothing', () => {
  const g = set([[3, 9, -1, -1], [-1, -1, -1, -1]]); assert.deepEqual(move(g, 0), []); roll(g, 2); assert.deepEqual(move(g, 2), []); assert.deepEqual(roll(g, 2), []); assert.deepEqual(options(g), [0, 1]);
});
test('thousands of whole games end properly', () => {
  let rolls = 0, most = 0; const games = 1500;
  for (let i = 0; i < games; i++) {
    const n = 2 + i % 3, g = start(n, i % 2 ? 4 : 2, i % n);
    while (g.phase !== 'over') {
      const turn = g.turn; assert.ok(!g.done.includes(turn));
      const ev = g.phase === 'roll' ? roll(g, plain()) : move(g, pick(g));
      assert.ok(ev.length); assert.ok(g.at.flat().every((a) => a >= -1 && a <= HOME)); assert.ok(g.rolls < LINKS);
      const on = new Map(); g.at.forEach((ps, s) => ps.forEach((a) => { const q = square(g.colours[s], a); if (q !== null && !SAFE.has(q)) { assert.ok(!on.has(q) || on.get(q) === s, 'two colours on one square'); on.set(q, s); } }));
    }
    assert.deepEqual([...g.done].sort(), g.at.map((_, s) => s)); assert.ok(g.at[g.done[0]].every((a) => a === HOME));
    rolls += g.rolls; most = Math.max(most, g.rolls);
  }
  console.log(`about ${Math.round(rolls / games)} rolls a game, ${most} at most`);
});
test('everyone wins about equally often', () => {
  const won = [0, 0, 0, 0]; for (let i = 0; i < 2000; i++) { const g = start(4, 4, i % 4); while (!g.done.length) g.phase === 'roll' ? roll(g, plain()) : move(g, pick(g)); won[g.done[0]]++; }
  assert.ok(won.every((w) => w > 400 && w < 600), won.join());
});

const game = async (n = 60) => {
  const secrets = [hex(rand(32)), hex(rand(32)), ''], prints = [await print(secrets[0]), await print(secrets[1]), ''], links = await chain(hex(rand(32))), mixed = await mix(secrets);
  let rolls = ''; for (let i = 1; i <= n; i++) rolls += await die(links[i], mixed, i);
  return { tip: links[0], prints, secrets, rolls, link: links[n] };
};
test('an honest game passes, at any point', async () => { for (const n of [0, 1, 60]) assert.deepEqual(await check(await game(n)), { ok: true, rolls: n }); });
test('any cheating is noticed', async () => {
  const g = await game(), other = await game(), swap = (s, i) => s.slice(0, i) + (s[i] === '6' ? '1' : '6') + s.slice(i + 1);
  for (const i of [0, 30, 59]) assert.equal((await check({ ...g, rolls: swap(g.rolls, i) })).ok, false);
  assert.equal((await check({ ...g, tip: other.tip })).ok, false);
  assert.equal((await check({ ...g, link: other.link })).ok, false);
  assert.equal((await check({ ...g, secrets: [other.secrets[0], g.secrets[1], ''] })).ok, false);
  assert.equal((await check({ ...g, rolls: g.rolls.slice(1) })).ok, false);
});
test('every side comes up as often as the others', async () => {
  const n = 12000, seen = [0, 0, 0, 0, 0, 0], one = [0, 0, 0, 0, 0, 0], mixed = await mix([hex(rand(32))]), who = [0, 0, 0];
  for (let i = 0; i < n; i++) { seen[await die(hex(rand(32)), mixed, i) - 1]++; one[plain() - 1]++; }
  for (let i = 0; i < 3000; i++) who[first(hex(rand(32)), 3)]++;
  for (const s of [seen, one]) assert.ok(s.reduce((x, c) => x + (c - n / 6) ** 2 / (n / 6), 0) < 30, s.join());
  assert.ok(who.every((w) => w > 850 && w < 1150), who.join());
});
