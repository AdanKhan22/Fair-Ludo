// Draws the board and moves the pieces. Your own colour always sits at the bottom left.
import { HOME, SAFE, mover } from './game.js';
import { row } from './mercy.js';

const TRACK = [];
for (const [r, c, dr, dc, n] of [[6, 1, 0, 1, 5], [5, 6, -1, 0, 6], [0, 7, 0, 1, 1], [0, 8, 1, 0, 6], [6, 9, 0, 1, 6], [7, 14, 0, 0, 1], [8, 14, 0, -1, 6], [9, 8, 1, 0, 6], [14, 7, 0, 0, 1], [14, 6, -1, 0, 6], [8, 5, 0, -1, 6], [7, 0, 0, 0, 1], [6, 0, 0, 0, 1]]) for (let i = 0; i < n; i++) TRACK.push([r + dr * i, c + dc * i]);
const turnCw = ([r, c], n) => { for (let i = 0; i < n; i++) [r, c] = [c, 14 - r]; return [r, c]; };
const YARD = [[1.75, 1.75], [1.75, 3.25], [3.25, 1.75], [3.25, 3.25]], PAIR = [[2.5, 1.75], [2.5, 3.25]], END = [[7, 5.9], [6.62, 6.15], [7.38, 6.15], [7, 6.45]];
export const GEM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="g1" d="M7 4h10l5 6-10 11L2 10z"/><path class="g2" d="M7 4h10l-2 6H9z"/><path class="g3" d="M9 10h6l-3 11z"/></svg>';
export const NAMES = ['Red', 'Green', 'Yellow', 'Blue'];
// A shape as well as a colour, for people who can't tell some colours apart.
const MARK = ['<circle r="2.600"/>', '<path d="M0-3.200 3.100 2.300H-3.100z"/>', '<path d="M-2.400-2.400h4.800v4.800h-4.800z"/>', '<path d="M0-3.400 3.400 0 0 3.400-3.400 0z"/>'];

// Skins change the outline. The colour and the shape in the middle always stay.
const two = (d) => `<path class="rim" d="${d}"/>`, SKIN = {
  plain: '<circle class="rim" r="8.5"/><circle class="top" r="6.4"/>',
  cat: `${two('M-8-3-7.400-11.500-1-8zM8-3 7.400-11.500 1-8z')}<circle class="rim" r="8.5"/><path class="top" d="M-6.700-5-6.300-9.600-2.600-7.400zM6.700-5 6.300-9.600 2.600-7.400z"/><circle class="top" r="6.4"/>`,
  robot: '<path class="wire" d="M0-8v-3.500"/><circle class="bulb" cy="-11.800" r="1.700"/><rect class="rim" x="-10" y="-3" width="20" height="6" rx="1.500"/><rect class="rim" x="-8.200" y="-8.200" width="16.400" height="16.400" rx="3.400"/><rect class="top" x="-6.200" y="-6.200" width="12.400" height="12.400" rx="2"/>',
  ghost: '<path class="rim" d="M-8.500 9.500V-1a8.500 8.500 0 0 1 17 0V9.500l-2.850-2.300-2.850 2.300L0 7.200-2.800 9.500-5.650 7.200z"/><path class="top" d="M-6.400 5.400V-1a6.400 6.400 0 0 1 12.800 0V5.400l-.8-.5-2.800 2.200L0 5l-2.800 2.100-2.800-2.200z"/>',
  crown: '<path class="gold" d="M-7.600-4.500-8.800-12.500-4-9.200 0-13.500 4-9.200 8.800-12.500 7.600-4.500z"/><circle class="rim" r="8.5"/><circle class="top" r="6.400"/>',
};
export const token = (colour, skin = 'plain') => `<svg viewBox="-10 -10 20 20" aria-hidden="true">${SKIN[skin] ?? SKIN.plain}<g class="mark">${MARK[colour]}</g></svg>`;

