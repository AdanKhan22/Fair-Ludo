// The real server code, running in Cloudflare's local simulator.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { unstable_startWorker as startWorker } from 'wrangler';
import WebSocket from 'ws';
import { check, hex, print, rand } from '../public/fair.js';

let worker, base;
before(async () => { worker = await startWorker({ config: 'wrangler.jsonc', dev: { server: { port: 0 }, inspector: false, persist: false, logLevel: 'error', watch: false } }); base = (await worker.url).origin; });
after(() => worker?.dispose());
const make = async () => (await (await fetch(`${base}/api/room`, { method: 'POST' })).json()).code;

async function join(code, name, { id = hex(rand(16)), honest = true } = {}) {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/api/room/${code}`, { origin: base });
  const p = { id, all: [], now: null, secret: hex(rand(32)), say: (m) => ws.send(JSON.stringify(m)), close: () => ws.close(), waits: [] };
  p.until = (what, ms = 15000) => new Promise((ok, bad) => { if (p.now && what(p.now)) return ok(p.now); const w = { what, ok }; p.waits.push(w); setTimeout(bad, ms, new Error(`${name} waited too long`)).unref(); });
  ws.on('message', (d) => {
    const m = JSON.parse(d); p.now = m; p.all.push(m);
    if (m.stage === 'deal' && honest && !p.told) { p.told = true; p.tip = m.fair.tip; p.say({ t: 'secret', secret: p.secret }); }
    p.waits = p.waits.filter((w) => !(w.what(m) && (w.ok(m), true)));
    p.play?.(m);
  });
  await new Promise((ok, bad) => { ws.on('open', ok); ws.on('error', bad); });
  p.say({ t: 'hello', id, name }); p.say({ t: 'print', print: await print(p.secret) });
  return p;
}
const player = (p) => { p.play = (m) => { if (m.stage !== 'play' || m.game.turn !== m.me) return; if (m.game.phase === 'roll') p.say({ t: 'roll' }); else p.say({ t: 'move', p: m.game.at[m.me].findIndex((a) => (a < 0 ? m.game.die === 6 : a < 56 && a + m.game.die <= 56)) }); }; p.play(p.now); };

test('two friends play a whole game, every roll checks out, and they can play again', async () => {
  const code = await make(), a = await join(code, 'Ayesha'), b = await join(code, '  Bilal \n Khan and more ');
  const lobby = await a.until((m) => m.seats?.length === 2 && m.seats.every((s) => s.ready));
  assert.deepEqual(lobby.seats.map((s) => s.name), ['Ayesha', 'Bilal Khan and m']); assert.equal(lobby.host, true);
  b.say({ t: 'start' }); b.say({ t: 'pieces', pieces: 4 }); a.say({ t: 'pieces', pieces: 2 }); a.say({ t: 'start' });
  const deal = await b.until((m) => m.stage === 'deal'); assert.equal(deal.fair.secrets, null); assert.equal(deal.game, undefined); assert.equal(deal.pieces, 2);
  await b.until((m) => m.stage === 'play');
  player(a); player(b);
  const end = await a.until((m) => m.stage === 'over', 40000);
  assert.equal(end.fair.tip, a.tip); assert.equal(end.fair.secrets[0], a.secret); assert.equal(end.fair.secrets[1], b.secret);
  assert.deepEqual(await check({ ...end.fair, rolls: end.rolls }), { ok: true, rolls: end.rolls.length });
  const sky = a.all.flatMap((m) => (m.ev ?? []).filter((e) => e.is === 'moon').map((e) => e.now)); assert.deepEqual(sky.slice(0, 2), ['rising', 'red']); assert.ok(sky.length <= 3); // once a game
  assert.ok(!JSON.stringify(a.all).includes(b.id), 'nobody learns another player’s key');
  b.say({ t: 'again' }); const again = await a.until((m) => m.stage === 'lobby' && m.tag === 1); assert.ok(again.seats.every((s) => !s.ready)); assert.equal(again.fair, undefined);
  a.close(); b.close();
});
test('each roll can be checked the moment it lands, and future ones can’t be seen', async () => {
  const code = await make(), a = await join(code, 'A'); a.say({ t: 'bot' }); await a.until((m) => m.seats?.length === 2 && m.seats[0].ready); a.say({ t: 'start' });
  await a.until((m) => m.stage === 'play'); player(a); await a.until((m) => m.rolls?.length >= 6, 30000);
  for (const m of a.all.filter((x) => x.stage === 'play')) assert.ok((await check({ ...m.fair, rolls: m.rolls })).ok);
  assert.ok(!a.all.some((m) => 'seed' in m || 'mixed' in m));
  a.close();
});
test('only the player whose turn it is can roll, and a false secret is refused', async () => {
  const code = await make(), a = await join(code, 'A'), b = await join(code, 'B', { honest: false });
  await a.until((m) => m.seats?.length === 2 && m.seats.every((s) => s.ready)); a.say({ t: 'start' }); await b.until((m) => m.stage === 'deal');
  b.say({ t: 'secret', secret: hex(rand(32)) }); b.say({ t: 'secret', secret: b.secret });
  const on = await b.until((m) => m.stage === 'play'); assert.equal(on.fair.secrets[1], b.secret);
  const [now, other] = on.game.turn === 0 ? [a, b] : [b, a];
  other.say({ t: 'roll' }); other.say({ t: 'move', p: 0 }); await new Promise((r) => setTimeout(r, 300)); assert.equal(now.now.rolls, '');
  now.say({ t: 'move', p: 0 }); now.say({ t: 'roll' }); assert.equal((await other.until((m) => m.rolls?.length === 1)).ev[0].is, 'roll');
  a.close(); b.close();
});
test('someone who leaves is played for, and gets their seat back', async () => {
  const code = await make(), a = await join(code, 'A'), b = await join(code, 'B');
  await a.until((m) => m.seats?.length === 2 && m.seats.every((s) => s.ready)); a.say({ t: 'start' }); await a.until((m) => m.stage === 'play'); player(a);
  b.close(); const n = (await a.until((m) => m.seats[1].on === false)).rolls.length; await a.until((m) => m.rolls.length > n + 2, 25000);
  const back = await join(code, 'someone', { id: b.id }), m = await back.until((x) => x.me === 1); assert.equal(m.seats[1].name, 'B'); assert.ok(m.seats[1].on); assert.ok((await check({ ...m.fair, rolls: m.rolls })).ok);
  a.close(); back.close();
});
test('a full or started room can be watched, not joined; an unknown one says so', async () => {
  const code = await make(), all = []; for (const n of 'ABCDE') all.push(await join(code, n));
  const e = await all[4].until((m) => m.me === -1); assert.equal(e.seats.length, 4); all[4].say({ t: 'start' }); all[4].say({ t: 'leave' });
  all[0].say({ t: 'out', seat: 3 }); assert.equal((await all[0].until((m) => m.seats.length === 3)).stage, 'lobby');
  const lost = await join('zzzzzz', 'X'); assert.equal((await lost.until((m) => m.t === 'none')).t, 'none');
  for (const p of all) p.close();
});
test('strange messages and other websites are ignored', async () => {
  const code = await make(), a = await join(code, 'A'); for (const x of [null, [], 5, { t: 'hello', id: 'x' }, { t: 'move', p: 'a' }, { t: 'out', seat: -1 }, { t: 'print', print: 'x' }, { t: 'name', name: { a: 1 } }, { t: 'pieces', pieces: 99 }]) a.say(x);
  await a.until((m) => m.seats?.[0]?.ready); assert.equal(a.now.pieces, 4); a.close();
  assert.equal((await fetch(`${base}/api/room`, { method: 'POST', headers: { origin: 'https://other.example' } })).status, 403);
  assert.equal((await fetch(`${base}/api/room/ABC`)).status, 404); assert.equal((await fetch(`${base}/api/room/${code}/say`, { method: 'POST', body: 'x' })).status, 400);
});
test('works over plain requests, for networks that cut WebSockets', async () => {
  const code = await make(), pass = hex(rand(16)), id = hex(rand(16)), post = (m) => fetch(`${base}/api/room/${code}/say`, { method: 'POST', headers: { 'x-pass': pass }, body: typeof m === 'string' ? m : JSON.stringify(m) });
  const stop = new AbortController(), r = await fetch(`${base}/api/room/${code}/live`, { headers: { 'x-pass': pass }, signal: stop.signal }), reader = r.body.getReader(); await reader.read();
  assert.equal((await post({ t: 'hello', id, name: 'Plain' })).status, 204);
  let text = ''; while (!text.includes('Plain')) text += new TextDecoder().decode((await reader.read()).value);
  assert.equal((await post('x'.repeat(3000))).status, 413); assert.equal((await post('bye')).status, 204); assert.equal((await post({ t: 'roll' })).status, 410); stop.abort();
});
