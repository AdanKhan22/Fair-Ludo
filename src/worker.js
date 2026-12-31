import { DurableObject } from 'cloudflare:workers';
import * as rules from '../public/game.js';
import * as mercy from '../public/mercy.js';
import { dress, REACTIONS, surprise } from '../public/shop.js';
import { chain, die, first, hex, LINKS, mix, print, rand } from '../public/fair.js';

const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', DAY = 24 * 3600e3, MOVE = 30e3, MAX = 2000;
const isCode = (s) => /^[a-z2-9]{6}$/.test(s ?? ''), isId = (s) => /^[0-9a-f]{32}$/.test(s ?? ''), isPrint = (s) => /^[0-9a-f]{64}$/.test(s ?? '');
const no = (status, why) => Response.json({ why }, { status });
const parse = (s) => { try { return JSON.parse(s) ?? {}; } catch { return {}; } };
// Joiners stay, because Urdu and some emoji need them.
const clean = (s, most = 16) => [...(typeof s === 'string' ? s : '').replace(/(?![\u200c\u200d])[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, most).join('').trim();
const FACES = new Set(Object.values(REACTIONS).flat());

// For networks that cut WebSockets: the same conversation, as one long answer.
const BEAT = new Uint8Array(5).fill(2, 0, 1);
function bridge(res, gone) {
  const ws = res.webSocket;
  if (!ws) return res;
  let beat;
  const body = new ReadableStream({
    start(out) {
      const end = () => { clearInterval(beat); try { out.close(); } catch { /* already closed */ } };
      const put = (box) => { try { out.enqueue(box); } catch { clearInterval(beat); ws.close(1000); } };
      ws.addEventListener('message', ({ data }) => {
        const b = new TextEncoder().encode(data), box = new Uint8Array(5 + b.length);
        new DataView(box.buffer).setUint32(1, b.length); box.set(b, 5);
        put(box);
      });
      ws.addEventListener('close', end); ws.addEventListener('error', end);
      ws.accept();
      gone.addEventListener('abort', () => { end(); ws.close(1000); });
      put(BEAT);
      beat = setInterval(() => { put(BEAT); try { ws.send('beat'); } catch { /* closing */ } }, 30e3);
    },
    cancel() { clearInterval(beat); ws.close(1000); },
  });
  return new Response(body, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store, no-transform' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), [, , kind, code, last] = url.pathname.split('/');
    const ip = req.headers.get('cf-connecting-ip') ?? 'local', origin = req.headers.get('origin');
    const socket = req.headers.get('upgrade')?.toLowerCase() === 'websocket';
    if ((socket || origin) && origin !== url.origin) return no(403, 'origin');
    const say = last === 'say' && req.method === 'POST', live = last === 'live' && req.method === 'GET', pass = req.headers.get('x-pass');
    if (!(await env[say ? 'SAYS' : 'CALLS'].limit({ key: ip })).success) return no(429, 'slow');
    if (kind !== 'room') return no(404, 'nothing');
    if (!code && req.method === 'POST') {
      for (let i = 0; i < 5; i++) {
        const made = [...rand(6)].map((b) => LETTERS[b % LETTERS.length]).join('');
        if (await env.ROOM.getByName(made).make()) return Response.json({ code: made });
      }
      return no(503, 'full');
    }
    if (!isCode(code)) return no(404, 'nothing');
    const room = env.ROOM.getByName(code);
    if ((say || live) && !isId(pass)) return no(400, 'pass');
    if (say) {
      if (+(req.headers.get('content-length') ?? Infinity) > MAX) return no(413, 'big');
      return await room.say(pass, await req.text()) ? new Response(null, { status: 204 }) : no(410, 'closed');
    }
    if (live) return bridge(await room.fetch('https://room/', { headers: { upgrade: 'websocket', 'x-pass': pass } }), req.signal);
    return socket ? room.fetch(req) : no(404, 'nothing');
  },
};

// One room: who sits where, the game, and the dice.
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.queue = Promise.resolve(); // one thing at a time
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { const r = this.r = await ctx.storage.get('room') ?? null;
      if (r) { r.rules = rules.tidy(r.rules); r.seats.forEach((s) => { s.no ??= this.no(); }); r.mode ??= 'classic'; if (r.game && !r.game.tally && r.game.mode !== 'mercy') this.again(); } // a room from before version 1.1
    });
  }

  one(job) { const done = this.queue.then(job); this.queue = done.catch((e) => console.error(e)); return done; }
  make() {
    return this.one(async () => {
      if (this.r) return false;
      this.r = { stage: 'lobby', seats: [], pieces: 4, tag: 0, mode: 'classic', rules: rules.tidy(), chat: [] };
      await this.save(); await this.ctx.storage.setAlarm(Date.now() + DAY);
      return true;
    });
  }
  no() { return this.r.last = (this.r.last ?? 0) + 1; }
  again() {
    const r = this.r; r.stage = 'lobby'; r.tag++;
    for (const k of ['game', 'rolls', 'by', 'tip', 'link', 'seed', 'due', 'mixed', 'since', 'free', 'from', 'spent']) delete r[k];
    for (const s of r.seats) { delete s.print; delete s.secret; }
  }
  robot() { const used = this.r.seats.map((s) => s.name), name = ['Computer', 'Computer 2', 'Computer 3', 'Computer 4'].find((n) => !used.includes(n)); return { id: hex(rand(16)), no: this.no(), bot: true, name, wear: surprise() }; }
  // Teams and No Mercy always have four seats. A friend who joins takes over from a computer.
  get four() { return this.r.mode === 'mercy' ? mercy.HOUSE.fill : this.r.rules.teams; }
  // No Mercy is played against the clock: how much of it has gone since the last move, not counting the katana cam.
  used() { const r = this.r; return r.since ? Math.max(0, Date.now() - r.since - (r.free ?? 0)) : 0; }
  fill() { while (this.four && this.r.seats.length < 4) this.r.seats.push(this.robot()); }
  save() { return this.ctx.storage.put('room', this.r); }

  async fetch(req) {
    const { 0: ours, 1: theirs } = new WebSocketPair(), pass = req.headers.get('x-pass');
    if (this.ctx.getWebSockets().length >= 24) return no(503, 'full');
    this.ctx.acceptWebSocket(ours, isId(pass) ? [pass] : []);
    ours.serializeAttachment({ id: null });
    return new Response(null, { status: 101, webSocket: theirs });
  }
  async say(pass, text) {
    const [ws] = this.ctx.getWebSockets(pass);
    if (!ws) return text === 'bye';
    if (text === 'bye') await this.webSocketClose(ws, 1000); else await this.webSocketMessage(ws, text);
    return true;
  }

  sockets(but) { return this.ctx.getWebSockets().filter((w) => w !== but && w.readyState === 1 && w.deserializeAttachment()?.id); }
  tell(ev, to, but) {
    const all = this.sockets(but), on = new Set(all.map((w) => w.deserializeAttachment().id)), r = this.r;
    this.r.seats.forEach((s) => { s.on = !!s.bot || on.has(s.id); });
    const host = this.host();
    const said = {
      t: 'room', stage: r.stage, mode: r.mode, ...(r.stage === 'play' && r.mode === 'mercy' && { clock: Math.max(0, r.game.clock - this.used()) }), pieces: r.pieces, rules: r.rules, seats: r.seats.map((s) => ({ no: s.no, wear: s.wear ?? dress(), name: s.name, bot: !!s.bot, on: s.on, ready: !!s.bot || !!s.print })),
      game: r.game, rolls: r.rolls, by: r.by, ev, left: r.due ? Math.max(0, r.due - Date.now()) : null, tag: r.tag,
      ...(r.tip && { fair: { tip: r.tip, link: r.link, prints: r.seats.map((s) => s.print ?? ''), secrets: r.stage === 'deal' ? null : r.seats.map((s) => s.secret ?? '') } }),
    };
    for (const w of to ?? all) {
      const me = r.seats.findIndex((s) => s.id === w.deserializeAttachment().id);
      try { w.send(JSON.stringify({ ...said, me, host: me >= 0 && me === host })); } catch { /* closing */ }
    }
  }
  host() { const on = this.r.seats.findIndex((s) => !s.bot && s.on); return on >= 0 ? on : this.r.seats.findIndex((s) => !s.bot); }

  webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > MAX || text === 'ping' || text === 'beat') return;
    return this.one(() => this.hear(ws, parse(text)));
  }
  async hear(ws, m) {
    const r = this.r;
    if (ws.readyState !== 1) return;
    if (!r) { ws.send('{"t":"none"}'); ws.close(1000); return; }
    if (m.t === 'hello') {
      if (!isId(m.id)) return;
      ws.serializeAttachment({ id: m.id });
      if (m.name !== undefined && !r.seats.some((s) => s.id === m.id) && r.stage === 'lobby') {
        const at = r.seats.length < 4 ? r.seats.length : r.seats.findIndex((s) => s.bot);
        if (at >= 0) { const no = this.no(); r.seats[at] = { id: m.id, no, name: clean(m.name) || `Player ${no}` }; }
      }
      const mine = r.seats.find((s) => s.id === m.id); if (mine && m.wear) mine.wear = dress(m.wear);
      await this.save();
      ws.send(JSON.stringify({ t: 'chats', all: r.chat ?? [] }));
      this.tell([]);
      return this.plan();
    }
    const id = ws.deserializeAttachment().id, i = r.seats.findIndex((s) => s.id === id), me = r.seats[i];
    if (!me) return;
    if (m.t === 'chat' || m.t === 'react') return this.talk(ws, me, m);
    const host = i === this.host(), g = r.game;
    me.missed = 0;
    if (m.t === 'wear') me.wear = dress(m.wear);
    else if (r.stage === 'lobby') {
      if (m.t === 'name' && clean(m.name)) me.name = clean(m.name);
      else if (m.t === 'print' && isPrint(m.print)) me.print = m.print;
      else if (m.t === 'leave') { r.seats.splice(i, 1); if (r.seats.some((s) => !s.bot)) this.fillAt(i); }
      else if (!host) return;
      else if (m.t === 'bot' && r.seats.length < 4) r.seats.push(this.robot());
      else if (m.t === 'out' && r.seats[m.seat] && m.seat !== i && !(this.four && r.seats[m.seat].bot)) { r.seats.splice(m.seat, 1); this.fillAt(m.seat); }
      else if (m.t === 'rule' && Object.hasOwn(rules.USUAL, m.rule) && typeof m.on === 'boolean') { r.rules[m.rule] = m.on; this.fill(); }
      else if (m.t === 'mode' && ['classic', 'mercy'].includes(m.mode)) { r.mode = m.mode; this.fill(); }
      else if (m.t === 'mix' && r.mode !== 'mercy' && r.rules.teams) r.seats.splice(1, 3, ...[2, 3, 1].map((k) => r.seats[k])); // three ways to pair four people
      else if (m.t === 'pieces' && [2, 4].includes(m.pieces)) r.pieces = m.pieces;
      else if (m.t === 'start' && r.seats.length > 1 && r.seats.every((s) => s.bot || s.print || !s.on)) return this.deal();
      else return;
    } else if (r.stage === 'deal' && m.t === 'secret') {
      if (me.secret || !isPrint(m.secret) || await print(m.secret) !== me.print) return;
      me.secret = m.secret;
      if (r.seats.every((s) => s.bot || !s.on || s.secret)) return this.begin();
    } else if (r.stage === 'play' && g.turn === i && m.t === 'roll' && g.phase === 'roll') return this.act();
    else if (r.stage === 'play' && r.mode === 'mercy') { if (g.turn === i && m.t === 'move' && g.phase === 'move' && mercy.options(g).some((o) => o.p === m.p && o.d === m.d)) return this.act(m); return; }
    else if (r.stage === 'play' && g.turn === i && m.t === 'move' && g.phase === 'move' && rules.options(g).includes(m.p)) return this.act(m.p);
    else if (r.stage === 'over' && m.t === 'again') {
      this.again();
    } else return;
    await this.save(); this.tell([]);
  }

  fillAt(i) { if (this.four && this.r.seats.length < 4) this.r.seats.splice(i, 0, this.robot()); }
  async talk(ws, me, m) {
    const now = Date.now(), all = this.said ??= new Map(), mine = (all.get(me.no) ?? []).filter((t) => now - t < 8000);
    if (mine.length >= 8) return ws.send('{"t":"slow"}');
    let out;
    if (m.t === 'react') { if (!FACES.has(m.face)) return; out = { t: 'react', no: me.no, face: m.face }; } else {
      const text = clean(m.text, 140); if (!text) return;
      const one = { no: me.no, name: me.name, text }; this.r.chat = [...(this.r.chat ?? []).slice(-39), one]; await this.save();
      out = { t: 'chat', ...one };
    }
    all.set(me.no, [...mine, now]);
    for (const w of this.sockets()) { try { w.send(JSON.stringify(out)); } catch { /* closing */ } }
  }

  // The tip is shown before any secret, so the server can't pick a chain it likes.
  async deal() {
    const r = this.r;
    r.seed = hex(rand(32)); this.links = await chain(r.seed);
    r.tip = r.link = this.links[0]; r.stage = 'deal'; r.rolls = r.by = ''; r.due = Date.now() + 6000;
    await this.save(); await this.ctx.storage.setAlarm(r.due);
    this.tell([]);
    if (r.seats.every((s) => s.bot || !s.on)) await this.begin();
  }
  async begin() {
    const r = this.r;
    r.mixed = await mix(r.seats.map((s) => s.secret ?? ''));
    if (r.mode === 'mercy') { r.game = mercy.start(r.seats.length, first(r.mixed, r.seats.length)); r.stage = 'play'; const ev = [{ is: 'go' }]; await this.plan(ev); return this.tell(ev); }
    r.game = rules.start(r.seats.length, r.pieces, first(r.mixed, r.seats.length), r.rules, parseInt(r.mixed.slice(8, 16), 16)); r.stage = 'play';
    await this.plan([]); this.tell([]);
  }
  async act(p) {
    const r = this.r, g = r.game, wild = r.mode === 'mercy', kit = wild ? mercy : rules, s = r.seats[g.turn];
    let ev = wild ? mercy.spend(g, this.used()) : [];
    if (g.phase === 'roll') {
      const n = r.rolls.length + 1;
      this.links ??= await chain(r.seed);
      const v = await die(this.links[n], r.mixed, n);
      r.link = this.links[n]; r.rolls += v; r.by += g.turn;
      ev = kit.roll(g, v); r.spent = Math.max(0, Date.now() - (r.from ?? 0));
      if (n === LINKS && g.phase !== 'over') { g.phase = 'over'; g.done.push(...g.at.map((_, s) => s).filter((s) => !g.done.includes(s))); }
    } else if (wild && g.phase === 'move') { const o = p ?? (s.bot || !s.on ? mercy.pick(g) : mercy.guess(g)); ev = mercy.move(g, o.p, o.d); }
    else if (!wild) ev = rules.move(g, p ?? rules.pick(g));
    if (!wild) ev.push(...rules.drop(g, new DataView(rand(4).buffer).getUint32(0) / 2 ** 32), ...rules.sky(g, new DataView(rand(4).buffer).getUint32(0) / 2 ** 32)); // looks only, so it needs no proof
    if (g.phase === 'over') r.stage = 'over';
    await this.plan(ev); this.tell(ev);
  }
  // Decides when the room plays by itself: for the computer, for someone who left, or when time is up.
  async plan(ev) {
    const r = this.r, someone = this.sockets().some((w) => r.seats.some((s) => s.id === w.deserializeAttachment().id));
    if (r.stage === 'play' && someone) {
      const s = r.seats[r.game.turn], show = r.mode === 'mercy' ? 0 : rules.time(ev ?? []);
      if (r.mode === 'mercy') this.hurry(ev);
      else if (ev || !r.due) r.due = Date.now() + show + (s.bot ? 500 : !s.on || s.missed > 1 ? 2500 : MOVE);
      else if (!s.bot && !s.on) r.due = Math.min(r.due, Date.now() + 8000);
      await this.ctx.storage.setAlarm(r.due);
    } else if (r.stage !== 'deal') { if (r.since && r.stage === 'play') { r.game.clock = Math.max(1, r.game.clock - this.used()); r.since = r.free = 0; } r.due = null; await this.ctx.storage.setAlarm(Date.now() + DAY); }
    await this.save();
  }
  // No Mercy: five seconds a turn, and never past the end of the game. With nobody here, the clock stands still.
  hurry(ev) {
    const r = this.r, g = r.game, s = r.seats[g.turn], now = Date.now(), away = !s.on || s.missed > 3;
    if (!ev && r.due) { if (!s.bot && !s.on) r.due = Math.min(r.due, now + 2000); return; }
    const think = s.bot ? (g.phase === 'roll' ? 350 : 650) : away ? 900 : g.phase === 'roll' ? mercy.TURN : Math.max(mercy.PICK, mercy.TURN - (r.spent ?? 0));
    r.since = now; r.free = mercy.still(ev ?? []); r.from = now + mercy.time(ev ?? []); r.due = Math.min(r.from + think, now + r.free + g.clock);
  }
  alarm() {
    return this.one(async () => {
      const r = this.r;
      if (!r) return;
      if (!r.due) { // a day with nobody here
        if (this.sockets().length) return this.ctx.storage.setAlarm(Date.now() + DAY);
        this.r = null; return this.ctx.storage.deleteAll();
      }
      if (r.due > Date.now() + 20) return this.ctx.storage.setAlarm(r.due);
      if (r.stage === 'deal') return this.begin();
      if (r.stage !== 'play') return;
      const s = r.seats[r.game.turn];
      if (!s.bot) s.missed = (s.missed ?? 0) + 1;
      return this.act();
    });
  }
  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* already closed */ }
    return this.one(async () => { if (this.r) { ws.serializeAttachment({ id: null }); this.tell([]); await this.plan(); } });
  }
  webSocketError(ws) { return this.webSocketClose(ws, 1006); }
}
