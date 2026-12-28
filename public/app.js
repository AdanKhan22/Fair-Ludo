import { Board, NAMES } from './board.js';
import * as rules from './game.js';
import { check, die as work, hex, mix, plain, print, rand } from './fair.js';
import { open as dial } from './line.js';

const $ = (s, el = document) => el.querySelector(s), body = document.body;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const keep = { get(k) { try { return JSON.parse(localStorage[`ludo-${k}`]); } catch { return null; } }, set(k, v) { try { localStorage[`ludo-${k}`] = JSON.stringify(v); } catch { /* storage off */ } }, drop(k) { try { delete localStorage[`ludo-${k}`]; } catch { /* storage off */ } } };
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), secs = (n) => `${n} ${n === 1 ? 'roll' : 'rolls'}`;
const tick = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.500l3.500 3.500L13 4.500"/></svg>';

// ---------- sound: two small knocks, made here ----------
let air, loud = keep.get('sound') !== false;
function knock(f, long = 0.05, vol = 0.12) {
  if (!loud || document.hidden) return;
  try { air ??= new AudioContext(); const o = air.createOscillator(), v = air.createGain(), t = air.currentTime; o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f / 2, t + long); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + long); o.connect(v).connect(air.destination); o.start(); o.stop(t + long); } catch { /* no sound here */ }
}
const rattle = () => [0, 90, 170, 300, 480].forEach((t, i) => setTimeout(knock, t, 900 - i * 90, 0.04));
const setSound = () => { $('#sound').textContent = loud ? 'Sound on' : 'Sound off'; $('#sound').ariaPressed = loud; };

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
const colours = (m) => rules.COLOURS[Math.max(2, m.seats.length)], hue = (m, s) => colours(m)[s];

