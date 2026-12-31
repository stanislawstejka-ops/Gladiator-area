// The Infinity cave has no edges: every cell is worked out from the visit's seed, so the server and both
// browsers agree on it without ever sending a map. (x = sideways, y = depth; you start at 0,0.)
export const CELL = 96;
function hash(seed, x, y, salt) {
  let h = seed ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(salt, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const BAND = 4, mod = (a, n) => ((a % n) + n) % n;
// Long galleries every few rows, shafts between them and ragged caverns: every part can be reached.
export function isOpen(seed, x, y) {
  if (y < 0) return false;                                  // solid rock above
  if (mod(y, BAND) === 0) return true;                      // galleries
  const band = Math.floor(y / BAND), group = Math.floor(x / 7);
  for (const g of [group - 1, group, group + 1]) if (x === g * 7 + Math.floor(hash(seed, g, band, 1) * 7)) return true; // shafts
  return hash(seed, x, y, 2) < 0.27;                        // caverns
}
// the deeper, the better; the rare ones are far down
export function oreKind(seed, x, y) {
  if (!isOpen(seed, x, y) || (Math.abs(x) < 2 && y === 0) || hash(seed, x, y, 3) > 0.16) return null;
  const r = hash(seed, x, y, 4);
  if (y < 9) return r < 0.75 ? 'green' : 'yellow';
  if (y < 18) return r < 0.3 ? 'green' : r < 0.8 ? 'yellow' : 'red';
  if (y < 30) return r < 0.35 ? 'yellow' : r < 0.88 ? 'red' : 'pink';
  return r < 0.4 ? 'red' : r < 0.78 ? 'pink' : 'blue';
}
