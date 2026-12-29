// The medieval town behind the shops, and the people walking around in it.
import { WORLD, CITY } from '/shared/data.js';

const G = WORLD.ground - 8; // where the street starts
const layer = (depth, paint) => {
  let c;
  return (ctx, cam) => {
    if (!c) { c = document.createElement('canvas'); c.width = Math.ceil((CITY.w - WORLD.w) * depth) + WORLD.w; c.height = WORLD.h; paint(c.getContext('2d'), c.width); }
    ctx.drawImage(c, -Math.round(cam * depth), 0);
  };
};
const box = (x, color, a, b, w, h) => { x.fillStyle = color; x.fillRect(a, b, w, h); };
// repeatable "random" numbers, so the town looks the same every time and for both players
const dice = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
function battlements(x, color, a, top, w) { for (let i = 0; i + 8 <= w; i += 16) box(x, color, a + i, top - 8, 8, 8); }
function spire(x, color, a, base, w, h) { for (let i = 0; i < h; i += 8) { const half = Math.max(4, Math.round(w / 2 * (1 - i / h) / 4) * 4); box(x, color, a + w / 2 - half, base - i - 8, half * 2, 8); } }

const castle = layer(0.15, (x, W) => {
  for (let a = 0; a < W; a += 8) { const h = Math.round((170 + Math.sin(a / 130) * 40 + Math.sin(a / 47) * 10) / 8) * 8; box(x, '#8fb89a', a, G - h, 8, h); }
  for (const left of [180, 900]) {
    const wall = '#8d8fa8', dark = '#70728c', roof = '#7c4a62';
    box(x, wall, left, 170, 260, 200); battlements(x, wall, left, 170, 260);
    box(x, wall, left + 90, 110, 80, 80); spire(x, roof, left + 82, 110, 96, 64);
    for (const [dx, top] of [[-30, 130], [240, 140]]) { box(x, dark, left + dx, top, 50, 240); spire(x, roof, left + dx - 8, top, 66, 56); box(x, '#3d3f55', left + dx + 20, top + 24, 10, 18); }
    for (let i = 0; i < 6; i++) box(x, '#3d3f55', left + 36 + i * 38, 210, 10, 18);
    box(x, '#5a3f36', left + 128, 30, 4, 18); box(x, '#b9413f', left + 132, 30, 24, 12);
  }
});
const rampart = layer(0.35, (x, W) => {
  box(x, '#7e7e8f', 0, 300, W, G - 300); battlements(x, '#7e7e8f', 0, 300, W);
  const r = dice(7);
  for (let i = 0; i < 420; i++) box(x, '#6c6c7e', Math.floor(r() * W / 24) * 24 + (i % 2) * 12, 308 + Math.floor(r() * 18) * 8, 20, 6);
  for (let a = 120; a < W; a += 420) {
    box(x, '#72728a', a, 230, 90, G - 230); battlements(x, '#72728a', a, 230, 96); spire(x, '#8b3f5c', a - 8, 222, 106, 72);
    box(x, '#3d3f55', a + 38, 258, 14, 26);
  }
});
// one half-timbered town house standing on "ground"
function house(x, r, a, ground, w, h, wall, roof) {
  const top = ground - h, beam = '#5a3f36';
  box(x, beam, a + w - 30, top - 52, 14, 40); // chimney
  spire(x, roof, a - 10, top, w + 20, 56 + Math.floor(r() * 3) * 8);
  box(x, wall, a, top, w, h);
  for (const [bx, by, bw, bh] of [[0, 0, w, 6], [0, h / 2 - 3, w, 6], [0, 0, 6, h], [w - 6, 0, 6, h], [w / 2 - 3, 0, 6, h / 2]]) box(x, beam, a + bx, top + by, bw, bh);
  for (let i = 0; i < h / 2 - 8; i += 4) { box(x, beam, a + 6 + i, top + 6 + i, 6, 4); box(x, beam, a + w - 12 - i, top + 6 + i, 6, 4); }
  for (const wx of [w / 2 - 26, w / 2 + 10]) { box(x, beam, a + wx, top + 14, 18, 22); box(x, r() < 0.4 ? '#f2c14e' : '#4b5b7c', a + wx + 3, top + 17, 12, 16); box(x, beam, a + wx + 8, top + 17, 2, 16); }
  box(x, beam, a + w / 2 - 14, ground - 40, 28, 40); box(x, '#8a5a3a', a + w / 2 - 10, ground - 36, 20, 36); box(x, '#f2c14e', a + w / 2 + 4, ground - 20, 4, 4);
}
// a whole row of those houses, close up: the Old Street
let row;
export function drawRow(ctx, left, width) {
  const k = 1.7;
  if (!row) {
    row = document.createElement('canvas'); row.width = width; row.height = WORLD.h;
    const x = row.getContext('2d'), r = dice(5);
    x.scale(k, k);
    for (let a = 8, i = 0; a < width / k; i++) {
      const w = 112 + Math.floor(r() * 4) * 16, h = 88 + Math.floor(r() * 4) * 16;
      house(x, r, a, (WORLD.ground - 6) / k, w, h, ['#e4d3ad', '#d9c29a', '#c9b7a0', '#e8dcc0'][i % 4], ['#a4483f', '#7c3f52', '#8a5a3a', '#4f5a86'][(i * 3) % 4]);
      a += w + 18;
    }
  }
  ctx.drawImage(row, Math.round(left), 0);
}
const houses = layer(0.6, (x, W) => {
  const r = dice(11);
  for (let a = -20; a < W;) {
    const w = 96 + Math.floor(r() * 5) * 16, h = 88 + Math.floor(r() * 5) * 16, top = G - h;
    const wall = ['#e4d3ad', '#d9c29a', '#c9b7a0', '#e8dcc0'][Math.floor(r() * 4)], roof = ['#a4483f', '#7c3f52', '#8a5a3a', '#4f5a86'][Math.floor(r() * 4)];
    house(x, r, a, G, w, h, wall, roof);
    a += w + 26 + Math.floor(r() * 4) * 16;
  }
  x.fillStyle = 'rgba(159,208,236,0.22)'; x.globalCompositeOperation = 'source-atop'; x.fillRect(0, 0, W, WORLD.h); // a bit of haze keeps the shops in front
});
const street = layer(1, (x, W) => {
  box(x, '#6e6a78', 0, G, W, WORLD.h - G); box(x, '#8a8694', 0, G, W, 5);
  const r = dice(23);
  for (let row = 0, y = G + 8; y < WORLD.h; row++, y += 12) // cobblestones
    for (let a = -(row % 2) * 14; a < W; a += 28) { const c = ['#85808f', '#7a7685', '#918c9b'][Math.floor(r() * 3)]; box(x, c, a + 2, y, 22, 8); box(x, '#55525f', a + 2, y + 8, 22, 2); }
  for (let a = 260; a < W; a += 700) { // lamp posts and barrels
    box(x, '#272736', a, G - 110, 6, 110); box(x, '#272736', a - 8, G - 130, 22, 24); box(x, '#f2c14e', a - 4, G - 126, 14, 16);
    box(x, '#8a5a3a', a + 320, G - 34, 30, 36); box(x, '#5a3f36', a + 320, G - 28, 30, 4); box(x, '#5a3f36', a + 320, G - 10, 30, 4);
  }
});
export function drawTown(ctx, cam) {
  const sky = ctx.createLinearGradient(0, 0, 0, G); sky.addColorStop(0, '#8cc3e8'); sky.addColorStop(1, '#d9e9e4');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = '#f4f8fb';
  for (let i = 0; i < 9; i++) { const a = i * 260 - cam * 0.08, y = 50 + (i * 53) % 90; ctx.fillRect(a, y, 80, 16); ctx.fillRect(a + 16, y - 12, 40, 12); }
  castle(ctx, cam); rampart(ctx, cam); houses(ctx, cam); street(ctx, cam);
}