export class Board {
  constructor(el, tap) { this.el = el; this.tap = tap; this.turns = 0; this.pieces = new Map(); this.where = new Map(); this.still = matchMedia('(prefers-reduced-motion: reduce)'); }

  get deep() { return !!this.stage?.world && this.stage.shown; }
  // With a 3D world, the board stands in it. These buttons stay on top, invisible, for taps, keys and screen readers.
  attach(stage) { this.stage = stage; stage.source = () => (this.where.size ? [this.model(), this.turns] : null); stage.moved = () => this.place(); this.place(); }
  place(only) {
    const s = this.stage; if (!this.deep) return; const set = (el, [x, y]) => { el.style.left = `${x}px`; el.style.top = `${y}px`; };
    for (const [key, b] of only ? [[only, this.pieces.get(only)]] : this.pieces) { const w = this.where.get(key); if (!w || !b) continue; const at = [w.r, w.c], [x, y] = s.spot(at), [, top] = s.spot(at, 1.25 * w.size), [side] = s.spot([w.r, w.c + 0.45 * w.size]), wide = Math.max(44, 2 * (side - x)), low = y + (side - x) * 0.7, high = Math.max(44, low - top); set(b, [x, (low + top) / 2]); b.style.width = `${wide}px`; b.style.height = `${high}px`; }
    if (!only) this.el.querySelectorAll('.aim').forEach((el) => { const at = el.dataset.at.split(',').map(Number), [x, y] = s.spot(at), [side] = s.spot([at[0], at[1] + 0.5]), a = Math.max(44, 2 * (side - x)); set(el, [x, y]); el.style.width = el.style.height = `${a}px`; });
    if (!only) this.el.querySelectorAll('.names > span').forEach((el) => set(el, s.spot([el.classList.contains('up') ? -1.5 : 15.95, +el.dataset.col])));
  }

  // Where a piece stands, as row and column on the 15 by 15 board.
  spot(colour, at, p) {
    let s; if (this.loop && at > 51) at -= 10; // No Mercy counts its last lane from 61, because its ring goes all the way round
    if (at < 0) s = turnCw((this.count === 2 ? PAIR : YARD)[p], colour);
    else if (at === HOME) s = turnCw(END[p], colour);
    else if (at > 50 && !(this.loop && at === 51)) s = turnCw([7, at - 50], colour);
    else s = TRACK[(colour * 13 + at) % 52];
    return turnCw(s, this.turns);
  }

