// Teams, house rules, chat and looks, on the real server code.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { unstable_startWorker as startWorker } from 'wrangler';
import WebSocket from 'ws';
import { hex, print, rand } from '../public/fair.js';

let worker, base;
before(async () => { worker = await startWorker({ config: 'wrangler.jsonc', dev: { server: { port: 0 }, inspector: false, persist: false, logLevel: 'error', watch: false } }); base = (await worker.url).origin; });
after(() => worker?.dispose());
const make = async () => (await (await fetch(`${base}/api/room`, { method: 'POST' })).json()).code;
async function join(code, name, more = {}) {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/api/room/${code}`, { origin: base }), p = { id: hex(rand(16)), secret: hex(rand(32)), all: [], say: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() };
  p.until = async (what) => { for (let i = 0; i < 300; i++) { const m = p.all.findLast(what); if (m) return m; await new Promise((r) => setTimeout(r, 40)); } throw new Error(`${name} waited too long`); };
  ws.on('message', (d) => { const m = JSON.parse(d); p.all.push(m); if (m.t === 'room') { p.now = m; if (m.stage === 'deal' && !p.told) { p.told = true; p.say({ t: 'secret', secret: p.secret }); } } });
  await new Promise((ok, bad) => { ws.on('open', ok); ws.on('error', bad); });
  p.say({ t: 'hello', id: p.id, name, ...more }); p.say({ t: 'print', print: await print(p.secret) }); await p.until((m) => m.t === 'room' && m.me >= 0 && m.seats[m.me].ready);
  return p;
}
const names = (p) => p.now.seats.map((s) => s.name);

test('teams fill up with computers, friends take over from them, and pairs can be mixed', async () => {
  const code = await make(), a = await join(code, 'A', { wear: { cam: 'meteor', die: 'nope' } }); a.say({ t: 'rule', rule: 'teams', on: true }); a.say({ t: 'rule', rule: 'gate', on: true }); a.say({ t: 'rule', rule: '__proto__', on: true });
  await a.until((m) => m.rules?.gate); assert.deepEqual(names(a), ['A', 'Computer', 'Computer 2', 'Computer 3']); assert.deepEqual(a.now.seats[0].wear, { cam: 'meteor', die: 'glass', piece: 'plain', dance: 'hop' });
  const b = await join(code, 'B'); assert.deepEqual(names(b), ['A', 'B', 'Computer 2', 'Computer 3']); b.say({ t: 'rule', rule: 'gate', on: false }); b.say({ t: 'mix' });
  a.say({ t: 'mix' }); await a.until((m) => m.seats?.[3]?.name === 'B'); a.say({ t: 'mix' }); await a.until((m) => m.seats?.[2]?.name === 'B'); assert.equal(a.now.rules.gate, true);
  a.say({ t: 'out', seat: 1 }); a.say({ t: 'start' }); const m = await b.until((x) => x.stage === 'play'); assert.ok(m.game.rules.teams && m.game.rules.gate); assert.equal(m.seats.length, 4); assert.equal(m.game.tasks[0].length, 3);
  a.close(); b.close();
});
test('chat and reactions reach everyone, are cleaned and slowed down, and are there for whoever joins later', async () => {
  const code = await make(), a = await join(code, 'A'), b = await join(code, 'B');
  a.say({ t: 'chat', text: '  hello\n\u202e<b>you</b> ' }); const m = await b.until((x) => x.t === 'chat'); assert.equal(m.text, 'hello <b>you</b>'); assert.equal(m.name, 'A'); assert.equal(m.no, a.now.seats[0].no);
  b.say({ t: 'react', face: '😂' }); b.say({ t: 'react', face: 'rude words' }); b.say({ t: 'chat', text: '   ' }); b.say({ t: 'chat', text: { a: 1 } }); assert.equal((await a.until((x) => x.t === 'react')).face, '😂');
  a.say({ t: 'chat', text: '👨‍👩‍👧'.repeat(100) }); assert.ok([...(await b.until((x) => x.t === 'chat' && x.text.startsWith('👨'))).text].length <= 140);
  for (let i = 0; i < 12; i++) a.say({ t: 'chat', text: `n${i}` }); await a.until((x) => x.t === 'slow'); const c = await join(code, 'C'), old = (await c.until((x) => x.t === 'chats')).all;
  assert.equal(old.length, 8); assert.ok(!old.some((x) => x.text === 'n11')); assert.equal(a.all.filter((x) => x.t === 'react').length, 1); assert.ok(!JSON.stringify(c.all).includes(a.id));
  a.close(); b.close(); c.close();
});
