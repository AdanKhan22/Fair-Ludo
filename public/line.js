// A live line to the server. It works like a WebSocket, and is one wherever the network allows it.
// Some networks cut WebSockets but let ordinary requests through. There, one request stays open
// to listen, and each thing said is a request of its own.
import { hex, rand } from './fair.js';

let plain = false; // once WebSockets have failed here, don't wait for them again

export function open(path) {
  const [route, query = ''] = path.split('?');
  const line = { readyState: 0, onopen() {}, onmessage() {}, onclose() {}, send() {}, close() {} };
  let over = false;
  const opened = () => { if (!over) { line.readyState = 1; line.onopen(); } };
  const closed = () => { if (!over) { over = true; line.readyState = 3; line.onclose(); } };

  function socket() {
    const ws = new WebSocket(`${location.origin.replace('http', 'ws')}${path}`);
    ws.binaryType = 'arraybuffer';
    let up = false;
    const fail = () => { clearTimeout(slow); ws.onopen = ws.onmessage = ws.onclose = null; ws.close(); if (!over) listen(); };
    const slow = setTimeout(fail, 6000);
    ws.onopen = () => { up = true; clearTimeout(slow); opened(); };
    ws.onmessage = (e) => !over && line.onmessage(e);
    ws.onclose = () => (up ? closed() : fail());
    line.send = (m) => ws.send(m);
    line.close = () => { over = true; line.readyState = 3; clearTimeout(slow); ws.close(); };
  }

  async function listen() {
    const pass = hex(rand(16)), stop = new AbortController();
    let saying = Promise.resolve(), quiet;
    const post = (body, more) => fetch(`${route}/say?${query}`, { method: 'POST', body, headers: { 'x-pass': pass }, ...more });
    // Says goodbye, so the others see at once that this device has left.
    const leave = () => { removeEventListener('pagehide', leave); post('bye', { keepalive: true }).catch(() => {}).finally(() => stop.abort()); };
    const end = () => { clearTimeout(quiet); removeEventListener('pagehide', leave); stop.abort(); closed(); };
    addEventListener('pagehide', leave);
    const alive = () => { clearTimeout(quiet); quiet = setTimeout(end, 80e3); }; // the server says something every 30 seconds
    line.send = (body) => {
      if (body === 'ping') return;
      saying = saying.then(async () => {
        if (stop.signal.aborted) return; // what was said before closing still goes
        const r = await post(body);
        if (!r.ok) throw new Error('unheard');
      }).catch(end);
    };
    line.close = () => { over = true; line.readyState = 3; clearTimeout(quiet); saying.finally(leave); };
    alive();
    try {
      const r = await fetch(`${route}/live?${query}`, { headers: { 'x-pass': pass }, signal: stop.signal, cache: 'no-store' });
      if (!r.ok) throw new Error('closed');
      plain = true;
      const reader = r.body.getReader();
      let have = new Uint8Array(0);
      opened();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        alive();
        const all = new Uint8Array(have.length + value.length);
        all.set(have); all.set(value, have.length); have = all;
        while (have.length >= 5) { // what it is, how long it is, and then the thing itself
          const size = new DataView(have.buffer, have.byteOffset).getUint32(1);
          if (have.length < 5 + size) break;
          const kind = have[0], data = have.slice(5, 5 + size);
          have = have.subarray(5 + size);
          if (kind === 2) post('ping').catch(() => {}); // still here
          else if (!over) line.onmessage({ data: kind ? data.buffer : new TextDecoder().decode(data) });
        }
      }
    } catch { /* closed below */ }
    end();
  }

  if (plain) listen(); else socket();
  return line;
}
