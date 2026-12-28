// Dice nobody can fake, not even us.
//
// 1. Each phone thinks of a secret and shows only its fingerprint.
// 2. The server makes a chain: each link is the fingerprint of the next. It shows the last one, the tip.
// 3. Only then do the phones show their secrets. Nobody can change anything now: it wouldn't fit the fingerprints.
// 4. Roll n is worked out from link n, all the secrets and n. The link is shown with the roll,
//    so every phone checks that it fits the chain and gives the same number.
export const LINKS = 3000;
export const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const bytes = (s) => Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
export const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const sha = async (b) => new Uint8Array(await crypto.subtle.digest('SHA-256', b));

export const print = async (s) => hex(await sha(bytes(s))); // the fingerprint of something written in hex
export async function chain(seed) { // links[0] is the tip
  const links = Array(LINKS + 1); let b = bytes(seed);
  for (let i = LINKS; ; i--) { links[i] = hex(b); if (!i) return links; b = await sha(b); }
}
export const mix = async (secrets) => hex(await sha(new TextEncoder().encode(secrets.join('|'))));
export async function die(link, mixed, n) {
  const all = await sha(new TextEncoder().encode(`${link}|${mixed}|${n}`));
  return (all.find((x) => x < 252) ?? 0) % 6 + 1; // 252 divides by 6, so every side is as likely
}
export const first = (mixed, players) => parseInt(mixed.slice(0, 8), 16) % players;
export const plain = () => { for (;;) { const [x] = rand(1); if (x < 252) return x % 6 + 1; } }; // for one phone on its own

// Checks a whole game. `rolls` holds one digit for each roll, and `link` is the last one shown.
export async function check({ tip, prints, secrets, rolls, link }) {
  for (let i = 0; i < prints.length; i++) if (secrets[i] && await print(secrets[i]) !== prints[i]) return { ok: false, why: `The secret of player ${i + 1} doesn’t fit its fingerprint.` };
  const mixed = await mix(secrets);
  for (let n = rolls.length; n > 0; n--) {
    if (await die(link, mixed, n) !== +rolls[n - 1]) return { ok: false, why: `Roll ${n} should have been a different number.` };
    link = await print(link);
  }
  return link === tip ? { ok: true, rolls: rolls.length } : { ok: false, why: 'The rolls don’t fit the chain shown at the start.' };
}
