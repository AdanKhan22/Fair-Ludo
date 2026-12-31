// No Mercy on the real server code: the clock, the empty seats, and moves for people who are too slow.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { unstable_startWorker as startWorker } from 'wrangler';
import WebSocket from 'ws';
import { check, hex, print, rand } from '../public/fair.js';
import { LONG, READY, TURN, options, pick } from '../public/mercy.js';

let worker, base;
before(async () => { worker = await startWorker({ config: 'wrangler.jsonc', dev: { server: { port: 0 }, inspector: false, persist: false, logLevel: 'error', watch: false } }); base = (await worker.url).origin; });
after(() => worker?.dispose());
const make = async () => (await (await fetch(`${base}/api/room`, { method: 'POST' })).json()).code, nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function join(code, name, id = hex(rand(16))) {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/api/room/${code}`, { origin: base }), p = { id, secret: hex(rand(32)), all: [], say: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() };
  p.until = async (what, ms = 12000) => { for (const end = Date.now() + ms; Date.now() < end;) { const m = p.all.findLast(what); if (m) return m; await nap(20); } throw new Error(`${name} waited too long`); };
  ws.on('message', (d) => { const m = JSON.parse(d); if (m.t !== 'room') return; m.at = Date.now(); p.all.push(m); p.now = m; if (m.stage === 'deal' && !p.told) { p.told = true; p.say({ t: 'secret', secret: p.secret }); } p.play?.(m); });
  await new Promise((ok, bad) => { ws.on('open', ok); ws.on('error', bad); });
  p.say({ t: 'hello', id, name }); p.say({ t: 'print', print: await print(p.secret) }); await p.until((m) => m.me >= 0);
  return p;
}
const names = (p) => p.now.seats.map((s) => s.name);

test('No Mercy fills up with computers, friends take over from them, and only the host picks it', async () => {
  const code = await make(), a = await join(code, 'A'); a.say({ t: 'mode', mode: 'mercy' }); await a.until((m) => m.mode === 'mercy'); assert.deepEqual(names(a), ['A', 'Computer', 'Computer 2', 'Computer 3']);
  const b = await join(code, 'B'); assert.deepEqual(names(b), ['A', 'B', 'Computer 2', 'Computer 3']); b.say({ t: 'mode', mode: 'classic' }); a.say({ t: 'mode', mode: 'nonsense' }); a.say({ t: 'mix' }); await nap(200); assert.equal(a.now.mode, 'mercy'); assert.deepEqual(names(a), ['A', 'B', 'Computer 2', 'Computer 3']);
  a.say({ t: 'mode', mode: 'classic' }); await b.until((m) => m.mode === 'classic'); a.close(); b.close();
});
test('two friends and two computers play against the clock, with dice that check out', async () => {
  const code = await make(), a = await join(code, 'A'), b = await join(code, 'B'); a.say({ t: 'mode', mode: 'mercy' }); await a.until((m) => m.mode === 'mercy' && m.seats.every((s) => s.ready)); a.say({ t: 'start' });
  const first = await a.until((m) => m.stage === 'play'); assert.deepEqual(first.ev, [{ is: 'go' }]); assert.equal(first.game.at[0].length, 4); assert.equal(first.clock, LONG); await b.until((m) => m.stage === 'play');
  for (const p of [a, b]) { p.play = (m) => { if (m.stage !== 'play' || m.game.turn !== m.me) return; if (m.game.phase === 'roll') p.say({ t: 'roll' }); else { const o = pick(m.game); p.say({ t: 'move', p: o.p, d: o.d }); } }; p.play(p.now); }
  await a.until((m) => m.game?.turns >= 5, 40000); a.play = b.play = null; const m = a.now; assert.ok((await check({ ...m.fair, rolls: m.rolls })).ok); assert.ok(m.clock < LONG && m.clock > LONG - 60e3);
  for (const x of a.all.filter((q) => q.ev?.some((e) => e.is === 'move'))) { const e = x.ev.find((q) => q.is === 'move'); assert.ok(e.path.length - 1 === x.game.die); }
  a.close(); b.close();
});
test('five seconds a turn: then the dice roll and a piece moves by itself. Nobody can move for someone else', async () => {
  const code = await make(), a = await join(code, 'A'), b = await join(code, 'B'); a.say({ t: 'mode', mode: 'mercy' }); await a.until((m) => m.mode === 'mercy' && m.seats.every((s) => s.ready)); a.say({ t: 'start' });
  const mine = await a.until((m) => m.stage === 'play' && m.game.turn < 2 && m.game.phase === 'roll', 30000), t = mine.at, now = [a, b][mine.game.turn], other = [b, a][mine.game.turn]; other.say({ t: 'roll' }); now.say({ t: 'move', p: 0, d: 1 });
  const rolled = await a.until((m) => m.rolls?.length === mine.rolls.length + 1), wait = rolled.at - t; assert.ok(wait > TURN - 100 && wait < TURN + READY + 1500, `${wait} ${JSON.stringify([mine.me, mine.game.turn, mine.ev, rolled.ev, rolled.game.turn, names(a)])}`); other.say({ t: 'move', ...options(rolled.game)[0] }); await nap(200); assert.equal(a.now.game.phase, 'move');
  const moved = await a.until((m) => m.at > rolled.at && m.ev?.some((e) => e.is === 'move')); assert.ok(moved.at - rolled.at < 4500); assert.equal(moved.ev.find((e) => e.is === 'move').seat, mine.game.turn);
  a.close(); b.close();
});
test('with nobody there the clock stands still, and it goes on when someone is back', async () => {
  const code = await make(), a = await join(code, 'A'); a.say({ t: 'mode', mode: 'mercy' }); await a.until((m) => m.mode === 'mercy' && m.seats[0].ready); a.say({ t: 'start' }); await a.until((m) => m.stage === 'play'); await nap(3200); a.close(); await nap(3000);
  const back = await join(code, 'A', a.id), c = back.now.clock; assert.ok(c > LONG - 5000, `${c}`); await nap(1000); back.say({ t: 'wear', wear: {} }); await back.until((m) => m.clock < c - 700); back.close();
});