  setup(colours, mine, count, names, skins = [], loop = false) { // loop: No Mercy, where nothing is safe
    this.loop = loop; this.rows = 0; this.stage?.fall(0); this.colours = colours; this.count = count; this.skins = skins; this.where.clear(); this.turns = (3 - (mine >= 0 ? colours[mine] : 3) + 4) % 4;
    const box = ([r, c], cls, extra = '') => `<rect class="${cls}" x="${c * 10 + 0.45}" y="${r * 10 + 0.45}" width="9.100" height="9.100" rx="1.900"/>${extra}`, at = (cell) => turnCw(cell, this.turns);
    const star = ([r, c]) => `<path class="star" d="M0-3 .9-1.100 3-.9 1.400.5 1.900 2.700 0 1.500-1.900 2.700-1.400.5-3-.9-.9-1.100z" transform="translate(${c * 10 + 5} ${r * 10 + 5})"/>`;
    let svg = TRACK.map((cell, i) => { const s = i % 13 === 0 ? i / 13 : -1; return box(at(cell), s >= 0 ? `c${s}` : 'cell', SAFE.has(i) && s < 0 && !loop ? star(at(cell)) : ''); }).join('');
    for (let k = 0; k < 4; k++) {
      for (let i = 1; i < 6; i++) svg += box(at(turnCw([7, i], k)), `c${k}`);
      const [r, c] = at(turnCw([2.5, 2.5], k)), x = c * 10 - 25, y = r * 10 - 25, used = colours.includes(k);
      svg += `<rect class="yard ${used ? `c${k}` : 'empty'}" x="${x + 1}" y="${y + 1}" width="58" height="58" rx="9"/>`;
      if (used) svg += (count === 2 ? PAIR : YARD).map((s) => { const [a, b] = at(turnCw(s, k)); return `<circle class="well" cx="${b * 10 + 5}" cy="${a * 10 + 5}" r="6"/>`; }).join('');
      const q = [[60, 60], [90, 60], [90, 90], [60, 90]]; // the middle, one triangle for each lane
      const side = (k + this.turns) % 4, tri = [[q[3], q[0]], [q[0], q[1]], [q[1], q[2]], [q[2], q[3]]][side];
      svg += `<path class="c${k}" d="M75 75L${tri[0]}L${tri[1]}z"/>`;
    }
    this.el.innerHTML = `<svg viewBox="0 0 150 150" aria-hidden="true">${svg}</svg><div class="gem" hidden>${GEM}</div><div class="names"></div><div class="pieces"></div><div class="aims"></div>`;
    if (!this.near) this.el.addEventListener('click', this.near = (e) => this.nearest(e), true);
    this.pieces.clear();
    colours.forEach((colour, s) => {
      for (let p = 0; p < count; p++) {
        const b = document.createElement('button'); b.type = 'button'; b.className = `piece c${colour}`; b.disabled = true;
        b.innerHTML = token(colour, skins[s]);
        b.addEventListener('click', () => this.tap(s, p));
        this.el.querySelector('.pieces').append(b); this.pieces.set(`${s}.${p}`, b);
      }
    });
    this.names(names); this.fresh = true;
  }
  // The same board as plain facts, for the kill cam to build in 3D.
  model() {
    const at = (cell) => turnCw(cell, this.turns), cells = TRACK.map((cell, i) => ({ at: at(cell), colour: i % 13 === 0 ? i / 13 : -1, star: SAFE.has(i) && i % 13 !== 0 && !this.loop })), yards = [], wells = [], sides = [];
    for (let k = 0; k < 4; k++) {
      for (let i = 1; i < 6; i++) cells.push({ at: at(turnCw([7, i], k)), colour: k });
      const used = this.colours.includes(k); yards.push({ at: at(turnCw([2.5, 2.5], k)), colour: used ? k : -1 }); sides[(k + this.turns) % 4] = k;
      if (used) wells.push(...(this.count === 2 ? PAIR : YARD).map((s) => at(turnCw(s, k))));
    }
    const box = this.el.getBoundingClientRect();
    return { cells, yards, wells, sides, box: { x: box.x + box.width / 2, y: box.y + box.height / 2, w: box.width }, pieces: [...this.where].map(([key, w]) => { const [s, p] = key.split('.').map(Number); return { s, p, ...w, colour: this.colours[s], skin: this.skins[s] }; }) };
  }
  // Moves things without showing it, while the kill cam covers the board.
  quietly(job) { this.quiet = true; this.el.classList.add('still'); job(); this.el.offsetWidth; this.el.classList.remove('still'); this.quiet = false; }
  gem(sq) {
    const el = this.el.querySelector('.gem'), on = sq !== null && sq !== undefined; if (on) { const [r, c] = turnCw(TRACK[sq], this.turns); el.style.left = `${(c + 0.5) / 15 * 100}%`; el.style.top = `${(r + 0.5) / 15 * 100}%`; }
    el.hidden = !on; this.stage?.gem(on ? turnCw(TRACK[sq], this.turns) : null);
  }
  names(names) {
    this.el.querySelector('.names').innerHTML = '';
    this.colours.forEach((k, s) => {
      const [r, c] = turnCw(turnCw([2.5, 2.5], k), this.turns), el = document.createElement('span');
      el.className = r < 7 ? 'up' : 'down'; el.dataset.seat = s; el.dataset.col = c; el.classList.add(`c${k}`); el.textContent = names[s] ?? '';
      el.style.left = `${(c + 0.5) / 15 * 100}%`; el.style.top = `${(r + 0.5 + 2.4) / 15 * 100}%`;
      this.el.querySelector('.names').append(el);
    });
    this.place();
  }

