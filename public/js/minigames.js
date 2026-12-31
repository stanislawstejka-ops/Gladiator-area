// Things you do with your own hands: the pigs' meal, the toilet, and the old master's breathing lesson.
import { WORLD, INGREDIENTS, RECIPES, SCRUB, JOBS, MASTER } from '/shared/data.js';
import { art } from './render.js';

const size = (s, k) => [s.width / s.u * k, s.height / s.u * k];
function box(ctx, color, x, y, w, h) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
function text(ctx, str, x, y, color = '#f4e3c1', px = 15) {
  ctx.font = `bold ${px}px monospace`; ctx.textAlign = 'center'; ctx.fillStyle = '#15151f'; ctx.fillText(str, x + 2, y + 2); ctx.fillStyle = color; ctx.fillText(str, x, y);
}
const inRect = (p, [x, y, w, h]) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
function button(ctx, rect, label, color, mouse) {
  const [x, y, w, h] = rect;
  box(ctx, '#15151f', x, y, w, h); box(ctx, color, x + 4, y + 4, w - 8, h - 8);
  if (inRect(mouse, rect)) box(ctx, 'rgba(255,255,255,0.18)', x + 4, y + 4, w - 8, h - 8);
  text(ctx, label, x + w / 2, y + h / 2 + 6, '#f4e3c1', 17);
}

