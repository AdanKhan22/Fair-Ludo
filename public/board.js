// Draws the board and moves the pieces. Your own colour always sits at the bottom left.
import { HOME, SAFE } from './game.js';

const TRACK = [];
for (const [r, c, dr, dc, n] of [[6, 1, 0, 1, 5], [5, 6, -1, 0, 6], [0, 7, 0, 1, 1], [0, 8, 1, 0, 6], [6, 9, 0, 1, 6], [7, 14, 0, 0, 1], [8, 14, 0, -1, 6], [9, 8, 1, 0, 6], [14, 7, 0, 0, 1], [14, 6, -1, 0, 6], [8, 5, 0, -1, 6], [7, 0, 0, 0, 1], [6, 0, 0, 0, 1]]) for (let i = 0; i < n; i++) TRACK.push([r + dr * i, c + dc * i]);
const turnCw = ([r, c], n) => { for (let i = 0; i < n; i++) [r, c] = [c, 14 - r]; return [r, c]; };
const YARD = [[1.75, 1.75], [1.75, 3.25], [3.25, 1.75], [3.25, 3.25]], PAIR = [[2.5, 1.75], [2.5, 3.25]], END = [[7, 5.9], [6.62, 6.15], [7.38, 6.15], [7, 6.45]];
export const NAMES = ['Red', 'Green', 'Yellow', 'Blue'];
// A shape as well as a colour, for people who can't tell some colours apart.
const MARK = ['<circle r="2.600"/>', '<path d="M0-3.200 3.100 2.300H-3.100z"/>', '<path d="M-2.400-2.400h4.800v4.800h-4.800z"/>', '<path d="M0-3.400 3.400 0 0 3.400-3.400 0z"/>'];

export class Board {
  constructor(el, tap) { this.el = el; this.tap = tap; this.turns = 0; this.pieces = new Map(); this.still = matchMedia('(prefers-reduced-motion: reduce)'); }

  // Where a piece stands, as row and column on the 15 by 15 board.
  spot(colour, at, p) {
    let s;
    if (at < 0) s = turnCw((this.count === 2 ? PAIR : YARD)[p], colour);
    else if (at === HOME) s = turnCw(END[p], colour);
    else if (at > 50) s = turnCw([7, at - 50], colour);
    else s = TRACK[(colour * 13 + at) % 52];
    return turnCw(s, this.turns);
  }

  setup(colours, mine, count, names) {
    this.colours = colours; this.count = count; this.turns = (3 - (mine >= 0 ? colours[mine] : 3) + 4) % 4;
    const box = ([r, c], cls, extra = '') => `<rect class="${cls}" x="${c * 10 + 0.45}" y="${r * 10 + 0.45}" width="9.100" height="9.100" rx="1.900"/>${extra}`, at = (cell) => turnCw(cell, this.turns);
    const star = ([r, c]) => `<path class="star" d="M0-3 .9-1.100 3-.9 1.400.5 1.900 2.700 0 1.500-1.900 2.700-1.400.5-3-.9-.9-1.100z" transform="translate(${c * 10 + 5} ${r * 10 + 5})"/>`;
    let svg = TRACK.map((cell, i) => { const s = i % 13 === 0 ? i / 13 : -1; return box(at(cell), s >= 0 ? `c${s}` : 'cell', SAFE.has(i) && s < 0 ? star(at(cell)) : ''); }).join('');
    for (let k = 0; k < 4; k++) {
      for (let i = 1; i < 6; i++) svg += box(at(turnCw([7, i], k)), `c${k}`);
      const [r, c] = at(turnCw([2.5, 2.5], k)), x = c * 10 - 25, y = r * 10 - 25, used = colours.includes(k);
      svg += `<rect class="yard ${used ? `c${k}` : 'empty'}" x="${x + 1}" y="${y + 1}" width="58" height="58" rx="9"/>`;
      if (used) svg += (count === 2 ? PAIR : YARD).map((s) => { const [a, b] = at(turnCw(s, k)); return `<circle class="well" cx="${b * 10 + 5}" cy="${a * 10 + 5}" r="6"/>`; }).join('');
      const q = [[60, 60], [90, 60], [90, 90], [60, 90]]; // the middle, one triangle for each lane
      const side = (k + this.turns) % 4, tri = [[q[3], q[0]], [q[0], q[1]], [q[1], q[2]], [q[2], q[3]]][side];
      svg += `<path class="c${k}" d="M75 75L${tri[0]}L${tri[1]}z"/>`;
    }
    this.el.innerHTML = `<svg viewBox="0 0 150 150" aria-hidden="true">${svg}</svg><div class="names"></div><div class="pieces"></div>`;
    this.pieces.clear();
    colours.forEach((colour, s) => {
      for (let p = 0; p < count; p++) {
        const b = document.createElement('button'); b.type = 'button'; b.className = `piece c${colour}`; b.disabled = true;
        b.innerHTML = `<svg viewBox="-10 -10 20 20" aria-hidden="true"><circle class="rim" r="8.500"/><circle class="top" r="6.400"/><g class="mark">${MARK[colour]}</g></svg>`;
        b.addEventListener('click', () => this.tap(s, p));
        this.el.querySelector('.pieces').append(b); this.pieces.set(`${s}.${p}`, b);
      }
    });
    this.names(names);
  }
  names(names) {
    this.el.querySelector('.names').innerHTML = '';
    this.colours.forEach((k, s) => {
      const [r, c] = turnCw(turnCw([2.5, 2.5], k), this.turns), el = document.createElement('span');
      el.className = r < 7 ? 'up' : 'down'; el.dataset.seat = s; el.textContent = names[s] ?? '';
      el.style.left = `${(c + 0.5) / 15 * 100}%`; el.style.top = `${(r + 0.5 + 2.4) / 15 * 100}%`;
      this.el.querySelector('.names').append(el);
    });
  }

