import { Board, GEM, NAMES, token } from './board.js';
import * as rules from './game.js';
import * as mercy from './mercy.js';
import { check, die as work, hex, mix, plain, print, rand } from './fair.js';
import { open as dial } from './line.js';
import { ITEMS, REACTIONS, WORN, dress, surprise } from './shop.js';
import { FACE as FACES, SOUNDS, play as playMeme } from './memes.js';
import { splash } from './gore.js';
import { audio, desk, duck, facts as heard, moonlight, play, tuneIn, wake, world } from './audio.js';

const $ = (s, el = document) => el.querySelector(s), body = document.body;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const keep = { get(k) { try { return JSON.parse(localStorage[`ludo-${k}`]); } catch { return null; } }, set(k, v) { try { localStorage[`ludo-${k}`] = JSON.stringify(v); } catch { /* storage off */ } }, drop(k) { try { delete localStorage[`ludo-${k}`]; } catch { /* storage off */ } } };
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), secs = (n) => `${n} ${n === 1 ? 'roll' : 'rolls'}`;
const tick = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.500l3.500 3.500L13 4.500"/></svg>';

// ---------- sound: recordings only, see audio.js ----------
const root = document.documentElement; audio.on = keep.get('sound') !== false; audio.music = keep.get('music') !== false;
const memes = () => audio.on && (keep.get('memes') ?? true), meme = (name, to) => {
  if (!memes() || document.hidden || !SOUNDS[name] || !audio.ctx) return false;
  try { playMeme(audio.ctx, to ?? desk(), name); return true; } catch { return false; }
};
const aside = () => { try { const g = audio.ctx.createGain(); g.connect(desk()); return g; } catch { return null; } }; // its own volume, so skipping can end it
let lastError = 0; const oops = () => { if (Date.now() - lastError < 20000) return; lastError = Date.now(); meme('windows-xp-error'); }; // early on nobody can move for many turns
let lastFace = 0; const cheer = (face) => { const now = Date.now(); if (showing || now - lastFace < 600 || !FACES[face]) return false; lastFace = now; return meme(FACES[face]); }; // not one on top of another
addEventListener('pointerdown', wake, { passive: true }); addEventListener('keydown', wake); // phones only allow sound after a touch
const setSound = () => { $('#sound').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${audio.on ? '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.700 7.700 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`; $('#sound').ariaPressed = audio.on; $('#sound').title = audio.on ? 'Sound on' : 'Sound off'; };

// ---------- the world the game is in ----------
const WORLDS = { truck: 'Truck Art', lava: 'Lava Arena', island: 'Toy Island' }; let place = Object.hasOwn(WORLDS, keep.get('world') ?? '') ? keep.get('world') : 'truck', stage = null;
let can3d = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })(); const strong = () => can3d, flat = () => keep.get('flat') === true || !can3d;
const tiles = () => `<div class="worlds" role="group" aria-label="Theme">${Object.entries(WORLDS).map(([k, n]) => `<button type="button" data-world="${k}" aria-pressed="${k === place}"><img src="/worlds/${k}/thumb.webp" alt="" width="320" height="200"><span>${n}</span></button>`).join('')}</div>`;
root.dataset.world = place; audio.name = place; root.dataset.view = flat() ? 'flat' : 'deep';
// Someone with slow internet can play at once: the flat board is there until the 3D world is.
const look = () => { root.dataset.view = flat() || (!stage?.shown && document.body.classList.contains('game')) ? 'flat' : 'deep'; };
async function visit(name = place) { // only the world you pick is downloaded
  place = name; keep.set('world', name); root.dataset.world = name; world(name); bars();
  if (flat()) return; delete root.dataset.ready;
  try {
    if (!stage) { const { Stage } = await import('./stage.js'); stage = new Stage($('#world'), { calm: () => calm.matches }); window.ludo = { facts: () => stage.facts() }; board.attach(stage); }
    const [ok] = await Promise.all([stage.enter(name), nap(260)]); if (!ok) return; const first = !stage.shown; stage.shown = true; if (wild(now)) stage.arm(); look(); frame(); board.place(); root.dataset.ready = ''; setTimeout(save, 2500);
    if (first && now) busy = busy.then(() => { if (now?.game) { shape = ''; return show({ ...now, ev: [] }); } }).catch(console.error);
  } catch (e) { console.warn('No 3D here:', e.message); can3d = false; stage = null; board.stage = null; look(); if (now) { shape = ''; show({ ...now, ev: [] }); } else home(); }
}
// Keeps what was just downloaded, so the next game starts at once and works without internet.
const save = async () => (await navigator.serviceWorker?.ready)?.active?.postMessage({ keep: performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname).filter((p) => /^\/(worlds|music|sounds|fonts)\//.test(p)) });
// Tells the camera which part of the page is free for the board.
let seen = ''; function frame() {
  look(); if (!stage) return; const where = body.className, r = $('#table').getBoundingClientRect(), all = !r.width || !r.height, b = all ? { left: 12, top: 70, width: innerWidth - 24, height: innerHeight - 90 } : { left: r.left, top: r.top, width: r.width, height: r.height }, key = [where, stage.playing, ...Object.values(b).map(Math.round), innerWidth, innerHeight].join(); if (key === seen && stage.was) return;
  const turned = seen.split(',').slice(-2).join() !== `${innerWidth},${innerHeight}`, glide = seen && !turned && root.dataset.ready === '' && !document.hidden; seen = key; stage.play(where === 'game'); stage.fit(b, glide); overDie();
}
new ResizeObserver(() => frame()).observe($('#table')); addEventListener('resize', () => frame());

// ---------- gems: kept on this device, and only for looks ----------
const purse = { gems: 0, own: [], paid: {}, ...keep.get('purse') }; purse.wear = dress(purse.wear);
const owns = (k, id) => ITEMS[k][id][1] === 0 || purse.own.includes(`${k}.${id}`), stash = () => { keep.set('purse', purse); $('#gems').innerHTML = `${GEM}<span>${purse.gems}</span>`; $('#gems').ariaLabel = `${purse.gems} gems. Open the shop`; };
const mySeats = (m) => m.mine ?? (m.me >= 0 ? [m.me] : []);
function earn(m) { // works from the whole game, so nothing is lost or paid twice
  const key = m.fair?.tip ?? m.key, mine = mySeats(m), alone = mine.length === 1; if (!key || !mine.length || !m.game?.tally) return;
  const total = Math.max(...mine.map((s) => rules.worth(m.game, s, alone))), was = purse.paid[key] ?? { n: 0, done: [] }, more = total - was.n; if (more <= 0) return;
  const done = alone ? m.game.tasks[mine[0]].filter((k) => m.game.tally[mine[0]][rules.TASKS[k][1]] >= rules.TASKS[k][2]) : [], fresh = done.filter((k) => !was.done.includes(k));
  delete purse.paid[key]; purse.paid = Object.fromEntries([...Object.entries(purse.paid).slice(-11), [key, { n: total, done }]]); purse.gems += more; stash(); play(fresh.length ? 'bell' : 'coin');
  toast(`${fresh.length ? `Task done: ${rules.TASKS[fresh[0]][0].toLowerCase()}. ` : ''}+${more} gems`);
}

// ---------- the kill cam: the camera leaves its seat and flies down to the board ----------
let showing; const calm = matchMedia('(prefers-reduced-motion: reduce)'), camOn = () => keep.get('cam') ?? !calm.matches;
const LINES = { shatter: ['shattered', ''], melt: ['melted', ''], sink: ['sank', ''], sand: ['turned', ' to sand'], weightless: ['took', ' apart'] };
async function film(make, words, { cover = () => {}, bang = () => {}, sounds = {}, kind = '' } = {}) {
  if (!stage?.shown || showing) return false; const stop = new AbortController(), el = $('#cam'), say = $('#camsay'); showing = stop; let track = null, ok = true; say.textContent = ''; say.className = '';
  try {
    root.dataset.filming = kind; el.showModal(); el.addEventListener('close', () => stop.abort(), { once: true }); duck(true);
    await stage.film(make(), { stop: stop.signal, cue: (k) => { if (memes() && audio.ctx) track ??= aside(); if (sounds[k] && track) meme(sounds[k], track); if (k === 'hit') bang(); else if (k === 'step') play('step'); else if (k === 'splash') splash($('#gore'), Date.now() % 997).catch(() => {}); }, say: (n) => { if (words[n]) say.textContent = words[n]; say.className = words[n] ? 'on' : ''; } }); cover();
  } catch (e) { console.warn('The kill cam stopped:', e.message); ok = false; }
  splash.now = null; $('#gore').width = 1; if (track && stop.signal.aborted) track.gain.linearRampToValueAtTime(0, audio.ctx.currentTime + 0.12); // skipped, so the sound goes too
  duck(false); delete root.dataset.filming; if (el.open) el.close(); showing = null; return ok;
}
const BANG = { shatter: () => { play('smash'); play('stone-hit', { vol: 0.7 }); }, sand: () => play('stone-roll-1', { vol: 0.8 }), weightless: () => play('smash', { rate: 0.7, vol: 0.6 }) };
const killing = (by, whom, move, finish, far, cover, moon) => film(() => stage.kill({ ...move, finish }), [moon ?? `${far} steps from home`, `${by} ${LINES[finish][0]} ${whom}${LINES[finish][1]}`], { cover, sounds: { hit: 'fah' }, bang: () => { (BANG[finish] ?? (() => play('hit')))(); navigator.vibrate?.([60, 40, 120]); } });
const dancing = (winners, text, sound) => film(() => stage.party(winners), [text, text], { sounds: { hit: sound }, bang: () => { play('clap'); play('cheer'); } });
// For the shop: the same thing on a board made up for it.
async function rehearse(kind, id) {
  if (!stage?.shown) return toast('This needs the 3D board. You can turn it on in Settings.'); const dance = kind === 'dance', g = rules.start(4), b = new Board(document.createElement('div'), () => {}), spot = (s, at, p) => b.spot(g.colours[s], at, p);
  g.at = [dance ? [56, 56, 56, 56] : [14, 7, -1, 56], [30, -1, -1, 3], [44, 4, -1, -1], [47, -1, 9, 20]]; b.setup(g.colours, 0, 4, [], [purse.wear.piece, 'cat', 'plain', 'robot']); b.show(g); box.close(); stage.setup(b.model(), b.turns); // yellow's 44 is square 18
  await (dance ? dancing([{ colour: 0, dance: id }], ITEMS.dance[id][0]) : killing('You', 'Yellow', { hero: '0.0', path: [14, 15, 16, 17, 18].map((k) => spot(0, k, 0)), taken: [{ key: '2.0', home: spot(2, -1, 0) }] }, id, rules.HOME - 44));
  stage.setup(board.model(), board.turns); shop(kind); $(`[data-watch="${id}"]`, box)?.focus();
}

// ---------- the die ----------
const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [1, 2, 6, 7], 5: [1, 2, 4, 6, 7], 6: [1, 2, 3, 5, 6, 7] }, FACE = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
$('.cube').innerHTML = `<span>${[1, 2, 3, 4, 5, 6].map((n) => `<b class="face f${n}">${PIPS[n].map((p) => `<i class="n${p}"></i>`).join('')}</b>`).join('')}</span>`;
let spun = 0;
function face(v, rolling) {
  const [x, y] = FACE[v || 6]; $('.cube').classList.toggle('roll', !!rolling);
  if (rolling) spun++;
  $('.cube > span').style.transform = `rotateX(${x + spun * 720}deg) rotateY(${y + spun * 360}deg)`;
}

// ---------- a table: online, or on this phone ----------
let table = null, now = null, busy = Promise.resolve(), jobs = 0, shape = '', proof = { n: 0, ok: true };
const myTurn = (m) => m.stage === 'play' && (m.mine ? m.mine.includes(m.game.turn) : m.game.turn === m.me);
const wild = (m) => m?.mode === 'mercy'; // No Mercy
const colours = (m) => rules.COLOURS[Math.max(2, m.seats.length)], hue = (m, s) => colours(m)[s];

class Online { // the server keeps the game; this phone checks the dice
  constructor(code, name) {
    this.code = code; this.name = name; const all = keep.get('ids') ?? {};
    this.id = all[code] ?? hex(rand(16)); delete all[code];
    keep.set('ids', Object.fromEntries([...Object.entries(all).slice(-19), [code, this.id]])); this.tries = 0; this.join();
  }
  join() {
    const line = this.line = dial(`/api/room/${this.code}`);
    line.onopen = () => { this.tries = 0; clearInterval(this.beat); this.beat = setInterval(() => line.readyState === 1 && line.send('ping'), 25e3); this.send({ t: 'hello', id: this.id, wear: purse.wear, ...(this.name && { name: this.name }) }); };
    line.onmessage = async (e) => { if (e.data === 'pong' || e.data === 'beat') return; const m = JSON.parse(e.data); if (table !== this) return; if (m.t === 'none') { this.close(); return lost(); } if (m.t !== 'room') return chatter(m); this.lost = false; await this.dice(m); hear(m); };
    line.onclose = () => { clearInterval(this.beat); if (this.over) return; this.lost = true; if (now) paint(now); setTimeout(() => !this.over && this.join(), Math.min(8000, 500 * 2 ** this.tries++)); };
  }
  send(m) { if (this.line.readyState === 1) this.line.send(JSON.stringify(m)); }
  close() { this.over = true; clearInterval(this.beat); this.line.close(); }
  // Before a game: show a fingerprint. Once the server has shown its own, show the secret.
  async dice(m) {
    if (m.me < 0) return;
    const key = `secret-${this.code}`, had = keep.get(key);
    if (m.stage === 'lobby' && (!m.seats[m.me].ready || had?.tag !== m.tag)) { const s = { tag: m.tag, secret: hex(rand(32)) }; keep.set(key, s); this.mem = s; this.send({ t: 'print', print: await print(s.secret) }); }
    const mine = this.mem ?? had;
    if (m.stage === 'deal' && mine && await print(mine.secret) === m.fair.prints[m.me]) { this.mem = { ...mine, tip: m.fair.tip, prints: m.fair.prints }; keep.set(key, this.mem); this.send({ t: 'secret', secret: mine.secret }); }
  }
  // Every roll is checked here, with what this phone saw at the start.
  async verify(m) {
    const f = m.fair, seen = this.mem ?? keep.get(`secret-${this.code}`);
    if (!f?.secrets) return;
    if (proof.tip !== f.tip) { proof = { tip: f.tip, n: 0, ok: true, link: f.tip, mixed: await mix(f.secrets), secrets: f.secrets.join() }; const [r] = await Promise.all([check({ ...f, rolls: m.rolls })]); if (!r.ok) Object.assign(proof, r); else Object.assign(proof, { n: m.rolls.length, link: f.link }); } else if (proof.ok && m.rolls.length > proof.n) {
      const one = m.rolls.length === proof.n + 1 && f.secrets.join() === proof.secrets && await print(f.link) === proof.link && await work(f.link, proof.mixed, m.rolls.length) === +m.rolls.at(-1);
      const r = one ? { ok: true } : await check({ ...f, rolls: m.rolls });
      if (r.ok) Object.assign(proof, { n: m.rolls.length, link: f.link }); else Object.assign(proof, r);
    }
    if (m.me >= 0 && seen?.tag === m.tag && seen.tip && proof.ok) {
      if (seen.tip !== f.tip || seen.prints.join() !== f.prints.join()) Object.assign(proof, { ok: false, why: 'The fingerprints changed after the game began.' });
      else if (f.secrets[m.me] !== seen.secret) proof.left = true; // our secret came too late to be used
    }
  }
}

class Here { // one phone, or against the computer. No internet needed.
  constructor(m, go) { this.m = m; setTimeout(() => this.tell(go ? [{ is: 'go' }] : []), 0); }
  static fresh(players, bots, pieces, house, mode = 'classic') {
    if (mode === 'mercy') { const people = players - bots; if (mercy.HOUSE.fill) players = 4; bots = players - people; pieces = 4; }
    const seats = Array.from({ length: players }, (_, s) => { const bot = s >= players - bots; return { no: s, wear: bot ? surprise() : purse.wear, name: bot ? (bots > 1 ? `Computer ${s - (players - bots) + 1}` : 'Computer') : bots && players - bots === 1 ? 'You' : NAMES[rules.COLOURS[players][s]], bot, on: true }; });
    return { t: 'room', stage: 'play', mode, key: hex(rand(8)), seats, mine: seats.flatMap((s, i) => (s.bot ? [] : [i])), me: 0, pieces, rules: rules.tidy(house), rolls: '', by: '', game: mode === 'mercy' ? mercy.start(players, rand(1)[0] % players) : rules.start(players, pieces, rand(1)[0] % players, rules.tidy(house), new DataView(rand(4).buffer).getUint32(0)) };
  }
  send(m) {
    const g = this.m.game;
    if (m.t === 'wear') { this.m.mine.forEach((s) => { this.m.seats[s].wear = m.wear; }); if (!jobs) this.tell([]); return; }
    if (m.t === 'again') { this.going = false; this.m = Here.fresh(g.at.length, this.m.seats.filter((s) => s.bot).length, this.m.pieces, this.m.rules, this.m.mode); return this.tell(wild(this.m) ? [{ is: 'go' }] : []); }
    if (!this.m.mine.includes(g.turn) || jobs) return;
    if (wild(this.m)) return this.fight(m.t === 'roll' ? undefined : m, m.t);
    this.act(m.t === 'roll' ? null : m.p);
  }
  act(p) {
    const g = this.m.game; let ev;
    if (p === null) { if (g.phase !== 'roll') return; const v = plain(); this.m.rolls += v; this.m.by += g.turn; ev = rules.roll(g, v); } else ev = rules.move(g, p);
    ev.push(...rules.drop(g, rand(1)[0] / 256), ...rules.sky(g, rand(1)[0] / 256));
    if (g.phase === 'over') this.m.stage = 'over';
    this.tell(ev);
  }
  tell(ev) {
    if (this.over) return; if (wild(this.m)) this.wind(ev);
    if (this.m.stage === 'over') keep.drop('here'); else keep.set('here', this.m);
    hear({ ...structuredClone(this.m), ev });
    if (ev.length || !this.going) this.going = true; else return;
    if (wild(this.m)) { busy.then(() => this.think()); return; }
    if (this.m.stage === 'play' && this.m.seats[this.m.game.turn].bot) busy.then(() => nap(450)).then(() => !this.over && this.act(this.m.game.phase === 'roll' ? null : rules.pick(this.m.game)));
  }
  close() { this.over = true; clearTimeout(this.alarm); }
  // ---------- No Mercy on this device: the same clock the server keeps ----------
  wind(ev) { this.since = Date.now(); this.free = mercy.still(ev); }
  used() { return Math.max(0, Date.now() - this.since - this.free); }
  // The katana cam was skipped or is turned off: the clock goes on at once.
  thaw() { this.free = Math.min(this.free, Date.now() - this.since); }
  think() {
    if (this.over || jobs || this.rest || this.m.stage !== 'play') return; clearTimeout(this.alarm); const g = this.m.game, bot = this.m.seats[g.turn].bot, long = bot ? (g.phase === 'roll' ? 200 : 520) : g.phase === 'roll' ? mercy.TURN : Math.max(mercy.PICK, mercy.TURN - (this.spent ?? 0));
    this.from = Date.now(); const due = this.from + Math.min(long, Math.max(0, g.clock - this.used())); this.alarm = setTimeout(() => this.fight(), due - this.from); if (!bot) fuse(due);
  }
  fight(o, kind = this.m.game.phase) {
    const m = this.m, g = m.game; if (this.over || jobs || m.stage !== 'play' || kind !== g.phase) return; clearTimeout(this.alarm); let ev = mercy.spend(g, this.used());
    if (g.phase === 'roll') { const v = plain(); m.rolls += v; m.by += g.turn; this.spent = Date.now() - this.from; ev = mercy.roll(g, v); } else if (g.phase === 'move') { const it = o ?? (m.seats[g.turn].bot ? mercy.pick(g) : mercy.guess(g)); ev = mercy.move(g, it.p, it.d); if (!ev.length) return this.wind([]), this.think(); }
    if (g.phase === 'over') m.stage = 'over'; this.tell(ev);
  }
  // The game waits while the page is out of sight.
  sleep(on) { if (!wild(this.m) || this.over || this.m.stage !== 'play') return; if (on) { this.rest = Date.now(); clearTimeout(this.alarm); } else if (this.rest) { this.since += Date.now() - this.rest; watch.at += Date.now() - this.rest; this.rest = 0; busy.then(() => this.think()); } }
}

// ---------- what happened, shown in order ----------
function hear(m) { m.got = Date.now(); jobs++; busy = busy.then(() => show(m)).catch(console.error).finally(() => { jobs--; if (!jobs && now) paint(now); }); }
async function show(m) {
  if (!table || (m.mine ? !(table instanceof Here) : table instanceof Here)) return;
  const was = now; now = m;
  if (m.stage === 'lobby' || m.stage === 'deal') { shape = ''; proof = { n: 0, ok: true }; return paint(m); }
  if (wild(m)) { wound(m); if (stage?.shown) stage.arm(); }
  const names = m.seats.map((s) => s.name), skins = m.seats.map((x) => (wild(m) ? 'plain' : x.wear?.piece)), s = JSON.stringify([m.mode, m.me, names, skins, m.pieces, !!m.mine, m.rules]);
  if (s !== shape) { shape = s; board.setup(colours(m), m.mine ? 0 : m.me, m.pieces, names.map((n, i) => (partner(m, i) ? `${n} (partner)` : n)), skins, wild(m)); board.show(was?.game?.at.length === m.game.at.length && m.ev.length ? was.game : m.game); }
  if (table.verify) await table.verify(m);
  if (!body.classList.contains('game')) { body.className = 'game'; tint(m, m.game.turn); frame(); }
  if (wild(m) && m.ev.length && jobs < 5 && !document.hidden) await brawl(m);
  else if (m.ev.length && jobs < 4 && !document.hidden) for (const e of m.ev) { if (e.is === 'move' && await scene(m, e)) continue; if (!(e.is === 'hit' && m.filmed)) await act(m, e); }
  else { face(m.game.die); stage?.shown && m.game.die && stage.dieRest(m.game.die); if (m.ev.length) note = wild(m) ? '' : tellOf(m, m.ev); }
  paint(m);
}
let note = '';
// The sky over the board: nothing, the moon rising, or the Blood Moon.
const bars = () => { $('[name=theme-color]').content = root.dataset.sky === 'red' ? '#240608' : { truck: '#1c0c07', lava: '#160606', island: '#8fd6f0' }[place]; };
function heaven(m, now) {
  if (wild(m)) now = ['play', 'over'].includes(m.stage) ? 'red' : null; const s = now === 'dawn' ? '' : now ?? '', el = $('#omen'), n = m?.game?.moon ? m.game.moon.end - m.game.turns : 0;
  if (s || root.dataset.sky) root.dataset.sky = s; bars(); moonlight(s === 'red'); stage?.night(s === 'red' ? 1 : s === 'rising' ? 0.45 : 0);
  const say = wild(m) ? '' : s === 'rising' ? 'A Blood Moon is rising. After this turn, stars aren’t safe.' : s ? `Blood Moon: stars aren’t safe. ${n < 2 ? 'Last turn' : `${n} turns left`}` : ''; el.hidden = !say; if (el.textContent !== say) el.textContent = say;
}
const partner = (m, s) => { const mine = mySeats(m); return !!m.game?.rules.teams && mine.length === 1 && (mine[0] + 2) % 4 === s; };
const tellOf = (m, ev) => {
  const who = (s) => (isMe(m, s) ? 'You' : m.seats[s].name), last = ev.findLast((e) => ['hit', 'done', 'three', 'stuck'].includes(e.is)), r = ev.find((e) => e.is === 'roll');
  if (last?.is === 'hit') return `${who(last.seat)} sent ${isMe(m, last.whose) ? 'you' : m.seats[last.whose].name} back`;
  if (last?.is === 'three') return `Three sixes in a row, so ${isMe(m, last.seat) ? 'your' : `${who(last.seat)}’s`} turn is lost`;
  if (last?.is === 'stuck') return `${who(last.seat)} rolled ${last.v} and can’t move`;
  if (ev.some((e) => e.is === 'gem')) return `${who(ev.find((e) => e.is === 'gem').seat)} picked up a gem`;
  return r ? `${who(r.seat)} rolled ${r.v}` : note;
};
const isMe = (m, s) => (m.mine ? m.mine.length === 1 && m.mine[0] === s : m.me === s);
async function act(m, e) {
  if (e.is === 'roll') { tint(m, e.seat); face(e.v, true); play('shake', { vol: 0.7 }); play('roll', { late: 0.24 }); await Promise.all([stage?.shown && stage.throwDie(e.v), nap(board.still.matches ? 250 : 880)]); note = tellOf(m, [e]); $('#turn').textContent = note; $('#hint').textContent = ''; }
  if (e.is === 'move') await board.walk(e.seat, e.p, e.from, e.to, () => play('step')).then(() => e.to === rules.HOME && m.game.phase !== 'over' && meme('yippee'));
  if (e.is === 'hit') {
    play('hit'); meme(e.big || e.moon ? 'fah' : 'vine-boom'); if (isMe(m, e.whose)) navigator.vibrate?.(80); await board.back(e.whose, e.p); }
  if (e.is === 'gem') { board.gem(null); play('coin', { vol: isMe(m, e.seat) ? 1 : 0.4 }); note = tellOf(m, [e]); $('#hint').textContent = note; await nap(450); }
  if (e.is === 'moon') { heaven(m, e.now); play(e.now === 'dawn' ? 'bell' : 'thunder', { vol: e.now === 'rising' ? 0.6 : 1 }); await nap(1800); }
  if (e.is === 'three') meme('bruh'); if (e.is === 'stuck' && isMe(m, e.seat)) oops();
  if (e.is === 'three' || e.is === 'stuck' || e.is === 'hit') { note = tellOf(m, [e]); $('#hint').textContent = e.is === 'stuck' ? 'No piece can move' : e.is === 'three' ? 'Three sixes in a row, so the turn is lost' : note; if (e.is !== 'hit') await nap(900); }
}
// A capture close to home isn't shown on the flat board: the board itself stands up for it.
async function scene(m, e) {
  const hits = m.ev.filter((h) => h.is === 'hit'), big = hits.find((h) => h.big) ?? hits.find((h) => h.moon); if (!big || !camOn() || box.open) return false;
  const spot = (s, at, p) => board.spot(hue(m, s), at, p), who = (s, end) => (isMe(m, s) ? end : m.seats[s].name), path = []; for (let k = e.from; k <= e.to; k++) path.push(spot(e.seat, k, e.p));
  const cover = () => board.quietly(() => { board.put(e.seat, e.p, e.to); hits.forEach((h) => board.put(h.whose, h.p, -1)); });
  m.filmed = await killing(who(big.seat, 'You'), who(big.whose, 'you'), { hero: `${e.seat}.${e.p}`, path, taken: [big, ...hits.filter((h) => h !== big)].map((h) => ({ key: `${h.whose}.${h.p}`, home: spot(h.whose, -1, h.p) })) }, m.seats[big.seat].wear?.cam ?? 'shatter', rules.HOME - big.from, cover, big.moon && (rules.SAFE.has(rules.square(hue(m, big.whose), big.from)) ? 'Stars aren’t safe tonight' : big.big ? undefined : 'Caught under the Blood Moon'));
  if (m.filmed) { cover(); note = tellOf(m, [big]); $('#hint').textContent = note; } return m.filmed;
}
const tint = (m, s) => { $('#die').className = `c${hue(m, s)}`; $('#die').dataset.skin = m.seats[s].wear?.die ?? 'glass'; stage?.dieLook(m.seats[s].wear?.die ?? 'glass', hue(m, s)); };
// The real button lies over the 3D die.
const overDie = () => { if (!stage?.shown || !stage.playing) return; const [x, y, w] = stage.dieSpot(), d = $('#die').style; d.left = `${x}px`; d.top = `${y}px`; d.width = d.height = `${w}px`; };

// ---------- the page ----------
const board = new Board($('#board'), (s, p) => { if (wild(now)) return choose(p); if (now?.stage === 'play' && myTurn(now) && rules.mover(now.game) === s) { table.send({ t: 'move', p }); board.show(now.game); } });
let clock;
function paint(m) {
  clearInterval(clock);
  const play = m.stage === 'play' || m.stage === 'over';
  $('#play').hidden = $('#dock').hidden = !play; $('#talk').hidden = $('#showtalk').hidden = !!m.mine; tasks(m);
  heaven(m, play && m.stage === 'play' && !wild(m) ? rules.moon(m.game) : null);
  if (!play) return lobby(m);
  const g = m.game, mine = myTurn(m) && !jobs && !table.lost, over = m.stage === 'over', name = m.seats[g.turn].name, solo = m.mine?.length > 1;
  body.className = 'game'; tint(m, g.turn); board.show(g, mine && g.phase === 'move' ? (wild(m) ? g.at[g.turn].flatMap((a, p) => (a < 0 ? [] : [p])) : rules.options(g)) : [], mine);
  $('#match').hidden = !wild(m); if (wild(m)) { chosen = null; aims(m, mine); board.score(g.score.map((n, s) => ({ n, hot: g.spree[s] >= mercy.HOT }))); }
  document.querySelectorAll('.names > span').forEach((el) => el.classList.toggle('dark', hue(m, +el.dataset.seat) === 2));
  const roll = mine && g.phase === 'roll'; $('#die').classList.toggle('can', roll); $('#die').disabled = !roll;
  $('#turn').textContent = table.lost ? 'Reconnecting…' : over ? winner(m) : mine || isMe(m, g.turn) ? (solo ? `${name}, ${g.phase === 'roll' ? 'roll the dice' : 'pick a piece'}` : g.phase === 'roll' ? 'Tap the dice' : 'Pick a piece') : `${name}’s turn`;
  $('#hint').textContent = over ? '' : wild(m) ? (mine && g.phase === 'move' ? prompt(m) : note) : g.phase === 'roll' && g.sixes && !note.startsWith('Three') ? `${note}, and rolls again`.replace(/^You rolled (.*), and rolls/, 'You rolled $1, and roll') : note || (mine ? 'Six brings a piece out' : '');
  if (!over && rules.mover(g) !== g.turn && g.phase === 'move' && mine) $('#hint').textContent = `Your pieces are home, so you move ${m.seats[rules.mover(g)].name}’s`;
  document.title = `${mine ? 'Your turn · ' : ''}Fair Ludo`;
  const p = $('#proof'), local = !!m.mine; p.hidden = !m.rolls.length; p.classList.toggle('bad', !proof.ok);
  p.innerHTML = !proof.ok ? 'A roll didn’t check out. See why' : local ? `${secs(m.rolls.length)} so far` : `${tick}${secs(m.rolls.length)} checked`; frame(); overDie();
  const c = $('#clock'); c.hidden = true;
  if (wild(m)) { if (!over && !table.lost && !local && m.seats[g.turn].on && !m.seats[g.turn].bot) fuse(m.got + m.left); } else if (!local && !over && !table.lost && m.left && m.seats[g.turn].on && !m.seats[g.turn].bot) {
    const end = (m.at ??= Date.now() + m.left), step = () => { const left = end - Date.now(); c.hidden = left > 12e3; $('i', c).style.transform = `scaleX(${Math.max(0, left / 12e3)})`; }; step(); clock = setInterval(step, 200);
  }
  earn(m);
  if (over && !m.shown) { m.shown = true; finish(m); }
}
const winner = (m) => { if (wild(m)) { const w = mercy.winners(m.game).map((s) => (isMe(m, s) ? 'You' : m.seats[s].name)); return w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)} share the win` : `${w[0]} ${w[0] === 'You' ? 'win' : 'wins'}`; } const g = m.game, s = g.done[0], mine = mySeats(m); if (!g.rules.teams) return isMe(m, s) ? 'You win' : `${m.seats[s].name} wins`; return mine.length === 1 ? (rules.won(g, mine[0]) ? 'Your team wins' : 'The other team wins') : `${m.seats[s].name} and ${m.seats[(s + 2) % 4].name} win`; };
function tasks(m) {
  const mine = mySeats(m), el = $('#tasks'); el.hidden = $('#showtasks').hidden = !m.game?.tally || mine.length !== 1; if (el.hidden) return;
  const t = m.game.tally[mine[0]], left = m.game.tasks[mine[0]].filter((k) => t[rules.TASKS[k][1]] < rules.TASKS[k][2]).length; $('#showtasks span').textContent = left ? `${left} to do` : 'All done'; el.innerHTML = `<h3>Your tasks</h3><ul>${m.game.tasks[mine[0]].map((k) => { const [text, key, n, gems] = rules.TASKS[k], got = Math.min(n, t[key]); return `<li class="${got === n ? 'done' : ''}">${got === n ? tick : `<b>${got}/${n}</b>`}<span>${text}</span><small>${GEM}${gems}</small></li>`; }).join('')}</ul>`;
}

// ---------- chat and reactions ----------
let chats = []; const muted = new Set(keep.get('muted') ?? []), quietNow = (no) => muted.has(`${table?.code}.${no}`), seatNo = (no) => now?.seats?.findIndex((s) => s.no === no) ?? -1;
function chatter(m) {
  if (m.t === 'chats') { chats = m.all; faces(); return log(); }
  if (m.t === 'slow') return toast('That’s a lot at once. Wait a few seconds.');
  if (quietNow(m.no)) return;
  if (m.t === 'chat') { chats = [...chats.slice(-39), m]; log(); }
  const s = seatNo(m.no); if (!(m.t === 'react' && cheer(m.face)) && s !== now?.me) play(m.t === 'chat' ? 'bell' : 'click', { vol: 0.5 }); if (m.t === 'chat' && s !== now?.me && !root.dataset.panel) $('#showtalk').classList.add('new'); bubble(m.no, s, m.text ?? m.face, m.t === 'react');
}
function bubble(no, s, text, big) { // pops up over that player's corner
  const at = document.querySelector(body.className === 'game' ? `.names [data-seat="${s}"]` : `.seats [data-no="${no}"]`)?.getBoundingClientRect(); if (!at || box.open) return;
  document.querySelector(`.bubble[data-of="${no}"]`)?.remove(); const el = document.createElement('div'); el.className = big ? 'bubble face' : 'bubble'; el.dataset.of = no; el.textContent = text; el.ariaHidden = true; body.append(el);
  const w = el.offsetWidth, x = Math.min(innerWidth - w - 8, Math.max(8, at.x + at.width / 2 - w / 2)); el.style.left = `${x}px`; el.style.top = `${Math.max(8, at.y + scrollY - el.offsetHeight - 6)}px`; setTimeout(() => el.remove(), big ? 2200 : 4500);
}
const log = () => { const el = $('#log'); el.innerHTML = chats.length ? chats.filter((c) => !quietNow(c.no)).map((c) => { const s = seatNo(c.no); return `<li><button type="button" data-mute="${+c.no}" title="Mute">${s >= 0 ? `<i class="c${hue(now, s)}"></i>` : ''}${esc(c.name)}</button> <span dir="auto">${esc(c.text)}</span></li>`; }).join('') : '<li class="note">No messages yet. Tap someone’s name here to mute them.</li>'; el.scrollTop = el.scrollHeight; };
const faces = () => { $('#faces').innerHTML = Object.keys(REACTIONS).filter((k) => owns('talk', k)).flatMap((k) => REACTIONS[k]).map((f) => `<button type="button" data-face="${f}" aria-label="Send ${f}">${f}</button>`).join(''); };

function home(why = '') {
  delete root.dataset.panel;   table?.close(); table = null; now = null; shape = ''; note = ''; clearInterval(clock); document.title = 'Fair Ludo: play Ludo online with friends, no ads';
  heaven(); body.className = 'home'; $('#play').hidden = $('#dock').hidden = $('#talk').hidden = $('#tasks').hidden = true; let saved = keep.get('here'); if (saved && !saved.game?.tally && !wild(saved)) saved = keep.drop('here');
  $('#side').innerHTML = `<div class="brand"><h1>Fair Ludo</h1><p class="sub">Free, no ads, and dice you can check</p></div>${why ? `<p class="error" role="alert">${esc(why)}</p>` : ''}
    <div class="ways"><button type="button" class="main" data-go="new">Play with friends</button><div class="two"><button type="button" data-go="one">On one phone</button><button type="button" data-go="bot">Vs computer</button></div>${saved ? '<button type="button" class="quiet" data-go="back">Carry on with your last game</button>' : ''}</div>
    <form id="enter"><input id="code" aria-label="Room code" maxlength="60" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Room code"><button>Join</button></form><p class="error" id="wrong" role="alert" hidden></p>${tiles()}`;
  const g = rules.start(4); g.at = [[4, 23, -1, -1], [10, 56, -1, 53], [17, -1, -1, 0], [30, 8, -1, 52]]; board.setup(g.colours, 3, 4, []); g.turn = -1; board.show(g); frame();
}
const HOUSE = [['gate', 'No way home without a capture'], ['blocks', 'Two pieces together can’t be captured'], ['one', 'A 1 also brings a piece out'], ['three', 'Three sixes in a row lose the turn'], ['bonus', 'A capture gives another roll'], ['moon', 'A Blood Moon rises once a game']];
const modes = (teams) => `<div class="pick" role="group" aria-label="Who against who">${[[false, 'Everyone alone'], [true, 'Teams, 2 vs 2']].map(([v, n]) => `<button type="button" data-rule="teams" data-on="${v}" aria-pressed="${teams === v}">${n}</button>`).join('')}</div>`;
const odd = (r) => HOUSE.filter(([k]) => r[k] !== rules.USUAL[k]);
let houseOpen = false;
const house = (r, mine) => (mine ? `<details class="house" ${houseOpen ? 'open' : ''}><summary>House rules <small>${odd(r).length ? `${odd(r).length} changed` : 'the usual ones'}</small></summary>${HOUSE.map(([k, n]) => `<button type="button" role="switch" data-rule="${k}" data-on="${!r[k]}" aria-checked="${r[k]}"><span>${n}</span><i></i></button>`).join('')}</details>` : odd(r).length ? `<p class="note"><b>House rules:</b> ${odd(r).map(([k, n]) => (r[k] ? n : { three: 'Three sixes in a row are fine', bonus: 'A capture gives no extra roll', moon: 'No Blood Moon' }[k])).join('. ')}.</p>` : '');
const kinds = (mode) => `<div class="pick kinds" role="group" aria-label="Which game">${[['classic', 'Classic'], ['mercy', 'No Mercy']].map(([k, n]) => `<button type="button" data-mode="${k}" aria-pressed="${mode === k}">${n}</button>`).join('')}</div>`;
const MERCY = '<p class="note">Five minutes, and the most kills win. No square is safe, you move forwards or backwards, and you have five seconds a turn.</p>';
function setup(bot) { // how many play on this phone
  const s = setup.s ??= { players: 2, pieces: 4, rules: rules.tidy(), mode: 'classic' }, fierce = s.mode === 'mercy'; body.className = 'lobby'; frame();
  const pick = (key, all) => `<div class="pick" role="group">${all.map(([v, n]) => `<button type="button" data-set="${key}" data-v="${v}" aria-pressed="${s[key] === v}">${n}</button>`).join('')}</div>`;
  $('#side').innerHTML = `<h2>${bot ? 'Play the computer' : 'Play on one phone'}</h2><p class="sub">${bot ? 'Works without internet.' : 'Pass the phone around, or put it in the middle. Works without internet.'}</p>
    ${kinds(s.mode)}${fierce ? `${MERCY}${bot ? '' : `<label>How many of you?</label>${pick('players', [[2, '2'], [3, '3'], [4, '4']])}`}<p class="note">Computers take the empty seats.</p>` : `<label>Who against who?</label>${modes(s.rules.teams)}${s.rules.teams ? `<p class="note">${bot ? 'You and a computer against two computers.' : 'Red and yellow against green and blue.'}</p>` : ''}${s.rules.teams ? '' : `<label>${bot ? 'How many computers?' : 'How many of you?'}</label>${pick('players', bot ? [[2, '1'], [3, '2'], [4, '3']] : [[2, '2'], [3, '3'], [4, '4']])}`}<label>How long?</label>${pick('pieces', [[4, 'Full game'], [2, 'Quick, 2 pieces each']])}${house(s.rules, true)}`}
    <div class="acts"><button type="button" class="main" data-go="start">Start</button><button type="button" class="quiet" data-go="home">Back</button></div>`; setup.bot = bot;
}
const link = () => `${location.origin}/#${table.code}`;
function ask(code) { // someone opened a link
  body.className = 'lobby'; $('#play').hidden = $('#dock').hidden = $('#talk').hidden = $('#tasks').hidden = true; frame();
  $('#side').innerHTML = `<h2>${code ? 'You’re invited to play Ludo' : 'Play with friends'}</h2><form id="me" data-code="${esc(code ?? '')}"><input id="who" aria-label="Your name" maxlength="16" autocomplete="given-name" placeholder="Your name" value="${esc(keep.get('name') ?? '')}"><button class="main">${code ? 'Join' : 'Next'}</button></form><p class="note">Your friends will see this name.</p><p class="error" id="wrong" role="alert" hidden></p>`;
  $('#who').focus();
}
function lobby(m) {
  body.className = 'lobby'; frame(); const host = m.host, me = m.seats[m.me], can = m.seats.length > 1 && m.seats.every((s) => s.ready || !s.on), boss = m.seats.find((s) => !s.bot && s.on)?.name;
  document.title = 'Fair Ludo';
  if (m.stage === 'deal') { $('#side').innerHTML = '<h2>Making the dice fair…</h2><p class="sub">Every phone is adding its own secret, so nobody can choose the rolls.</p>'; return; }
  const act = document.activeElement?.dataset, same = act && (act.go ? `[data-go="${act.go}"]` : act.mode ? `[data-mode="${act.mode}"]` : act.rule ? `[data-rule="${act.rule}"]${act.rule === 'teams' ? `[data-on="${act.on}"]` : ''}` : ''), fierce = wild(m), t = m.rules.teams && !fierce, bots = m.seats.filter((s) => s.bot).length;
  const row = (s, i) => `<li data-no="${s.no}"><i class="c${hue(m, i)}"></i><span>${esc(s.name)}${i === m.me ? ' <small>(you)</small>' : s.on ? '' : ' <small>(not here right now)</small>'}</span>${host && i !== m.me && !((t || fierce && mercy.HOUSE.fill) && s.bot) ? `<button type="button" class="quiet" data-out="${i}" aria-label="Remove ${esc(s.name)}">Remove</button>` : ''}</li>`;
  $('#side').innerHTML = `<h2>${m.me < 0 ? 'This room is full' : m.seats.length - bots < 2 ? 'Send this to your friends' : 'Who’s playing'}</h2>
    ${m.me < 0 ? '<p class="sub">You can stay and watch.</p>' : `<div class="link"><b aria-label="Room code ${table.code.split('').join(' ')}">${table.code}</b><button type="button" class="${m.seats.length < 2 ? 'main' : ''}" data-go="share">Share link</button></div>`}
    ${host ? kinds(m.mode) : fierce ? '<h3>No Mercy</h3>' : ''}${fierce ? MERCY : host ? modes(t) : ''}
    ${t ? `<ul class="seats teams">${[[0, 2], [1, 3]].map((pair, n) => `<li class="team">Team ${n + 1}</li>${pair.map((i) => row(m.seats[i], i)).join('')}`).join('')}</ul><p class="note">${bots ? 'Friends who join take over from the computers.' : ''}${host ? ' <button type="button" class="text" data-go="mix">Mix the teams</button>' : ''}</p>`
    : `<ul class="seats">${m.seats.map(row).join('')}${m.seats.length < 4 ? `<li class="free"><i></i><span>Free seat</span>${host ? '<button type="button" data-go="addbot">Add computer</button>' : ''}</li>` : ''}</ul>`}
    ${fierce && bots ? '<p class="note">Friends who join take over from the computers.</p>' : ''}${host && !fierce ? `<div class="pick" role="group" aria-label="How long">${[[4, 'Full game'], [2, 'Quick, 2 pieces each']].map(([v, n]) => `<button type="button" data-pieces="${v}" aria-pressed="${m.pieces === v}">${n}</button>`).join('')}</div>` : ''}${fierce ? '' : house(m.rules, host)}
    <div class="acts">${host ? `<button type="button" class="main" data-go="begin" ${can ? '' : 'disabled'}>${m.seats.length < 2 ? 'Waiting for a friend' : 'Start the game'}</button>` : me ? `<p class="sub">${table.lost ? 'Reconnecting…' : `${esc(boss ?? 'The first player')} starts the game.`}</p>` : ''}<button type="button" class="quiet" data-go="leave">Leave</button></div>`;
  if (same) $(same)?.focus(); if (m.me < 0) $('#talk').hidden = true; log();
}
const lost = () => { history.replaceState(null, '', '/'); home('That room doesn’t exist any more. Rooms close after a day with nobody in them.'); };

