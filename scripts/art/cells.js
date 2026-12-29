// Every square of the board as the painters see it: red's yard top left, then green, yellow and blue going round.
import { Board } from '/public/board.js';
export function cells() { const b = new Board(document.createElement('div'), () => {}); b.setup([0, 1, 2, 3], 3, 4, []); return b.model().cells.map((c, i) => ({ ...c, start: i < 52 && c.colour >= 0 })); }