// ---- the pigs' meal ----
const SPOTS = Object.keys(INGREDIENTS).map((id, i) => ({ id, rect: [40 + i * 98, 396, 88, 96] }));
const BOOK = [700, 110, 150, 110], SERVE = [640, 320, 200, 56], EMPTY = [120, 320, 200, 56], POT = [380, 190, 200, 190];
function food(ctx, id, x, y, s = 1) {
  const b = (c, a, d, w, h) => box(ctx, c, x + a * s, y + d * s, w * s, h * s);
  if (id === 'potato') { b('#272736', -22, -14, 44, 30); b('#b98a55', -19, -11, 38, 24); b('#8a5a3a', -8, -4, 4, 4); b('#8a5a3a', 8, 4, 4, 4); }
  else if (id === 'carrot') { b('#f08a3c', -22, -6, 30, 14); b('#f08a3c', 8, -3, 14, 8); b('#3ca370', -34, -10, 12, 6); b('#3ca370', -32, 4, 12, 6); }
  else if (id === 'corn') { b('#3ca370', -24, -2, 14, 14); b('#f2c14e', -16, -12, 34, 22); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) b('#d9a441', -12 + i * 8, -8 + j * 10, 4, 4); }
  else if (id === 'apple') { b('#272736', -18, -16, 36, 34); b('#d1454f', -15, -13, 30, 28); b('#ee8f96', -10, -9, 7, 7); b('#5a3f36', -2, -24, 4, 10); b('#3ca370', 3, -23, 10, 5); }
  else if (id === 'bread') { b('#272736', -26, -14, 52, 30); b('#c98f55', -23, -11, 46, 24); for (let i = -14; i < 20; i += 14) b('#e8c48a', i, -9, 6, 12); }
  else { b('#272736', -18, -22, 36, 42); b('#8a5a3a', -15, -19, 30, 36); b('#8fd0ec', -12, -16, 24, 12); b('#5a3f36', -15, 0, 30, 4); }
}
export function cookClick(p, job, state, send) { // returns true if the click did something
  if (state.book) { state.book = false; return true; }
  if (inRect(p, BOOK)) { state.book = true; return true; }
  if (inRect(p, SERVE) && job.pot.length) { send({ t: 'cook', serve: true }); return true; }
  if (inRect(p, EMPTY)) { send({ t: 'cook', empty: true }); return true; }
  const spot = SPOTS.find(s => inRect(p, s.rect));
  if (spot && job.pot.length < 8) { send({ t: 'cook', add: spot.id }); state.drop = { id: spot.id, at: performance.now(), x: spot.rect[0] + 44 }; return true; }
  return false;
}
export function drawCooking(ctx, t, job, state, mouse) {
  const recipe = RECIPES[job.recipe];
  box(ctx, '#43343f', 0, 0, WORLD.w, WORLD.h); for (let x = 0; x < WORLD.w; x += 64) box(ctx, '#5a3f36', x, 0, 6, 290);
  box(ctx, '#8a5a3a', 0, 280, WORLD.w, 260); box(ctx, '#b96154', 0, 280, WORLD.w, 14); for (let y = 330; y < 540; y += 52) box(ctx, '#5a3f36', 0, y, WORLD.w, 4);
  // the pot
  const [px, py] = POT;
  box(ctx, '#15151f', px - 8, py + 20, 216, 32); box(ctx, '#15151f', px + 10, py + 40, 180, 148); box(ctx, '#606070', px + 14, py + 40, 172, 144); box(ctx, '#7e7e8f', px + 26, py + 56, 14, 110);
  box(ctx, '#43434f', px - 4, py + 24, 208, 24); box(ctx, job.pot.length ? '#6e8a3a' : '#272736', px + 12, py + 28, 176, 14);
  if (job.pot.length) for (let i = 0; i < 6; i++) { const k = (t / 1100 + i / 6) % 1; box(ctx, `rgba(230,240,220,${0.7 - k * 0.7})`, px + 30 + (i * 53) % 140, py + 20 - k * 90, 9, 9); }
  if (state.drop) { const k = (performance.now() - state.drop.at) / 350; if (k < 1) food(ctx, state.drop.id, state.drop.x + (480 - state.drop.x) * k, 420 - 200 * k - Math.sin(Math.PI * k) * 90); }
  // what is in it
  job.pot.forEach((id, i) => { const x = 480 - (job.pot.length - 1) * 30 + i * 60; box(ctx, '#272736', x - 27, 124, 54, 46); food(ctx, id, x, 148, 0.7); text(ctx, String(i + 1), x, 186, '#ffe03a', 12); });
  text(ctx, job.pot.length ? 'In the pot:' : 'The pot is empty', 480, 112, '#f4e3c1', 14);
  for (const s of SPOTS) {
    const [x, y, w, h] = s.rect;
    box(ctx, '#272736', x, y, w, h); box(ctx, inRect(mouse, s.rect) ? '#606070' : '#43434f', x + 4, y + 4, w - 8, h - 8);
    food(ctx, s.id, x + w / 2, y + 40); text(ctx, INGREDIENTS[s.id], x + w / 2, y + 84, '#f4e3c1', 12);
  }
  const [bx, by, bw, bh] = BOOK;
  box(ctx, '#15151f', bx, by, bw, bh); box(ctx, '#8b3f5c', bx + 5, by + 5, bw - 10, bh - 10); box(ctx, '#f4e3c1', bx + bw - 16, by + 9, 8, bh - 18); box(ctx, '#f2c14e', bx + 24, by + 26, bw - 60, 6);
  text(ctx, 'RECIPE', bx + bw / 2 - 6, by + 60, '#f2c14e', 18); text(ctx, 'BOOK', bx + bw / 2 - 6, by + 82, '#f2c14e', 18);
  button(ctx, EMPTY, 'Empty the pot', '#43434f', mouse); button(ctx, SERVE, 'Serve the pigs', job.pot.length ? '#3f7a52' : '#43434f', mouse);
  text(ctx, `Cook "${recipe.name}" · ${JOBS.pigs.pay} gold · a wrong meal angers the pig mafia · E to leave`, 480, 34, '#f4e3c1', 15);
  if (state.book) {
    box(ctx, 'rgba(10,8,18,0.6)', 0, 0, WORLD.w, WORLD.h);
    box(ctx, '#15151f', 196, 50, 568, 440); box(ctx, '#8b3f5c', 204, 58, 552, 424); box(ctx, '#f4e3c1', 220, 70, 256, 400); box(ctx, '#e8d9b0', 484, 70, 256, 400); box(ctx, '#5a3f36', 476, 70, 8, 400);
    ctx.fillStyle = '#5a3f36'; ctx.textAlign = 'center'; ctx.font = 'bold 20px monospace'; ctx.fillText(recipe.name, 348, 120);
    ctx.font = 'bold 13px monospace'; ctx.fillText('Put them in the pot', 348, 160); ctx.fillText('one by one, in this order.', 348, 180); ctx.fillText('Then serve.', 348, 200);
    ctx.fillText('Get it wrong and the pigs', 348, 420); ctx.fillText('call their friends.', 348, 440);
    recipe.steps.forEach((id, i) => { const y = 110 + i * 56; food(ctx, id, 532, y - 4, 0.8); ctx.fillStyle = '#5a3f36'; ctx.textAlign = 'left'; ctx.font = 'bold 17px monospace'; ctx.fillText(`${i + 1}. ${INGREDIENTS[id]}`, 576, y + 2); ctx.textAlign = 'center'; });
    text(ctx, 'click to close the book', 480, 520, '#ffe03a', 16);
  }
}

