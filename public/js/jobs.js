// Town jobs: the pig pen, the toilet house, the tavern spot, and what working looks like.
import { WORLD, JOBS } from '/shared/data.js';
import { art, drawFighter } from './render.js';

const G = WORLD.ground;
function put(ctx, name, x, bottom, k, flip, tall = k) {
  const s = art(name); if (!s) return;
  const w = s.width / s.u * k, h = s.height / s.u * tall;
  ctx.save(); ctx.translate(x, bottom); if (flip) ctx.scale(-1, 1); ctx.drawImage(s, -w / 2, -h, w, h); ctx.restore();
}
function sign(ctx, x, y, text) {
  ctx.fillStyle = '#272736'; ctx.fillRect(x - 70, y, 140, 26); ctx.fillStyle = '#f4e3c1'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center'; ctx.fillText(text, x, y + 18);
}
export function drawSpots(ctx, t, feeding) {
  const pigs = JOBS.pigs.x;
  put(ctx, 'pigpen', pigs, G + 2, 3.2);
  put(ctx, 'feeder', pigs - 44, G - 6, 2.6);
  for (const [dx, phase, flip] of [[-6, 0, false], [58, 1700, false]]) { // the pigs: eating all the time while somebody feeds them
    const eating = feeding ? Math.sin((t + phase) / 140) > -0.3 : Math.sin((t + phase) / 900) > 0.55;
    put(ctx, eating ? 'pig1' : 'pig0', pigs + dx + Math.sin((t + phase) / 2600) * 8, G - 9 + (eating ? 0 : Math.sin((t + phase) / 500) > 0.8 ? -2 : 0), 2.4, flip);
  }
  put(ctx, 'fence', pigs, G + 8, 3.2, false, 2.1);
  sign(ctx, pigs, 262, JOBS.pigs.name);
  put(ctx, 'outhouse', JOBS.toilet.x, G + 2, 3.2);
  sign(ctx, JOBS.toilet.x, 244, JOBS.toilet.name);
  const tx = JOBS.dishes.x, own = art('tavern'); // your tavern goes here: public/override/tavern.png
  if (own) { const w = own.width / own.u, h = own.height / own.u, k = Math.min(260 / w, 300 / h); put(ctx, 'tavern', tx, G + 2, k); }
  else { put(ctx, 'tub', tx, G + 2, 2.6); ctx.fillStyle = '#5a3f36'; ctx.fillRect(tx - 62, G - 100, 8, 102); ctx.fillStyle = '#8a5a3a'; ctx.fillRect(tx - 92, G - 118, 68, 30); ctx.fillStyle = '#f4e3c1'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center'; ctx.fillText('TAVERN', tx - 58, G - 98); }
  sign(ctx, tx, 244, JOBS.dishes.name);
}
// a fighter's arms while working
const busy = (s, angle) => ({ ...s, vx: 0, g: true, act: null, bow: false, rooted: 0, kick: 0, dash: 0, arms: Object.fromEntries(Object.keys(s.arms).map(k => [k, [angle(k === 'armR'), 'fist']])) });
// feeding the pigs happens out in the street, so your rival can watch
export function drawFeeding(ctx, t, s, l, idx, me) {
  const x = JOBS.pigs.x + 120, toss = (t % 900) / 900;
  const pose = busy({ ...s, x, f: -1 }, () => Math.PI - 0.2 + Math.sin(toss * Math.PI * 2) * 0.7);
  drawFighter(ctx, pose, l, idx, me);
  put(ctx, 'bucket', x - 30, s.y + s.z - 18, 2);
  ctx.fillStyle = '#f2c14e';
  for (let i = 0; i < 7; i++) { const k = (toss + i / 7) % 1; ctx.fillRect(x - 34 - k * 95 - (i % 3) * 4, s.y + s.z - 40 - Math.sin(k * Math.PI) * 40 + k * 64, 4, 4); }
}
// washing up and scrubbing happen indoors: the whole screen shows your own work
export function drawWorkRoom(ctx, t, id, s, l, idx) {
  const inn = id === 'dishes' && art('tavern_in');
  if (inn) ctx.drawImage(inn, 0, 0, WORLD.w, WORLD.w * inn.height / inn.width);
  else {
    ctx.fillStyle = id === 'dishes' ? '#43343f' : '#43434f'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    ctx.fillStyle = id === 'dishes' ? '#5a3f36' : '#606070'; // boards in the kitchen, tiles in the privy
    if (id === 'dishes') for (let x = 0; x < WORLD.w; x += 64) ctx.fillRect(x, 0, 6, 430);
    else for (let y = 20; y < 430; y += 48) for (let x = (y / 48 % 2) * 32; x < WORLD.w; x += 64) ctx.fillRect(x, y, 58, 42);
    ctx.fillStyle = '#272736'; ctx.fillRect(0, 430, WORLD.w, 110);
  }
  const scrub = Math.sin(t / 110), me = busy({ ...s, x: 0, y: -(s.h || 45), z: 0, f: 1, an: 0, frame: 0, dead: false, down: 0, noLabel: true, inside: null }, right => (right ? 0.75 : 1.15) + scrub * (right ? 0.3 : -0.2));
  ctx.save(); ctx.translate(360, 480); ctx.scale(2.8, 2.8); drawFighter(ctx, me, l, idx, true); ctx.restore();
  if (id === 'dishes') {
    ctx.fillStyle = '#5a3f36'; ctx.fillRect(430, 420, 260, 14); ctx.fillRect(445, 434, 12, 50); ctx.fillRect(662, 434, 12, 50);
    put(ctx, 'tub', 505, 422, 3.4);
    put(ctx, 'plate', 462 + scrub * 9, 332 + Math.cos(t / 110) * 5, 3);
    for (let i = 0; i < 6; i++) put(ctx, 'plate', 645, 420 - i * 8, 3);
    ctx.fillStyle = '#f4f8fb';
    for (let i = 0; i < 9; i++) { const k = (t / 1400 + i / 9) % 1; ctx.fillRect(465 + (i * 37) % 90 + Math.sin(t / 300 + i) * 5, 350 - k * 90, 7 - k * 4, 7 - k * 4); }
  } else {
    put(ctx, 'toilet', 530, 482, 4.4);
    ctx.save(); ctx.translate(480 + scrub * 24, 400); ctx.rotate(-0.7 + scrub * 0.15); put(ctx, 'brush', 0, 30, 3.6); ctx.restore();
    put(ctx, 'bucket', 660, 482, 3.6);
    ctx.fillStyle = '#8fded0'; for (let i = 0; i < 6; i++) { const k = (t / 700 + i / 6) % 1; ctx.fillRect(505 + (i * 29) % 70, 405 - k * 40, 5, 5); }
  }
}
export function drawProgress(ctx, id, p) {
  ctx.fillStyle = '#15151f'; ctx.fillRect(300, 36, 360, 60);
  ctx.fillStyle = '#f4e3c1'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center';
  ctx.fillText(`${JOBS[id].name} · ${JOBS[id].pay} gold · E to stop`, 480, 58);
  ctx.fillStyle = '#43434f'; ctx.fillRect(320, 68, 320, 16); ctx.fillStyle = '#3ca370'; ctx.fillRect(320, 68, 320 * Math.min(1, p), 16);
}