  put(s, p, at, crowd = [0, 1]) { // crowd: which one of how many on the same square
    const b = this.pieces.get(`${s}.${p}`), [r, c] = this.spot(this.colours[s], at, p), [i, n] = crowd;
    const a = (i / n) * 2 * Math.PI - Math.PI / 2, off = n > 1 ? 0.2 : 0;
    const key = `${s}.${p}`, here = { r: r + Math.sin(a) * off, c: c + Math.cos(a) * off, size: at === HOME ? 0.62 : n > 1 ? 0.8 : 1 }; this.where.set(key, here);
    if (!this.deep) { b.style.left = `${(here.c + 0.5) / 15 * 100}%`; b.style.top = `${(here.r + 0.5) / 15 * 100}%`; } else if (!this.fresh) { this.stage.put(key, here, this.quiet); this.place(key); }
    b.style.setProperty('--size', at === HOME ? 0.62 : n > 1 ? 0.8 : 1); b.style.zIndex = 10 + Math.round(r) + i;
  }
  show(g, live = [], act = false) {
    const own = g.turn >= 0 ? mover(g) : -1; this.gem(g.gem);
    const on = new Map();
    g.at.forEach((ps, s) => ps.forEach((at, p) => { const key = at < 0 || at === HOME ? `${s}.${p}` : this.spot(this.colours[s], at, p).join(); if (!on.has(key)) on.set(key, []); on.get(key).push([s, p, at]); }));
    for (const all of on.values()) all.forEach(([s, p, at], i) => this.put(s, p, at, [i, all.length]));
    if (this.fresh) { this.fresh = false; if (this.deep) { this.stage.setup(this.model(), this.turns); this.place(); } }
    if (this.loop) this.fall(g.gone, true);
    this.stage?.mark([...this.pieces.keys()].filter((key) => { const [s, p] = key.split('.').map(Number); return act && s === own && live.includes(p); }));
    for (const [key, b] of this.pieces) {
      const [s, p] = key.split('.').map(Number), can = act && s === own && live.includes(p), at = g.at[s][p];
      b.disabled = !can; b.classList.toggle('can', can); if (can) b.style.zIndex = 40 + p;
      b.setAttribute('aria-label', `${NAMES[this.colours[s]]} piece ${p + 1}, ${at < 0 ? 'in the yard' : at === HOME ? 'home' : this.loop ? 'on the board' : `${HOME - at} from home`}`);
    }
    this.el.querySelectorAll('.names > span').forEach((el) => el.classList.toggle('now', +el.dataset.seat === g.turn && g.phase !== 'over'));
  }