// ---- the toilet: your hand, the soap and the sponge ----
const SOAP = [70, 390, 140, 90];
// dirty spots, on the seat, in the bowl, on the tank and the foot
const DIRT = [[480, 90], [420, 130], [545, 122], [352, 265], [380, 205], [480, 185], [590, 215], [608, 285], [560, 350], [470, 372], [390, 340], [455, 260], [520, 295], [485, 450]];
export function cleanUpdate(dt, job, state, mouse, keys, moved, send) {
  const h = state.hand ||= { x: mouse.x, y: mouse.y, soap: 0, rub: {} };
  const was = { x: h.x, y: h.y };
  if (moved) { h.x = mouse.x; h.y = mouse.y; }
  h.x = Math.max(30, Math.min(930, h.x + ((keys.d ? 1 : 0) - (keys.a ? 1 : 0)) * 340 * dt));
  h.y = Math.max(40, Math.min(520, h.y + ((keys.s ? 1 : 0) - (keys.up ? 1 : 0)) * 340 * dt));
  const went = Math.min(60, Math.hypot(h.x - was.x, h.y - was.y));
  if (inRect(h, SOAP) && went > 0.5) { h.lather = (h.lather || 0) + went; if (h.lather > 90) { h.soap = SCRUB.perSoap; h.lather = 0; } }
  if (!h.soap) return;
  DIRT.slice(0, SCRUB.spots).forEach(([x, y], id) => {
    if (job.clean.includes(id) || Math.hypot(h.x - x, h.y - y) > 40) return;
    h.rub[id] = (h.rub[id] || 0) + went;
    if (h.rub[id] > 170 && performance.now() - (state.sentAt || 0) > 130) { state.sentAt = performance.now(); h.rub[id] = -1e9; h.soap--; send({ t: 'scrub', id }); }
  });
}
export function drawToilet(ctx, t, job, state) {
  const h = state.hand || { x: 480, y: 300, soap: 0, rub: {} };
  box(ctx, '#43434f', 0, 0, WORLD.w, WORLD.h);
  for (let y = 0; y < WORLD.h; y += 60) for (let x = (y / 60 % 2) * 40; x < WORLD.w; x += 80) box(ctx, '#606070', x, y, 74, 54);
  const oval = (c, x, y, rx, ry) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
  box(ctx, '#272736', 362, 46, 236, 128); box(ctx, '#e8e4cf', 370, 54, 220, 112); box(ctx, '#f4f8fb', 370, 54, 220, 20); box(ctx, '#c9d1e0', 548, 84, 26, 10); // tank
  box(ctx, '#272736', 420, 390, 120, 110); box(ctx, '#e8e4cf', 428, 390, 104, 102); // foot
  oval('#272736', 480, 278, 172, 130); oval('#f4f8fb', 480, 278, 164, 122); oval('#c9d1e0', 480, 280, 112, 82); oval('#8fd0ec', 480, 292, 82, 54); oval('#c9efff', 462, 280, 34, 16);
  DIRT.slice(0, SCRUB.spots).forEach(([x, y], id) => {
    if (job.clean.includes(id)) { if ((t / 400 + id) % 3 < 1) { box(ctx, '#fff', x - 2, y - 10, 4, 20); box(ctx, '#fff', x - 10, y - 2, 20, 4); } return; }
    const left = 1 - Math.max(0, Math.min(1, (h.rub[id] || 0) / 190));
    ctx.save(); ctx.globalAlpha = 0.45 + 0.55 * left;
    for (let i = 0; i < 6; i++) oval(i % 2 ? '#6e4a3a' : '#8a6a2a', x + Math.cos(i * 2.1 + id) * 14, y + Math.sin(i * 1.7 + id) * 10, 11 - i, 9 - i * 0.8);
    ctx.restore();
  });
  // the soap dish
  const [sx, sy, sw, sh] = SOAP;
  box(ctx, '#272736', sx, sy + 34, sw, sh - 34); box(ctx, '#8a5a3a', sx + 6, sy + 40, sw - 12, sh - 46);
  box(ctx, '#272736', sx + 24, sy + 6, 92, 46); box(ctx, '#ee8f96', sx + 29, sy + 11, 82, 36); box(ctx, '#ffd0d4', sx + 36, sy + 16, 40, 8);
  text(ctx, 'Soap', sx + sw / 2, sy - 6, '#f4e3c1', 16);
  // your arm comes from below and follows wherever the hand goes
  const arm = art('armR'), ex = 480 + (h.x - 480) * 0.45, ey = 640, dx = h.x - ex, dy = h.y + 26 - ey, len = Math.hypot(dx, dy);
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(ex, ey); ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2);
  const w = arm.width / arm.u * 9; ctx.drawImage(arm, -w / 2, -10, w, len + 24); ctx.restore();
  // the sponge in it
  box(ctx, '#272736', h.x - 40, h.y - 26, 80, 52); box(ctx, '#f2c14e', h.x - 36, h.y - 22, 72, 30); box(ctx, '#3ca370', h.x - 36, h.y + 8, 72, 14);
  for (let i = 0; i < 9; i++) box(ctx, '#d9a441', h.x - 30 + (i * 23) % 62, h.y - 18 + (i * 13) % 22, 5, 5);
  for (let i = 0; i < h.soap * 4; i++) oval('rgba(244,248,251,0.9)', h.x - 34 + (i * 29) % 70, h.y - 22 + (i * 17) % 34 + Math.sin(t / 200 + i) * 2, 6, 6);
  const done = job.clean.length;
  text(ctx, `Clean the toilet · ${done}/${SCRUB.spots} · ${JOBS.toilet.pay} gold · E to leave`, 480, 30, '#f4e3c1', 17);
  text(ctx, h.soap ? `Scrub the dirt! (soap for ${h.soap} more)` : 'Rub the sponge on the soap first', 760, 500, h.soap ? '#8fde5d' : '#ffe03a', 16);
  text(ctx, 'Move your hand: mouse or W A S D', 760, 524, '#c9d1e0', 13);
}