  put(s, p, at, crowd = [0, 1]) { // crowd: which one of how many on the same square
    const b = this.pieces.get(`${s}.${p}`), [r, c] = this.spot(this.colours[s], at, p), [i, n] = crowd;
    const a = (i / n) * 2 * Math.PI - Math.PI / 2, off = n > 1 ? 0.2 : 0;
    b.style.left = `${(c + 0.5 + Math.cos(a) * off) / 15 * 100}%`; b.style.top = `${(r + 0.5 + Math.sin(a) * off) / 15 * 100}%`;
    b.style.setProperty('--size', at === HOME ? 0.62 : n > 1 ? 0.8 : 1); b.style.zIndex = 10 + Math.round(r) + i;
  }
  show(g, live = [], act = false) {
    const on = new Map();
    g.at.forEach((ps, s) => ps.forEach((at, p) => { const key = at < 0 || at === HOME ? `${s}.${p}` : this.spot(this.colours[s], at, p).join(); if (!on.has(key)) on.set(key, []); on.get(key).push([s, p, at]); }));
    for (const all of on.values()) all.forEach(([s, p, at], i) => this.put(s, p, at, [i, all.length]));
    for (const [key, b] of this.pieces) {
      const [s, p] = key.split('.').map(Number), can = act && s === g.turn && live.includes(p), at = g.at[s][p];
      b.disabled = !can; b.classList.toggle('can', can); if (can) b.style.zIndex = 40 + p;
      b.setAttribute('aria-label', `${NAMES[this.colours[s]]} piece ${p + 1}, ${at < 0 ? 'in the yard' : at === HOME ? 'home' : `${HOME - at} from home`}`);
    }
    this.el.querySelectorAll('.names span').forEach((el) => el.classList.toggle('now', +el.dataset.seat === g.turn && g.phase !== 'over'));
  }

  async walk(s, p, from, to, step) {
    const b = this.pieces.get(`${s}.${p}`), wait = this.still.matches ? 40 : 140; b.style.setProperty('--size', 1);
    for (let at = from < 0 ? 0 : from + 1; at <= to; at++) {
      this.put(s, p, at); b.style.zIndex = 60; step?.();
      if (!this.still.matches) b.firstElementChild.animate([{ transform: 'none' }, { transform: 'translateY(-32%) scale(1.120)' }, { transform: 'none' }], { duration: wait, easing: 'ease-out' });
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  async back(s, p) { const b = this.pieces.get(`${s}.${p}`); b.classList.add('hit'); this.put(s, p, -1); await new Promise((r) => setTimeout(r, 420)); b.classList.remove('hit'); }
}
