import test from 'node:test';
import assert from 'node:assert/strict';
import { CAM, HOME, SAFE, USUAL, can, drop, moon, move, mover, options, pick, roll, sky, square, start, time, won, worth } from '../public/game.js';
import { WORN, dress, REACTIONS, ITEMS } from '../public/shop.js';
import { FACE, SOUNDS } from '../public/memes.js';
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

// ---------- version 1.1 ----------
const whole = (g) => { while (g.phase !== 'over') { const ev = g.phase === 'roll' ? roll(g, plain()) : move(g, pick(g)); assert.ok(ev.length); drop(g, Math.random()); assert.ok(g.rolls < LINKS, 'never ends'); } return g; };
const ruled = (at, rules, turn = 0) => Object.assign(start(at.length, at[0].length, 0, rules), { at, turn });
test('every mix of house rules gives games that end', () => {
  let most = 0; const keys = Object.keys(USUAL);
  for (let i = 0; i < 2 ** keys.length; i++) { const rules = Object.fromEntries(keys.map((k, b) => [k, !!(i >> b & 1)])); for (let j = 0; j < 12; j++) most = Math.max(most, whole(start(rules.teams ? 4 : 2 + j % 3, j % 2 ? 4 : 2, 0, rules, i * j)).rolls); }
  console.log(`house rules: ${most} rolls at most`);
});
test('teams: partners are safe from each other, finish together and win together', () => {
  // Seats 0 and 2 are partners. Colour 2's 30 is square 4.
  const g = ruled([[1, 20], [-1, -1], [30, -1], [-1, -1]], { teams: true }); roll(g, 3); move(g, 0); assert.equal(g.at[2][0], 30); assert.equal(g.turn, 1);
  const h = ruled([[56, 53], [0, 0], [10, 20], [0, 0]], { teams: true }); const ev = roll(h, 3); assert.equal(ev.at(-1).is, 'done'); assert.equal(h.phase, 'roll'); assert.equal(h.turn, 0); assert.equal(mover(h), 2);
  roll(h, 2); assert.deepEqual(options(h), [0, 1]); assert.equal(move(h, 1)[0].seat, 2); assert.equal(h.at[2][1], 22);
  h.at[2] = [56, 55]; h.turn = 0; roll(h, 1); assert.equal(h.phase, 'over'); assert.ok(won(h, 0) && won(h, 2) && !won(h, 1)); assert.equal(h.done.length, 4);
});
test('blocks: two pieces together can’t be captured or landed on', () => {
  const at = () => [[1, 20], [30, 30]], g = ruled(at(), { blocks: true }); g.die = 3; assert.equal(can(g, 0), false); assert.equal(can(g, 0, 4), true);
  assert.equal(can(ruled(at(), {}), 0, 3), true);
});
test('no way home without a capture, unless everyone is waiting at the gate', () => {
  const g = ruled([[49, 10], [0, 0]], { gate: true }); assert.equal(can(g, 0, 2), false); assert.equal(can(g, 0, 1), true); g.tally[0].hit = 1; assert.equal(can(g, 0, 2), true);
  assert.equal(can(ruled([[50, 50], [0, 0]], { gate: true }), 0, 2), true);
});
test('a 1 can bring a piece out, sixes can be free, and captures can give nothing', () => {
  const g = ruled([[-1, -1], [0, 0]], { one: true }); assert.equal(roll(g, 1)[1].to, 0); assert.equal(g.turn, 1);
  const h = ruled([[0, 5], [0, 0]], { three: false }); for (let i = 0; i < 4; i++) { roll(h, 6); if (h.phase === 'move') move(h, options(h)[0]); } assert.equal(h.turn, 0);
  const k = ruled([[1, 20], [30, -1]], { bonus: false }); roll(k, 3); move(k, 0); assert.equal(k.at[1][0], -1); assert.equal(k.turn, 1);
});
test('captures close to home, revenge, tasks and gems are counted once', () => {
  // Colour 2's 45 is square 19.
  const g = ruled([[16, 0], [45, 0]], {}); g.foe[0] = 1; roll(g, 3); const hit = move(g, 0).find((e) => e.is === 'hit'); assert.ok(hit.big && hit.back); assert.equal(HOME - hit.from, 11); assert.ok(time([hit]) > CAM);
  assert.deepEqual([g.tally[0].hit, g.tally[0].big, g.tally[0].back, g.foe[1]], [1, 1, 1, 0]); assert.equal(worth(g, 0, false), 15);
  const d = ruled([[1, 20], [0, 0]], {}); assert.deepEqual(drop(d, 0.5), []); d.rolls = 4; const [e] = drop(d, 0.5); assert.ok(!SAFE.has(e.sq)); assert.deepEqual(drop(d, 0.5), []); d.gem = 4; roll(d, 3); assert.equal(move(d, 0).at(-1).is, 'gem'); assert.equal(d.gem, null); assert.equal(d.tally[0].gem, 1);
  for (let i = 0; i < 300; i++) { const w = whole(start(4, 4, 0, { teams: i % 2 === 0 }, i * 99)); assert.ok(w.tasks.every((t) => new Set(t).size === 3)); for (let s = 0; s < 4; s++) assert.ok(worth(w, s) >= 10 && worth(w, s) < 250); }
});
test('looks can only be ones that exist', () => { assert.deepEqual(dress({ cam: 'sand', die: 'constructor', piece: 5 }), { ...WORN, cam: 'sand' }); assert.deepEqual(dress(null), WORN); });