// ---- the old master: breathe with the circle ----
export const breathPhase = t => (Math.sin(t / 520) + 1) / 2; // 0 small .. 1 big
export const breathGood = t => Math.abs(breathPhase(t) - 0.75) < 0.13;
export const LESSON = [
  'Muscle is not power.', 'The arm only obeys. Breath moves it.', 'Feel your mana. Hold it. Let it flow back.',
  'Now your body has no last step. Keep training.', 'When your arm has learned enough, the air itself will strike.', 'There is nothing left I can teach you.',
];
export function drawLesson(ctx, t, l, state) {
  box(ctx, '#272736', 0, 0, WORLD.w, WORLD.h); box(ctx, '#5a3f36', 0, 400, WORLD.w, 140);
  for (let x = 30; x < WORLD.w; x += 150) { box(ctx, '#43343f', x, 0, 12, 400); box(ctx, '#f2c14e', x + 70, 70, 16, 22); }
  const s = art('oldman'), [w, h] = size(s, 4.4);
  ctx.drawImage(s, 90, 420 - h + Math.sin(t / 700) * 3, w, h - Math.sin(t / 700) * 3);
  const p = breathPhase(t), good = breathGood(t);
  const ring = (r, color, width) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(560, 260, r, 0, Math.PI * 2); ctx.stroke(); };
  ring(30 + 0.75 * 120, '#3f7a52', 34);
  ring(30 + p * 120, good ? '#8fde5d' : '#8fd0ec', 9);
  const flash = state.breath && performance.now() - state.breath.at < 500 ? state.breath : null;
  if (flash) text(ctx, flash.ok ? 'Good.' : 'Too early or too late.', 560, 266, flash.ok ? '#8fde5d' : '#ea5648', 20);
  const max = l.focus >= MASTER.levels;
  text(ctx, `"${LESSON[l.focus] || LESSON.at(-1)}"`, 480, 52, '#f4e3c1', 19);
  text(ctx, `Mana control ${l.focus}/${MASTER.levels} · magic ${l.mana}`, 560, 440, '#66ffe3', 18);
  if (!max) {
    for (let i = 0; i < MASTER.breaths; i++) box(ctx, i < l.breath ? '#66ffe3' : '#43434f', 480 + i * 34, 456, 24, 16);
    text(ctx, 'Press Space (or click) when the ring is in the green circle · E to leave', 480, 512, '#ffe03a', 15);
  } else text(ctx, 'E to leave', 480, 512, '#ffe03a', 15);
}