  // ---------- No Mercy ----------
  async run(s, p, path, long, step) { // along the squares the rules give, because some have fallen
    const key = `${s}.${p}`, b = this.pieces.get(key); this.stage?.mark([]); b.style.zIndex = 60; b.style.setProperty('--size', 1);
    for (const at of path.slice(1)) { const [r, c] = this.spot(this.colours[s], at, p); this.where.set(key, { r, c, size: 1 }); if (this.deep) await this.stage.hop(key, { r, c }, long, 0.45); else { b.style.left = `${(c + 0.5) / 15 * 100}%`; b.style.top = `${(r + 0.5) / 15 * 100}%`; await new Promise((ok) => setTimeout(ok, long)); } step?.(); }
    if (this.deep) this.place(key);
  }
  async change(how, s, p, at) { // slay, rise or sink
    const key = `${s}.${p}`, [r, c] = this.spot(this.colours[s], at, p), w = { r, c, size: 1 }; this.where.set(key, w); if (this.deep) { await this.stage[how](key, w); return this.place(key); }
    const b = this.pieces.get(key), out = how !== 'rise' && !this.still.matches && b.animate([{ opacity: 1 }, { opacity: 0, scale: how === 'slay' ? '1.5 .3' : '.5' }], { duration: how === 'slay' ? 190 : 600 }); if (out) await out.finished; this.quietly(() => this.put(s, p, at)); if (!this.still.matches) await b.animate([{ opacity: 0, scale: '.4' }, { opacity: 1, scale: '1' }], 200).finished;
  }
  fall(rows, now) {
    if (rows === this.rows) return; this.rows = rows; const all = this.el.querySelectorAll('svg > rect'); for (let i = 0; i < 52; i++) all[i].classList.toggle('gone', row(i) < rows); for (let k = 0; k < 4; k++) for (let i = 1; i < 6; i++) all[51 + k * 6 + i].classList.toggle('gone', i < rows); return this.stage?.fall(rows, now);
  }
  // Squares to tap. all: [{ s, at, kill, label, go }]
  // On a phone the squares are smaller than a finger, so rings and pieces overlap in No Mercy: the one closest to the finger is meant.
  nearest(e) {
    if (!this.loop || !e.detail || !e.target.closest('.aim, .piece.can')) return; let best = null, least = Infinity; for (const b of this.el.querySelectorAll('.aim, .piece.can')) { const r = b.getBoundingClientRect(), d = Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY) + (b.matches('.aim') ? 0 : 0.5); if (d < least) { least = d; best = b; } }
    if (best && !best.contains(e.target)) { e.stopPropagation(); e.preventDefault(); best.click(); }
  }
  aim(all) {
    const box = this.el.querySelector('.aims'); if (!all.length && !box.firstChild) return; const list = all.map((a) => ({ ...a, cell: this.spot(this.colours[a.s], a.at, 0) }));
    box.replaceChildren(...list.map((a) => { const b = document.createElement('button'), [r, c] = a.cell; b.type = 'button'; b.className = a.kill ? 'aim kill' : 'aim'; b.dataset.at = a.cell; b.ariaLabel = a.label; b.style.left = `${(c + 0.5) / 15 * 100}%`; b.style.top = `${(r + 0.5) / 15 * 100}%`; b.addEventListener('click', a.go); return b; })); if (this.deep) this.place(); this.stage?.aim(list);
  }
  score(all) { // all: [{ n, hot }] for each player, on their name
    this.el.querySelectorAll('.names > span').forEach((el) => { const { n, hot } = all[el.dataset.seat], b = el.querySelector('b') ?? el.insertBefore(document.createElement('b'), el.firstChild); b.textContent = n; el.classList.toggle('hot', hot); });
  }

  async walk(s, p, from, to, step) {
    if (this.deep) { const key = `${s}.${p}`; this.stage.mark([]); for (let at = from < 0 ? 0 : from + 1; at <= to; at++) { const [r, c] = this.spot(this.colours[s], at, p); this.where.set(key, { r, c, size: 1 }); await this.stage.hop(key, { r, c }, 185); step?.(); } return this.place(key); }
    const b = this.pieces.get(`${s}.${p}`), wait = this.still.matches ? 40 : 140; b.style.setProperty('--size', 1);
    for (let at = from < 0 ? 0 : from + 1; at <= to; at++) {
      this.put(s, p, at); b.style.zIndex = 60; step?.();
      if (!this.still.matches) b.firstElementChild.animate([{ transform: 'none' }, { transform: 'translateY(-32%) scale(1.120)' }, { transform: 'none' }], { duration: wait, easing: 'ease-out' });
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  async back(s, p) {
    if (this.deep) { const key = `${s}.${p}`, [r, c] = this.spot(this.colours[s], -1, p), w = { r, c, size: 1 }; this.where.set(key, w); await this.stage.back(key, w); return this.place(key); }
    const b = this.pieces.get(`${s}.${p}`); b.classList.add('hit'); this.put(s, p, -1); await new Promise((r) => setTimeout(r, 420)); b.classList.remove('hit'); }
}