// ---- townsfolk: decoration only. Position comes from the clock, so both players see them in the same place. ----
const FOLK = [
  { kind: 'knight', from: 300, to: 1500, speed: 45 }, { kind: 'knight', from: 2400, to: 3900, speed: 55 },
  { kind: 'villager', tunic: '#8b3f5c', beard: true, from: 700, to: 2300, speed: 38 }, { kind: 'villager', tunic: '#3f7a52', from: 100, to: 900, speed: 30 },
  { kind: 'villager', tunic: '#4b5b8c', from: 1700, to: 3100, speed: 48 }, { kind: 'villager', tunic: '#a0703f', beard: true, from: 2900, to: 4100, speed: 34 },
];
const looks = new Map();
function look(f, img) { // dress the body from your sheet: tunic, shoes, maybe a beard
  const key = f.kind + f.tunic + f.beard;
  if (!looks.has(key)) {
    const s = img[f.kind], u = s.u, c = document.createElement('canvas'); c.width = s.width / u; c.height = s.height / u;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(s, 0, 0, c.width, c.height);
    if (f.tunic) {
      const W = c.width, H = c.height;
      x.globalCompositeOperation = 'source-atop'; box(x, f.tunic, 0, Math.round(H * 0.24), W, Math.round(H * 0.44)); box(x, '#5a3f36', 0, Math.round(H * 0.56), W, 2);
      box(x, '#43434f', 0, Math.round(H * 0.68), W, H);
      x.globalCompositeOperation = 'source-over';
      const shoe = img.shoes; x.drawImage(shoe, Math.round((W - shoe.width / shoe.u) / 2), H - shoe.height / shoe.u, shoe.width / shoe.u, shoe.height / shoe.u);
      if (f.beard) { const b = img.beard; x.drawImage(b, Math.round((W - b.width / b.u) / 2), 6, b.width / b.u, b.height / b.u); }
    }
    looks.set(key, c);
  }
  return looks.get(key);
}
export function townsfolk(ctx, cam, img) {
  const t = Date.now() / 1000;
  ctx.save(); ctx.imageSmoothingEnabled = false;
  FOLK.forEach((f, i) => {
    const span = f.to - f.from, d = (t * f.speed + i * 317) % (span * 2), x = f.from + (d < span ? d : span * 2 - d) - cam;
    if (x < -60 || x > WORLD.w + 60) return;
    const s = look(f, img), k = f.kind === 'knight' ? 2.4 : 2.8, W = s.width, H = s.height, legs = Math.round(H * 0.25), half = Math.ceil(W / 2);
    const step = Math.sin(t * f.speed / 6 + i), bob = Math.abs(step) > 0.7 ? k : 0, y = WORLD.ground - 2 - H * k;
    ctx.save(); ctx.translate(Math.round(x), 0); if (d >= span) ctx.scale(-1, 1);
    ctx.drawImage(s, 0, 0, W, H - legs, -W * k / 2, y - bob, W * k, (H - legs) * k + bob);
    ctx.drawImage(s, 0, H - legs, half, legs, -W * k / 2, y + (H - legs) * k - (step > 0.3 ? k * 2 : 0), half * k, legs * k);
    ctx.drawImage(s, half, H - legs, W - half, legs, -W * k / 2 + half * k, y + (H - legs) * k - (step < -0.3 ? k * 2 : 0), (W - half) * k, legs * k);
    ctx.restore();
  });
  ctx.restore();
}
