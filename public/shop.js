// Everything gems can buy. It only changes how things look, never how the game goes.
export const ITEMS = {
  cam: { shatter: ['Shatter', 0], melt: ['Melt', 80], sink: ['Sink', 80], sand: ['Sand', 140], weightless: ['Weightless', 200] },
  die: { glass: ['Classic', 0], ice: ['Ice', 60], gold: ['Gold', 120], lava: ['Lava', 120], galaxy: ['Galaxy', 180] },
  piece: { plain: ['Classic', 0], cat: ['Cat', 60], robot: ['Robot', 80], ghost: ['Ghost', 100], crown: ['Crown', 160] },
  dance: { wave: ['Wave', 0], ring: ['Ring', 50], spiral: ['Spiral', 50], turn: ['Somersault', 90] },
  talk: { basic: ['First six', 0], spicy: ['Spicy', 60], warm: ['Warm', 60] },
};
export const REACTIONS = { basic: ['😂', '😡', '😭', '👏', '😎', '🤞'], spicy: ['💀', '🤡', '🔥', '🐐', '🐍', '🥱'], warm: ['❤️', '🎉', '🤝', '🙏', '🌹', '🥹'] };
export const WORN = { cam: 'shatter', die: 'glass', piece: 'plain', dance: 'wave' };
// Only known looks get through, whatever a phone sends.
export const dress = (w) => Object.fromEntries(Object.entries(WORN).map(([k, usual]) => [k, typeof w?.[k] === 'string' && Object.hasOwn(ITEMS[k], w[k]) ? w[k] : usual]));
// Computers dress up at random.
export const surprise = () => Object.fromEntries(Object.keys(WORN).map((k) => { const all = Object.keys(ITEMS[k]); return [k, all[Math.floor(Math.random() * all.length)]]; }));