test('every meme sound has its file, a source and an offline copy', async () => {
  const { readFile } = await import('node:fs/promises'), at = (p) => readFile(new URL(`../public/${p}`, import.meta.url)), notes = String(await at('sounds/README.md')), sw = String(await at('sw.js'));
  for (const name of Object.keys(SOUNDS)) { assert.ok((await at(`sounds/${name}.mp3`)).length > 1000, name); assert.ok(notes.includes(`${name}.mp3`), name); assert.ok(sw.includes(`/sounds/${name}.mp3`), name); }
  for (const [face, name] of Object.entries(FACE)) { assert.ok(SOUNDS[name], name); assert.ok(Object.values(REACTIONS).flat().includes(face), face); }
});

test('the Blood Moon: a warning, two rounds without safe stars, then dawn', () => {
  const g = start(2, 4, 0); g.at = [[50, 20, 26, 4], [-1, -1, -1, -1]]; g.turns = 20;
  assert.deepEqual(sky(g, 0), [{ is: 'moon', now: 'rising' }]); assert.equal(moon(g), 'rising'); assert.deepEqual(sky(g, 0), []);
  const star = 8, foe = (star + 26) % 52; // the same square, seen from the other side
  const hit = (at) => { g.at = [[at, -1, -1, -1], [-1, -1, -1, -1]]; g.at[1][0] = (at + 3 + 26) % 52; g.turn = 0; g.phase = 'move'; g.die = 3; return move(g, 0).filter((e) => e.is === 'hit'); };
  assert.equal(SAFE.has(square(2, foe)), true); assert.equal(hit(star - 3).length, 0); // still safe during the warning
  assert.equal(moon(g), 'red'); assert.deepEqual(sky(g, 0), [{ is: 'moon', now: 'red' }]);
  const [h] = hit(star - 3); assert.equal(h.moon, true); assert.equal(h.big, false); assert.ok(time([h]) > CAM);
  assert.equal(hit(10).length, 0); // 13 is a coloured starting square, safe even now
  g.gem = 5; g.at = [[2, -1, -1, -1], [-1, -1, -1, -1]]; g.turn = 0; g.phase = 'move'; g.die = 3; const before = worth(g, 0, false); move(g, 0); assert.equal(worth(g, 0, false) - before, 10);
  g.turns = g.moon.end; assert.equal(moon(g), null); assert.deepEqual(sky(g, 0), [{ is: 'moon', now: 'dawn' }]); assert.deepEqual(sky(g, 0), []); assert.equal(hit(star - 3).length, 0);
  const off = start(2, 4, 0, { ...USUAL, moon: false }); off.at[0] = [50, 50, 50, 50]; assert.deepEqual(sky(off, 0), []);
  const old = start(2, 4, 0); delete old.moon; delete old.turns; delete old.rules.moon; assert.equal(moon(old), null); assert.deepEqual(sky(old, 0), []); // a game saved before this version
});

test('each world has its pictures, music and sounds, and every recording is credited', async () => {
  const { readFile, readdir } = await import('node:fs/promises'), at = (p) => new URL(`../public/${p}`, import.meta.url), notes = String(await readFile(at('sounds/README.md'))), app = String(await readFile(at('app.js')));
  for (const w of ['truck', 'lava', 'island']) {
    const has = await readdir(at(`worlds/${w}`)), code = String(await readFile(at(`worlds/${w}.js`))) + String(await readFile(at('app.css')));
    for (const f of ['board', 'thumb', 'panel', 'paper', 'main', 'other', 'knob']) assert.ok(has.includes(`${f}.webp`), `${w} ${f}`);
    for (const [, f] of code.matchAll(new RegExp(`worlds/${w}/([\\w-]+\\.\\w+)`, 'g'))) assert.ok(has.includes(f), `${w} ${f}`);
    assert.ok((await readFile(at(`music/${w}.mp3`))).length > 100_000);
  }
  for (const f of await readdir(at('music'))) assert.ok(notes.includes(f), f);
  for (const f of await readdir(at('sounds/real'))) assert.ok(notes.includes(f) || notes.includes(f.replace(/\d+\.mp3$/, '*.mp3')), f);
  for (const n of ['Jalandhar', 'Drums of the Deep', 'Island Meet and Greet', 'Five Armies']) { assert.ok(notes.includes(n), n); assert.ok(app.includes(n), n); }
});