// ---------- boxes ----------
const box = $('#box'), open = (html, acts = '<button type="button" class="main" data-shut>Close</button>') => { box.innerHTML = `${html}<div class="acts">${acts}</div>`; if (!box.open) box.showModal(); box.scrollTop = 0; };
async function finish(m) {
  if (wild(m)) return tally(m);
  if (m.game.moon && rules.moon(m.game)) await nap(1500); const g = m.game, t = g.rules.teams, top = t ? g.done.slice(0, 2) : g.done.slice(0, 1), look = (s) => ({ colour: hue(m, s), skin: m.seats[s].wear?.piece, dance: m.seats[s].wear?.dance }); if (now !== m) return; root.dataset.panel = ''; delete root.dataset.panel;
  await nap(600); if (now !== m) return; const lost = !top.some((s) => isMe(m, s)) && g.done.some((s) => isMe(m, s)), sound = lost ? 'price-is-right-fail' : 'anime-wow'; if (!camOn() || document.hidden || !await dancing(top.map(look), winner(m), sound)) { meme(sound); play('clap'); } if (now !== m) return;
  const got = purse.paid[m.fair?.tip ?? m.key]?.n;
  open(`<h2 id="boxtitle">${esc(winner(m))}</h2><ol class="places">${g.done.map((s, i) => `<li><i class="c${hue(m, s)}"></i>${esc(m.seats[s].name)}<small>${t ? (i < 2 ? 'Winner' : '') : ['First', 'Second', 'Third', 'Fourth'][i]}</small></li>`).join('')}</ol>${got ? `<p class="got">${GEM}You earned ${got} gems in this game</p>` : ''}${m.mine ? '' : `<p class="note">${proof.ok ? `This device checked all ${m.rolls.length} rolls. Every one was honest.` : esc(proof.why)}</p>`}`, `${m.me >= 0 ? '<button type="button" class="main" data-again>Play again</button>' : ''}<button type="button" data-dice>See the dice</button><button type="button" class="quiet" data-leave>Leave</button>`);
}
// ---------- No Mercy ----------
// The game clock. The server or this device decides when it's over; this only shows it.
const watch = { left: 0, at: 0, was: '' }, leftNow = () => Math.max(0, watch.left - Math.max(0, Date.now() - watch.at)), freeze = (ms) => { watch.left = leftNow(); watch.at = Date.now() + ms; };
const wound = (m) => { if (m.stage === 'play') { watch.left = m.clock ?? m.game.clock; watch.at = m.got; } else watch.left = 0; if (!wound.on) wound.on = setInterval(ticking, 200); };
const mmss = (ms) => `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, '0')}`;
function ticking() {
  if (!wild(now)) { clearInterval(wound.on); wound.on = 0; return; } const ms = leftNow(), next = [60e3, 40e3, 20e3].find((t) => ms > t), text = mmss(ms), edge = now.stage !== 'play' || !next || ms > 90e3 ? '' : `Edge falls in ${Math.ceil((ms - next) / 1000)}`; if (watch.was === text + edge) return; watch.was = text + edge;
  $('#match b').textContent = text; $('#match span').textContent = edge; $('#match').classList.toggle('last', ms <= 60e3);
}
// The five seconds for this turn.
function fuse(end) { clearInterval(clock); const c = $('#clock'), step = () => { c.hidden = false; $('i', c).style.transform = `scaleX(${Math.min(1, Math.max(0, (end - Date.now()) / mercy.TURN))})`; }; step(); clock = setInterval(step, 100); }
let hush; const shout = (text, how = '') => { const el = $('#shout'); clearTimeout(hush); el.className = ''; el.offsetWidth; el.textContent = text; el.className = `on ${how}`; hush = setTimeout(() => { el.className = ''; el.textContent = ''; }, 1300); };
// Picking a move: tap whoever you can kill, or one of your pieces and then where it goes.
let chosen = null; const hint = (m) => (mercy.options(m.game).some((o) => o.hits.length) ? 'Tap a red ring to kill' : 'Tap your piece, then a square'), prompt = (m) => (chosen === null ? hint(m) : 'Tap where it goes');
function aims(m, mine) {
  const g = m.game; if (!mine || g.phase !== 'move') return board.aim([]); const seen = new Set(), send = (o) => { board.aim([]); board.show(g); table.send({ t: 'move', p: o.p, d: o.d }); };
  board.aim(mercy.options(g).filter((o) => (chosen === null ? o.hits.length : o.p === chosen)).flatMap((o) => { if (seen.has(o.to)) return []; seen.add(o.to); return [{ s: g.turn, at: o.to, kill: o.hits.length > 0, label: o.hits.length ? `Kill ${o.hits.map(([e]) => m.seats[e].name).join(' and ')}` : `Move ${o.d > 0 ? 'forwards' : 'backwards'} ${g.die}`, go: () => send(o) }]; }));
}
function choose(p) { if (now.stage !== 'play' || !myTurn(now) || jobs || now.game.phase !== 'move') return; chosen = chosen === p ? null : p; play('click'); aims(now, true); $('#hint').textContent = prompt(now); }
const ups = (m, s) => (isMe(m, s) ? 'You' : m.seats[s].name), downs = (m, s) => (isMe(m, s) ? 'you' : m.seats[s].name);
// The fourth kill in a row.
const bloody = () => keep.get('blood') ?? true, cutting = (m, e, hits, cover, first = '') => { const spot = (s, at, p) => board.spot(hue(m, s), at, p); return film(() => stage.katana({ hero: `${e.seat}.${e.p}`, path: e.path.map((a) => spot(e.seat, a, e.p)), taken: hits.map((h) => ({ key: `${h.whose}.${h.p}` })), blood: bloody() }), [first || 'No Mercy', ''], { cover, kind: 'cut', bang: () => { play('stone-hit', { vol: 0.5 }); } }); };
async function brawl(m) {
  const { ev } = m, hits = ev.filter((e) => e.is === 'hit'), backs = ev.filter((e) => e.is === 'back'), cut = hits.find((e) => e.cut); let filmed = false; board.aim([]);
  for (const e of ev) {
    if (e.is === 'go') { freeze(mercy.READY); paintQuiet(m); shout('No Mercy', 'big'); play('thunder'); await nap(1500); shout('Go'); await nap(1100); }
    if (e.is === 'roll') await act(m, e);
    if (e.is === 'move' && cut) { freeze(mercy.CUT); note = `${ups(m, cut.seat)} killed ${[...new Set(hits.map((h) => downs(m, h.whose)))].join(' and ')}`; const cover = () => board.quietly(() => { board.put(e.seat, e.p, e.to); hits.forEach((h) => board.put(h.whose, h.p, -1)); }); if (camOn() && !box.open) filmed = await cutting(m, e, hits, cover); if (filmed) { cover(); board.score(m.game.score.map((k, s) => ({ n: k, hot: m.game.spree[s] >= mercy.HOT }))); $('#hint').textContent = note; } if (table.thaw) { table.thaw(); watch.at = Math.min(watch.at, Date.now()); } if (filmed) continue; }
    if (e.is === 'move') await board.run(e.seat, e.p, e.path, mercy.HOP, () => play('step'));
    if (e.is === 'hit' && e === hits[0] && !filmed) {
      play('hit'); meme('vine-boom'); if (hits.some((h) => isMe(m, h.whose))) navigator.vibrate?.(80); const n = hits.at(-1).n, two = hits.some((h) => h.worth > 1); note = `${ups(m, e.seat)} killed ${[...new Set(hits.map((h) => downs(m, h.whose)))].join(' and ')}${two ? ', worth double' : ''}`; $('#hint').textContent = note; if (n > 1) shout(mercy.spree(n), `c${hue(m, e.seat)}`);
      board.score(m.game.score.map((k, s) => ({ n: k, hot: m.game.spree[s] >= mercy.HOT }))); await Promise.all(hits.map((h) => board.change('slay', h.whose, h.p, -1)));
    }
    if (e.is === 'stuck') { note = `${ups(m, e.seat)} can’t move`; $('#hint').textContent = note; await nap(700); }
    if (e.is === 'crumble') { shout('The edge falls'); play('stone-roll-1', { rate: 0.7, vol: 1 }); await Promise.all([board.fall(e.gone), ...e.fell.map(([s, p]) => board.change('sink', s, p, -1))]); }
    if (e.is === 'back' && e === backs[0]) await Promise.all(backs.map((b) => board.change('rise', b.seat, b.p, b.at)));
    if (e.is === 'end') { shout('Time’s up', 'big'); play('bell'); await nap(1300); }
  }
}
const paintQuiet = (m) => { $('#match').hidden = false; $('#turn').textContent = 'Get ready'; $('#hint').textContent = ''; heaven(m); board.score(m.game.score.map((n) => ({ n, hot: false }))); ticking(); };
// The end: the last kill once more in slow motion, then the winner.
async function tally(m) {
  const g = m.game, l = g.last, top = mercy.winners(g), me = mySeats(m), lost = me.length === 1 && !top.includes(me[0]); await nap(300); if (now !== m) return;
  if (l && camOn() && !document.hidden) {
    const then = { ...g, at: l.at, gone: l.gone, turn: -1, phase: 'over' }, spot = (s, at, p) => board.spot(hue(m, s), at, p), set = (x) => board.quietly(() => { board.fall(x.gone, true); board.show(x); }); set(then);
    if (l.n === 4) await cutting(m, l, l.hits.map(([whose, p]) => ({ whose, p })), () => set(g), 'The final kill'); else await killing(ups(m, l.seat), [...new Set(l.hits.map(([s]) => downs(m, s)))].join(' and '), { hero: `${l.seat}.${l.p}`, path: l.path.map((a) => spot(l.seat, a, l.p)), taken: l.hits.map(([s, p]) => ({ key: `${s}.${p}`, home: spot(s, -1, p) })) }, m.seats[l.seat].wear?.cam ?? 'shatter', 0, () => set(g), 'The final kill'); if (now !== m) return; set(g);
  }
  const sound = lost ? 'price-is-right-fail' : 'anime-wow', look = (s) => ({ colour: hue(m, s), dance: m.seats[s].wear?.dance }); if (!camOn() || document.hidden || !await dancing(top.map(look), winner(m), sound)) { meme(sound); play('clap'); } if (now !== m) return;
  open(`<h2 id="boxtitle">${esc(winner(m))}</h2><ol class="places">${g.done.map((s) => `<li><i class="c${hue(m, s)}"></i>${esc(m.seats[s].name)}<small>${g.score[s]} ${g.score[s] === 1 ? 'kill' : 'kills'}${g.best[s] > 1 ? `, best spree ${g.best[s]}` : ''}</small></li>`).join('')}</ol>${m.mine ? '' : `<p class="note">${proof.ok ? `This device checked all ${m.rolls.length} rolls. Every one was honest.` : esc(proof.why)}</p>`}`, `${m.me >= 0 ? '<button type="button" class="main" data-again>Play again</button>' : ''}<button type="button" data-dice>See the dice</button><button type="button" class="quiet" data-leave>Leave</button>`);
}
// ---------- the shop ----------
const KINDS = { cam: 'Kill cam', die: 'Dice', piece: 'Pieces', dance: 'Dances', talk: 'Reactions' };
const cube = (skin) => `<span class="chip" data-skin="${skin}"><b class="face">${PIPS[5].map((p) => `<i class="n${p}"></i>`).join('')}</b></span>`;
function shop(kind = shop.kind ?? 'cam', say = '') {
  shop.kind = kind; const mine = now ? mySeats(now)[0] : undefined, colour = now?.game && mine !== undefined ? hue(now, mine) : 0;
  const view = { cam: (id) => `<button type="button" data-watch="${id}" aria-label="Watch ${ITEMS.cam[id][0]}">Watch</button>`, dance: (id) => `<button type="button" data-watch="${id}" aria-label="Watch ${ITEMS.dance[id][0]}">Watch</button>`, die: cube, piece: (id) => `<span class="piece c${colour}">${token(colour, id)}</span>`, talk: (id) => `<span class="set">${REACTIONS[id].join('')}</span>` }[kind];
  open(`<div class="top"><h2 id="boxtitle">Gems and looks</h2><b>${GEM}${purse.gems}</b></div><div class="tabs" role="group" aria-label="What to change">${Object.entries(KINDS).map(([k, n]) => `<button type="button" data-kind="${k}" aria-pressed="${k === kind}">${n}</button>`).join('')}</div>
    <ul class="goods">${Object.entries(ITEMS[kind]).map(([id, [name, price]]) => { const has = owns(kind, id), on = kind === 'talk' ? has : purse.wear[kind] === id, short = price - purse.gems; return `<li><span class="view">${view(id)}</span><span>${name}</span>${on ? '<em>In use</em>' : `<button type="button" class="${has ? '' : 'main'}" data-get="${id}" ${!has && short > 0 ? 'disabled' : ''} aria-label="${has ? `Use ${name}` : `Buy ${name} for ${price} gems`}">${has ? 'Use' : `${GEM}${price}`}</button>`}</li>`; }).join('')}</ul>
    <p class="note" role="status">${say || 'Looks never change the dice or the rules. Earn gems from tasks, gems on the board, big captures and finishing games.'}</p>
    <details><summary>Move your gems to another device</summary><p>Your gems and looks are saved only in this browser. This code holds a copy of them.</p><div class="acts"><button type="button" data-copycode>Copy my code</button></div><form id="restore"><input id="paste" aria-label="Paste a code" placeholder="Paste a code" autocomplete="off" spellcheck="false"><button>Use it</button></form></details>`);
}
// ---------- settings ----------
const CREDIT = [['truck', 'Jalandhar'], ['lava', 'Drums of the Deep'], ['island', 'Island Meet and Greet'], ['moon', 'Five Armies']].map(([, n]) => `<li>“${n}” Kevin MacLeod (incompetech.com). Licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">Creative Commons: By Attribution 4.0</a>. Shortened.</li>`).join('');
const settings = () => { const row = (k, on, n, more = '') => `<button type="button" class="switch" role="switch" data-switch="${k}" aria-checked="${on}"><span>${n}${more && `<small>${more}</small>`}</span><i></i></button>`; open(`<h2 id="boxtitle">Settings</h2>${tiles()}<div class="switches">${row('sound', audio.on, 'All sound')}${row('music', audio.music, 'Music')}${row('memes', keep.get('memes') ?? true, 'Meme sounds')}${row('cam', camOn(), 'Kill cam')}${row('blood', bloody(), 'Blood', 'Only in No Mercy')}${strong() ? row('deep', !flat(), '3D board', 'Turn it off to save battery') : ''}</div><details><summary>Credits</summary><ul>${CREDIT}<li>Recordings from bigsoundbank.com and photographed materials from polyhaven.com, both free for everyone (CC0).</li></ul></details>`); };
const flip = { sound() { audio.on = !audio.on; keep.set('sound', audio.on); setSound(); tuneIn(); play('click'); }, music() { audio.music = !audio.music; keep.set('music', audio.music); tuneIn(); }, memes() { keep.set('memes', !(keep.get('memes') ?? true)); }, cam() { keep.set('cam', !camOn()); }, blood() { keep.set('blood', !bloody()); }, deep() { keep.set('flat', !flat()); location.reload(); } };
const codeOf = () => `LUDO-${btoa(JSON.stringify([purse.gems, purse.own, purse.wear])).replace(/=+$/, '')}`;
function restore(text) {
  try {
    const [gems, own, wear] = JSON.parse(atob(text.trim().replace(/^LUDO-/, ''))); if (!Number.isInteger(gems) || gems < 0 || gems > 1e6 || !Array.isArray(own)) throw 0;
    purse.gems = Math.max(purse.gems, gems); purse.own = [...new Set([...purse.own, ...own.filter((x) => typeof x === 'string' && Object.hasOwn(ITEMS[x.split('.')[0]] ?? {}, x.split('.')[1]))])]; const w = dress(wear); for (const k in w) if (owns(k, w[k])) purse.wear[k] = w[k];
    stash(); worn(); shop(shop.kind, 'Done. Your gems and looks are here.');
  } catch { shop(shop.kind, 'That code doesn’t work. Copy the whole code, starting with LUDO.'); }
}
const worn = () => { table?.send({ t: 'wear', wear: { ...purse.wear } }); faces(); };
function get(id) {
  const k = shop.kind, price = ITEMS[k][id][1]; let say = '';
  if (!owns(k, id)) { if (purse.gems < price) return; purse.gems -= price; purse.own.push(`${k}.${id}`); play('coin'); say = `${ITEMS[k][id][0]} is yours.`; }
  if (k in WORN) purse.wear[k] = id; stash(); worn(); shop(k, say);
}
function dice() {
  const m = now, n = m.rolls.length, count = [1, 2, 3, 4, 5, 6].map((v) => [...m.rolls].filter((x) => +x === v).length), top = Math.max(1, ...count);
  const by = m.seats.map((_, s) => [...m.rolls].flatMap((v, i) => (+m.by[i] === s ? [+v] : [])));
  open(`<h2 id="boxtitle">${!proof.ok ? 'A roll didn’t check out' : m.mine ? secs(n) : `${n === 1 ? 'The first roll is' : `All ${n} rolls are`} honest`}</h2>
    <p>${!proof.ok ? `${esc(proof.why)} Stop this game and start a new room.` : m.mine ? 'This device rolls the dice by itself, with its secure random numbers.' : 'This device worked out every roll again and got the same numbers.'}</p>
    <div class="sides" role="img" aria-label="${count.map((c, i) => `${i + 1} came up ${c} times`).join(', ')}">${count.map((c, i) => `<div><small>${c}</small><i data-h="${c / top}"></i><b>${i + 1}</b></div>`).join('')}</div>
    <table><thead><tr><th>Player</th><th>Rolls</th><th>Sixes</th><th>Average</th></tr></thead><tbody>${by.map((x, s) => `<tr><th><i class="c${hue(m, s)}"></i>${esc(m.seats[s].name)}</th><td>${x.length}</td><td>${x.filter((v) => v === 6).length}</td><td>${x.length ? (x.reduce((a, b) => a + b, 0) / x.length).toFixed(1) : '–'}</td></tr>`).join('')}</tbody></table><p class="note">About 1 roll in 6 is a six in the long run. Lucky and unlucky streaks are normal.</p>
    ${m.mine ? '' : `<h3>How can you be sure?</h3><p>Before the game, every phone picked a secret and showed only its fingerprint. The server did the same. Then the phones showed their secrets, and all of them together decide each roll. Changing any number afterwards would break a fingerprint, and your phone would tell you here.</p><p>The server does know the next rolls before you do. It can’t change them.</p>${proof.left ? '<p class="note">Your secret arrived too late for this game, so only the others’ were used.</p>' : ''}`}`,
  `<button type="button" class="main" data-shut>Close</button>${m.mine ? '' : '<button type="button" data-save>Save the record</button>'}`);
  box.querySelectorAll('[data-h]').forEach((el) => { el.style.height = `${el.dataset.h * 3.2}rem`; });
}
const mercyBox = () => open(`<h2 id="boxtitle">How to play No Mercy</h2><ul><li>The game lasts five minutes. The most kills win.</li><li>Roll, then move any piece forwards or backwards. Land on someone to kill them.</li><li>Tap a <b>red ring</b> to make that kill. Or tap your piece, then the square it goes to.</li><li>No square is safe, not even your own start.</li><li>Every kill gives another roll. A six doesn’t.</li><li>You have five seconds a turn. After that, a random piece moves for you.</li><li>Dead pieces come back at the start of your next turn.</li></ul><h3>Sprees</h3><p>Kills in a row make a spree: Double Kill, Massacre, No Mercy. It ends with a turn without a kill, or when you lose a piece. Someone on a spree has a glowing name, and killing them counts double.</p><h3>The last minute</h3><p>The outer squares fall, three times. Pieces standing on them die, and come back on the nearest square still there.</p>`);
const rulesBox = () => wild(now) || (!now && setup.s?.mode === 'mercy' && body.className === 'lobby') ? mercyBox() : open(`<h2 id="boxtitle">How to play</h2><ul><li>Get all your pieces around the board and home before the others.</li><li>Roll a <b>six</b> to bring a piece out. A six also gives you another roll.</li><li>Land on someone else’s piece to send it back to its yard. You get another roll.</li><li>Squares with a <b>star</b>, and the coloured squares where pieces come out, are safe. Nobody can be sent back there.</li><li>You need the exact number to get home. Getting home gives you another roll.</li><li>Three sixes in a row lose the turn.</li><li>If only one move is possible, it’s made for you.</li></ul><h3>The Blood Moon</h3><p>Once a game, at a random time, a red moon rises. You get one turn of warning. Then, for two rounds, pieces on a <b>star</b> can be sent back, every capture gets a kill cam, and gems count double. The coloured starting squares and your last lane stay safe. The dice don’t change.</p><h3>With friends</h3><p>You have 30 seconds for each move. If you run out of time or lose your connection, the computer moves for you until you’re back.</p>${now?.rules && odd(now.rules).length ? `<h3>House rules in this game</h3><ul>${odd(now.rules).map(([k, n]) => `<li>${now.rules[k] ? n : { three: 'Three sixes in a row are fine', bonus: 'A capture gives no extra roll', moon: 'No Blood Moon' }[k]}</li>`).join('')}</ul>${now.rules.gate ? '<p>If all your pieces are waiting in front of the last lane, it opens by itself.</p>' : ''}` : ''}<h3>Teams</h3><p>Partners sit opposite each other and can’t capture each other. When all your pieces are home, your rolls move your partner’s. The first team with all its pieces home wins.</p><h3>Gems</h3><p>Land on a gem to pick it up. Gems only buy looks, so nobody can pay or play their way to better dice.</p>`);
let bye; const toast = (t) => { $('.toast')?.remove(); const el = document.createElement('div'); el.className = 'toast'; el.role = 'status'; el.textContent = t; body.append(el); clearTimeout(bye); bye = setTimeout(() => el.remove(), 3000); };