class Online { // the server keeps the game; this phone checks the dice
  constructor(code, name) {
    this.code = code; this.name = name; const all = keep.get('ids') ?? {};
    this.id = all[code] ?? hex(rand(16)); delete all[code];
    keep.set('ids', Object.fromEntries([...Object.entries(all).slice(-19), [code, this.id]])); this.tries = 0; this.join();
  }
  join() {
    const line = this.line = dial(`/api/room/${this.code}`);
    line.onopen = () => { this.tries = 0; clearInterval(this.beat); this.beat = setInterval(() => line.readyState === 1 && line.send('ping'), 25e3); this.send({ t: 'hello', id: this.id, ...(this.name && { name: this.name }) }); };
    line.onmessage = async (e) => { if (e.data === 'pong' || e.data === 'beat') return; const m = JSON.parse(e.data); if (table !== this) return; if (m.t === 'none') { this.close(); return lost(); } this.lost = false; await this.dice(m); hear(m); };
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
  constructor(m) { this.m = m; setTimeout(() => this.tell([]), 0); }
  static fresh(players, bots, pieces) { const seats = Array.from({ length: players }, (_, s) => ({ name: s >= players - bots ? 'Computer' : bots && players - bots === 1 ? 'You' : NAMES[rules.COLOURS[players][s]], bot: s >= players - bots, on: true })); return { t: 'room', stage: 'play', seats, mine: seats.flatMap((s, i) => (s.bot ? [] : [i])), me: 0, pieces, rolls: '', by: '', game: rules.start(players, pieces, rand(1)[0] % players) }; }
  send(m) {
    const g = this.m.game;
    if (m.t === 'again') { this.m = Here.fresh(g.at.length, this.m.seats.filter((s) => s.bot).length, this.m.pieces); return this.tell([]); }
    if (!this.m.mine.includes(g.turn) || jobs) return;
    this.act(m.t === 'roll' ? null : m.p);
  }
  act(p) {
    const g = this.m.game; let ev;
    if (p === null) { if (g.phase !== 'roll') return; const v = plain(); this.m.rolls += v; this.m.by += g.turn; ev = rules.roll(g, v); } else ev = rules.move(g, p);
    if (g.phase === 'over') this.m.stage = 'over';
    this.tell(ev);
  }
  tell(ev) {
    if (this.over) return;
    if (this.m.stage === 'over') keep.drop('here'); else keep.set('here', this.m);
    hear({ ...structuredClone(this.m), ev });
    if (this.m.stage === 'play' && this.m.seats[this.m.game.turn].bot) busy.then(() => nap(450)).then(() => !this.over && this.act(this.m.game.phase === 'roll' ? null : rules.pick(this.m.game)));
  }
  close() { this.over = true; }
}

// ---------- what happened, shown in order ----------
function hear(m) { jobs++; busy = busy.then(() => show(m)).catch(console.error).finally(() => { jobs--; if (!jobs && now) paint(now); }); }
async function show(m) {
  if (!table || (m.mine ? !(table instanceof Here) : table instanceof Here)) return;
  const was = now; now = m;
  if (m.stage === 'lobby' || m.stage === 'deal') { shape = ''; proof = { n: 0, ok: true }; return paint(m); }
  const names = m.seats.map((s) => s.name), s = JSON.stringify([m.me, names, m.pieces, !!m.mine]);
  if (s !== shape) { shape = s; board.setup(colours(m), m.mine ? 0 : m.me, m.pieces, names); board.show(was?.game?.at.length === m.game.at.length && m.ev.length ? was.game : m.game); }
  if (table.verify) await table.verify(m);
  body.className = 'game';
  if (m.ev.length && jobs < 4 && !document.hidden) for (const e of m.ev) await act(m, e);
  else { face(m.game.die); if (m.ev.length) note = tellOf(m, m.ev); }
  paint(m);
}
let note = '';
const tellOf = (m, ev) => {
  const who = (s) => (isMe(m, s) ? 'You' : m.seats[s].name), last = ev.findLast((e) => ['hit', 'done', 'three', 'stuck'].includes(e.is)), r = ev.find((e) => e.is === 'roll');
  if (last?.is === 'hit') return `${who(last.seat)} sent ${isMe(m, last.whose) ? 'you' : m.seats[last.whose].name} back`;
  if (last?.is === 'three') return `Three sixes in a row, so ${isMe(m, last.seat) ? 'your' : `${who(last.seat)}’s`} turn is lost`;
  if (last?.is === 'stuck') return `${who(last.seat)} rolled ${last.v} and can’t move`;
  return r ? `${who(r.seat)} rolled ${r.v}` : note;
};
const isMe = (m, s) => (m.mine ? m.mine.length === 1 && m.mine[0] === s : m.me === s);
async function act(m, e) {
  if (e.is === 'roll') { tint(hue(m, e.seat)); $('#die').classList.remove('can'); face(e.v, true); rattle(); await nap(board.still.matches ? 250 : 880); note = tellOf(m, [e]); $('#turn').textContent = note; $('#hint').textContent = ''; }
  if (e.is === 'move') await board.walk(e.seat, e.p, e.from, e.to, () => knock(420, 0.035, 0.07));
  if (e.is === 'hit') { knock(160, 0.2, 0.2); if (isMe(m, e.whose)) navigator.vibrate?.(80); await board.back(e.whose, e.p); }
  if (e.is === 'three' || e.is === 'stuck' || e.is === 'hit') { note = tellOf(m, [e]); $('#hint').textContent = e.is === 'stuck' ? 'No piece can move' : e.is === 'three' ? 'Three sixes in a row, so the turn is lost' : note; if (e.is !== 'hit') await nap(900); }
}
const tint = (c) => { $('#die').className = `c${c}`; };

// ---------- the page ----------
const board = new Board($('#board'), (s, p) => { if (now?.stage === 'play' && myTurn(now) && now.game.turn === s) { table.send({ t: 'move', p }); board.show(now.game); } });
let clock;
function paint(m) {
  clearInterval(clock);
  const play = m.stage === 'play' || m.stage === 'over';
  $('#play').hidden = !play;
  if (!play) return lobby(m);
  const g = m.game, mine = myTurn(m) && !jobs && !table.lost, over = m.stage === 'over', name = m.seats[g.turn].name, solo = m.mine?.length > 1;
  body.className = 'game'; tint(hue(m, g.turn)); board.show(g, mine && g.phase === 'move' ? rules.options(g) : [], mine);
  document.querySelectorAll('.names span').forEach((el) => el.classList.toggle('dark', hue(m, +el.dataset.seat) === 2));
  const roll = mine && g.phase === 'roll'; $('#die').classList.toggle('can', roll); $('#die').disabled = !roll;
  $('#turn').textContent = table.lost ? 'Reconnecting…' : over ? `${isMe(m, g.done[0]) ? 'You win' : `${m.seats[g.done[0]].name} wins`}` : mine || isMe(m, g.turn) ? (solo ? `${name}, ${g.phase === 'roll' ? 'roll the dice' : 'pick a piece'}` : g.phase === 'roll' ? 'Tap the dice' : 'Pick a piece') : `${name}’s turn`;
  $('#hint').textContent = over ? '' : g.phase === 'roll' && g.sixes && !note.startsWith('Three') ? `${note}, and rolls again`.replace(/^You rolled (.*), and rolls/, 'You rolled $1, and roll') : note || (mine ? 'Six brings a piece out' : '');
  document.title = `${mine ? 'Your turn · ' : ''}Fair Ludo`;
  const p = $('#proof'), local = !!m.mine; p.hidden = !m.rolls.length; p.classList.toggle('bad', !proof.ok);
  p.innerHTML = !proof.ok ? 'A roll didn’t check out. See why' : local ? `${secs(m.rolls.length)} so far` : `${tick}${m.rolls.length === 1 ? 'The first roll' : `All ${m.rolls.length} rolls`} checked on this device`;
  const c = $('#clock'); c.hidden = true;
  if (!local && !over && !table.lost && m.left && m.seats[g.turn].on && !m.seats[g.turn].bot) {
    const end = (m.at ??= Date.now() + m.left), step = () => { const left = end - Date.now(); c.hidden = left > 12e3; $('i', c).style.transform = `scaleX(${Math.max(0, left / 12e3)})`; }; step(); clock = setInterval(step, 200);
  }
  if (over && !m.shown) { m.shown = true; finish(m); }
}

function home(why = '') {
  table?.close(); table = null; now = null; shape = ''; note = ''; clearInterval(clock); document.title = 'Fair Ludo: play Ludo online with friends, no ads';
  body.className = 'home'; $('#play').hidden = true; const saved = keep.get('here');
  $('#side').innerHTML = `<h1>Ludo with dice you can check</h1><p class="sub">Send a link and play with friends on any phone. No ads and no account.</p>${why ? `<p class="error" role="alert">${esc(why)}</p>` : ''}
    <div class="ways"><button type="button" class="main" data-go="new">Play with friends</button><div class="two"><button type="button" data-go="one">On one phone</button><button type="button" data-go="bot">Vs computer</button></div>${saved ? '<button type="button" class="quiet" data-go="back">Carry on with your last game</button>' : ''}</div>
    <label for="code">Have a room code?</label><form id="enter"><input id="code" maxlength="60" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="6 letters and numbers"><button>Join</button></form><p class="error" id="wrong" role="alert" hidden></p>`;
  const g = rules.start(4); g.at = [[4, 23, -1, -1], [10, 56, -1, 53], [17, -1, -1, 0], [30, 8, -1, 52]]; board.setup(g.colours, 3, 4, []); board.show(g); g.turn = -1;
}
function setup(bot) { // how many play on this phone
  const s = setup.s ??= { players: 2, pieces: 4 }; body.className = 'lobby';
  const pick = (key, all) => `<div class="pick" role="group">${all.map(([v, n]) => `<button type="button" data-set="${key}" data-v="${v}" aria-pressed="${s[key] === v}">${n}</button>`).join('')}</div>`;
  $('#side').innerHTML = `<h2>${bot ? 'Play the computer' : 'Play on one phone'}</h2><p class="sub">${bot ? 'Works without internet.' : 'Pass the phone around, or put it in the middle. Works without internet.'}</p>
    <label>${bot ? 'How many computers?' : 'How many of you?'}</label>${pick('players', bot ? [[2, '1'], [3, '2'], [4, '3']] : [[2, '2'], [3, '3'], [4, '4']])}<label>How long?</label>${pick('pieces', [[4, 'Full game'], [2, 'Quick, 2 pieces each']])}
    <div class="acts"><button type="button" class="main" data-go="start">Start</button><button type="button" class="quiet" data-go="home">Back</button></div>`; setup.bot = bot;
}
const link = () => `${location.origin}/#${table.code}`;
function ask(code) { // someone opened a link
  body.className = 'lobby'; $('#play').hidden = true;
  $('#side').innerHTML = `<h2>${code ? 'You’re invited to play Ludo' : 'Play with friends'}</h2><form id="me" data-code="${esc(code ?? '')}"><input id="who" aria-label="Your name" maxlength="16" autocomplete="given-name" placeholder="Your name" value="${esc(keep.get('name') ?? '')}"><button class="main">${code ? 'Join' : 'Next'}</button></form><p class="note">Your friends will see this name.</p><p class="error" id="wrong" role="alert" hidden></p>`;
  $('#who').focus();
}
function lobby(m) {
  body.className = 'lobby'; const host = m.host, me = m.seats[m.me], can = m.seats.length > 1 && m.seats.every((s) => s.ready || !s.on), boss = m.seats.find((s) => !s.bot && s.on)?.name;
  document.title = 'Fair Ludo';
  if (m.stage === 'deal') { $('#side').innerHTML = '<h2>Making the dice fair…</h2><p class="sub">Every phone is adding its own secret, so nobody can choose the rolls.</p>'; return; }
  const typing = document.activeElement?.id === 'code' ? null : document.activeElement?.dataset?.go;
  $('#side').innerHTML = `<h2>${m.me < 0 ? 'This room is full' : m.seats.length < 2 ? 'Send this to your friends' : 'Who’s playing'}</h2>
    ${m.me < 0 ? '<p class="sub">You can stay and watch.</p>' : `<div class="link"><b aria-label="Room code ${table.code.split('').join(' ')}">${table.code}</b><button type="button" class="${m.seats.length < 2 ? 'main' : ''}" data-go="share">Share link</button></div>`}
    <ul class="seats">${m.seats.map((s, i) => `<li><i class="c${hue(m, i)}"></i><span>${esc(s.name)}${i === m.me ? ' <small>(you)</small>' : s.on ? '' : ' <small>(not here right now)</small>'}</span>${host && i !== m.me ? `<button type="button" class="quiet" data-out="${i}" aria-label="Remove ${esc(s.name)}">Remove</button>` : ''}</li>`).join('')}${m.seats.length < 4 ? `<li class="free"><i></i><span>Free seat</span>${host ? '<button type="button" data-go="addbot">Add computer</button>' : ''}</li>` : ''}</ul>
    ${host ? `<div class="pick" role="group" aria-label="How long">${[[4, 'Full game'], [2, 'Quick, 2 pieces each']].map(([v, n]) => `<button type="button" data-pieces="${v}" aria-pressed="${m.pieces === v}">${n}</button>`).join('')}</div>` : ''}
    <div class="acts">${host ? `<button type="button" class="main" data-go="begin" ${can ? '' : 'disabled'}>${m.seats.length < 2 ? 'Waiting for a friend' : 'Start the game'}</button>` : me ? `<p class="sub">${table.lost ? 'Reconnecting…' : `${esc(boss ?? 'The first player')} starts the game.`}</p>` : ''}<button type="button" class="quiet" data-go="leave">Leave</button></div>`;
  if (typing) $(`[data-go="${typing}"]`)?.focus();
}
const lost = () => { history.replaceState(null, '', '/'); home('That room doesn’t exist any more. Rooms close after a day with nobody in them.'); };

// ---------- boxes ----------
const box = $('#box'), open = (html, acts = '<button type="button" class="main" data-shut>Close</button>') => { box.innerHTML = `${html}<div class="acts">${acts}</div>`; if (!box.open) box.showModal(); box.scrollTop = 0; };
function finish(m) {
  knock(660, 0.3, 0.15);
  setTimeout(() => { if (now === m) open(`<h2 id="boxtitle">${esc($('#turn').textContent)}</h2><ol class="places">${m.game.done.map((s, i) => `<li><i class="c${hue(m, s)}"></i>${esc(m.seats[s].name)}<small>${['First', 'Second', 'Third', 'Fourth'][i]}</small></li>`).join('')}</ol>${m.mine ? '' : `<p class="note">${proof.ok ? `This device checked all ${m.rolls.length} rolls. Every one was honest.` : esc(proof.why)}</p>`}`, `${m.me >= 0 ? '<button type="button" class="main" data-again>Play again</button>' : ''}<button type="button" data-dice>See the dice</button><button type="button" class="quiet" data-leave>Leave</button>`); }, 700);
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
const rulesBox = () => open(`<h2 id="boxtitle">How to play</h2><ul><li>Get all your pieces around the board and home before the others.</li><li>Roll a <b>six</b> to bring a piece out. A six also gives you another roll.</li><li>Land on someone else’s piece to send it back to its yard. You get another roll.</li><li>Squares with a <b>star</b>, and the coloured squares where pieces come out, are safe. Nobody can be sent back there.</li><li>You need the exact number to get home. Getting home gives you another roll.</li><li>Three sixes in a row lose the turn.</li><li>If only one move is possible, it’s made for you.</li></ul><h3>With friends</h3><p>You have 30 seconds for each move. If you run out of time or lose your connection, the computer moves for you until you’re back.</p>`);
let bye; const toast = (t) => { $('.toast')?.remove(); const el = document.createElement('div'); el.className = 'toast'; el.role = 'status'; el.textContent = t; body.append(el); clearTimeout(bye); bye = setTimeout(() => el.remove(), 3000); };

// ---------- taps ----------
const roll = () => { if (now && myTurn(now) && now.game.phase === 'roll' && !jobs) { $('#die').classList.remove('can'); $('#die').disabled = true; table.send({ t: 'roll' }); } };
const enter = (code) => { history.replaceState(null, '', `/#${code}`); (keep.get('ids') ?? {})[code] ? begin(code) : ask(code); };
const begin = (code, name) => { table?.close(); now = null; note = ''; table = new Online(code, name); body.className = 'lobby'; $('#side').innerHTML = '<h2>Opening the room…</h2>'; };
const local = (m) => { table?.close(); now = null; note = ''; proof = { n: 0, ok: true }; table = new Here(m); };
document.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target, err = $('#wrong');
  if (f.id === 'enter') { const c = $('#code').value.trim().toLowerCase().match(/(?:#|^)([a-z2-9]{6})$/)?.[1]; if (c) return enter(c); err.textContent = 'A room code has 6 letters and numbers, like kz4m8q.'; err.hidden = false; return $('#code').focus(); }
  const name = $('#who').value.trim(); if (!name) { err.textContent = 'Type a name first.'; err.hidden = false; return $('#who').focus(); }
  keep.set('name', name);
  if (f.dataset.code) return begin(f.dataset.code, name);
  $('button', f).disabled = true;
  try { const r = await fetch('/api/room', { method: 'POST' }); if (!r.ok) throw Error(r.status); const { code } = await r.json(); history.pushState(null, '', `/#${code}`); begin(code, name); } catch { err.textContent = 'Couldn’t reach the server. Check your internet and try again.'; err.hidden = false; $('button', f).disabled = false; }
});
document.addEventListener('click', async (e) => {
  if (e.target === box) return box.close();
  const b = e.target.closest('button, a'); if (!b) return; const d = b.dataset;
  if (b.id === 'die') roll();
  else if (b.id === 'home') { e.preventDefault(); if (now?.stage === 'play') open('<h2 id="boxtitle">Leave this game?</h2><p>You can come back to it. With friends, the computer plays for you while you’re away.</p>', '<button type="button" class="main" data-shut>Keep playing</button><button type="button" data-leave>Leave</button>'); else leave(); }
  else if (b.id === 'sound') { loud = !loud; keep.set('sound', loud); setSound(); knock(600); }
  else if (b.id === 'rules') rulesBox();
  else if (b.id === 'proof') dice();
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
  else if (d.go === 'start') local(Here.fresh(setup.s.players, setup.bot ? setup.s.players - 1 : 0, setup.s.pieces));
  else if (d.go === 'back') { const m = keep.get('here'); if (m) local(m); }
  else if (d.go === 'home') home();
  else if (d.go === 'leave') { table.send({ t: 'leave' }); leave(); }
  else if (d.go === 'addbot') table.send({ t: 'bot' });
  else if (d.go === 'begin') table.send({ t: 'start' });
  else if (d.go === 'share') { const it = { title: 'Fair Ludo', text: 'Come and play Ludo with me', url: link() }; if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share(it).catch(() => {}); else try { await navigator.clipboard.writeText(link()); toast('Link copied. Send it to your friends.'); } catch { toast(`Send them this: ${link()}`); } }
});
const leave = () => { history.replaceState(null, '', '/'); home(); };
const start = () => { if (box.open) box.close(); const c = location.hash.slice(1).toLowerCase(); if (/^[a-z2-9]{6}$/.test(c)) enter(c); else home(); };
addEventListener('popstate', start); addEventListener('hashchange', start);
addEventListener('visibilitychange', () => { if (!document.hidden && table?.line && table.line.readyState === 3 && !table.over) table.tries = 0; });
setSound(); face(6); start();
navigator.serviceWorker?.register('/sw.js').catch(() => {});