// ---------- taps ----------
const roll = () => { if (now && myTurn(now) && now.game.phase === 'roll' && !jobs) { $('#die').classList.remove('can'); $('#die').disabled = true; table.send({ t: 'roll' }); } };
const enter = (code) => { history.replaceState(null, '', `/#${code}`); (keep.get('ids') ?? {})[code] ? begin(code) : ask(code); };
const begin = (code, name) => { table?.close(); now = null; note = ''; heaven(); table = new Online(code, name); body.className = 'lobby'; $('#side').innerHTML = '<h2>Opening the room…</h2>'; };
const local = (m, go) => { m.mine.forEach((s) => { m.seats[s].wear = { ...purse.wear }; }); table?.close(); now = null; note = ''; proof = { n: 0, ok: true }; table = new Here(m, go); };
document.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target, err = $('#wrong');
  if (f.id === 'enter') { const c = $('#code').value.trim().toLowerCase().match(/(?:#|^)([a-z2-9]{6})$/)?.[1]; if (c) return enter(c); err.textContent = 'A room code has 6 letters and numbers, like kz4m8q.'; err.hidden = false; return $('#code').focus(); }
  if (f.id === 'chat') { const text = $('#line').value.trim(); if (text) { table.send({ t: 'chat', text }); $('#line').value = ''; } return; }
  if (f.id === 'restore') return restore($('#paste').value);
  const name = $('#who').value.trim(); if (!name) { err.textContent = 'Type a name first.'; err.hidden = false; return $('#who').focus(); }
  keep.set('name', name);
  if (f.dataset.code) return begin(f.dataset.code, name);
  $('button', f).disabled = true;
  try { const r = await fetch('/api/room', { method: 'POST' }); if (!r.ok) throw Error(r.status); const { code } = await r.json(); history.pushState(null, '', `/#${code}`); begin(code, name); } catch { err.textContent = 'Couldn’t reach the server. Check your internet and try again.'; err.hidden = false; $('button', f).disabled = false; }
});
document.addEventListener('click', async (e) => {
  if (e.target === box) return box.close(); if (e.target.closest('#cam') && !e.target.closest('#skip')) return;
  const b = e.target.closest('button, a'); if (!b) return; const d = b.dataset; if (!b.matches('#die, .piece, .aim, #sound')) play('click');
  if (b.id === 'die') roll();
  else if (b.id === 'home') { e.preventDefault(); if (now?.stage === 'play') open('<h2 id="boxtitle">Leave this game?</h2><p>You can come back to it. With friends, the computer plays for you while you’re away.</p>', '<button type="button" class="main" data-shut>Keep playing</button><button type="button" data-leave>Leave</button>'); else leave(); }
  else if (b.id === 'sound') flip.sound();
  else if (b.id === 'looks') settings();
  else if (b.id === 'showtalk' || b.id === 'showtasks') { const p = b.id.slice(4); if (root.dataset.panel === p) delete root.dataset.panel; else root.dataset.panel = p; b.classList.remove('new'); if (root.dataset.panel === 'talk') log(); }
  else if ('close' in d) delete root.dataset.panel;
  else if (d.world) { const inBox = !!b.closest('#box'); if (d.world !== place) visit(d.world); document.querySelectorAll('[data-world][aria-pressed]').forEach((el) => { el.ariaPressed = el.dataset.world === place; }); if (inBox) b.focus(); }
  else if (d.switch) { flip[d.switch](); if (d.switch !== 'deep') { settings(); $(`[data-switch="${d.switch}"]`, box).focus(); } }
  else if (b.id === 'rules') rulesBox();
  else if (b.id === 'proof') dice();
  else if (b.id === 'gems') shop();
  else if (b.id === 'skip') $('#cam').close();
  else if (d.kind) { shop(d.kind); $(`[data-kind="${d.kind}"]`, box).focus(); }
  else if (d.get) get(d.get);
  else if (d.watch) rehearse(shop.kind, d.watch);
  else if ('copycode' in d) { try { await navigator.clipboard.writeText(codeOf()); shop(shop.kind, 'Copied. Paste it here on your other device.'); } catch { $('#paste').value = codeOf(); $('#paste').select(); } }
  else if (d.face) table.send({ t: 'react', face: d.face });
  else if (d.mute) { const no = +d.mute, s = seatNo(no); if (s !== now?.me) open(`<h2 id="boxtitle">Mute ${esc(chats.find((c) => c.no === no)?.name ?? 'them')}?</h2><p>You won’t see their messages or reactions in this room. They won’t be told.</p>`, `<button type="button" class="main" data-hush="${no}">Mute</button><button type="button" class="quiet" data-shut>Cancel</button>`); }
  else if (d.hush) { muted.add(`${table.code}.${d.hush}`); keep.set('muted', [...muted].slice(-50)); box.close(); log(); }
  else if (d.rule) { const on = d.on === 'true'; if (table) table.send({ t: 'rule', rule: d.rule, on }); else { setup.s.rules[d.rule] = on; if (d.rule === 'teams') setup.s.players = on ? 4 : 2; setup(setup.bot); $(`[data-rule="${d.rule}"]${d.rule === 'teams' ? `[data-on="${on}"]` : ''}`)?.focus(); } }
  else if (d.mode) { if (table) table.send({ t: 'mode', mode: d.mode }); else { setup.s.mode = d.mode; setup(setup.bot); $(`[data-mode="${d.mode}"]`)?.focus(); } }
  else if (d.go === 'mix') table.send({ t: 'mix' });
  else if ('shut' in d) box.close();
  else if ('dice' in d) dice();
  else if ('again' in d) { box.close(); note = ''; table.send({ t: 'again' }); }
  else if ('leave' in d) { box.close(); leave(); }
  else if ('save' in d) { const f = now.fair, a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ tip: f.tip, prints: f.prints, secrets: f.secrets, rolls: now.rolls, link: f.link }, null, 2)], { type: 'application/json' })); a.download = `fair-ludo-${table.code}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  else if (d.set) { setup.s[d.set] = +d.v; setup(setup.bot); $(`[data-set="${d.set}"][data-v="${d.v}"]`).focus(); }
  else if (d.pieces) table.send({ t: 'pieces', pieces: +d.pieces });
  else if (d.out) table.send({ t: 'out', seat: +d.out });
  else if (d.go === 'new') ask();
  else if (d.go === 'one' || d.go === 'bot') setup(d.go === 'bot');
  else if (d.go === 'start') { const f = setup.s.mode === 'mercy'; local(Here.fresh(f && setup.bot ? 4 : setup.s.players, setup.bot ? (f ? 3 : setup.s.players - 1) : 0, setup.s.pieces, setup.s.rules, setup.s.mode), f); }
  else if (d.go === 'back') { const m = keep.get('here'); if (m) local(m); }
  else if (d.go === 'home') home();
  else if (d.go === 'leave') { table.send({ t: 'leave' }); leave(); }
  else if (d.go === 'addbot') table.send({ t: 'bot' });
  else if (d.go === 'begin') table.send({ t: 'start' });
  else if (d.go === 'share') { const it = { title: 'Fair Ludo', text: 'Come and play Ludo with me', url: link() }; if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share(it).catch(() => {}); else try { await navigator.clipboard.writeText(link()); toast('Link copied. Send it to your friends.'); } catch { toast(`Send them this: ${link()}`); } }
});
const leave = () => { history.replaceState(null, '', '/'); home(); };
const start = () => { if (box.open) box.close(); const c = location.hash.slice(1).toLowerCase(); if (/^[a-z2-9]{6}$/.test(c)) enter(c); else home(); };
document.addEventListener('toggle', (e) => { if (e.target.matches?.('.house')) houseOpen = e.target.open; }, true);
addEventListener('popstate', start); addEventListener('hashchange', start);
addEventListener('visibilitychange', () => { table?.sleep?.(document.hidden); if (!document.hidden && table?.line && table.line.readyState === 3 && !table.over) table.tries = 0; });
setSound(); stash(); faces(); face(6); start(); visit();
navigator.serviceWorker?.register('/sw.js').catch(() => {});
