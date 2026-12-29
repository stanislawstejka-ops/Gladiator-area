// The knight in the Old Street and the horse that stands up, plus the god of luck's shrine.
// Knight and horse are put together from your own drawings (horse, armor, muscle torso and arms).
import { WORLD, KNIGHT, SHRINE } from '/shared/data.js';
import { art, horse, drawFighter, drawHeld } from './render.js';
import { drawTown, drawRow } from './town.js';

const G = WORLD.ground;
const clamp = v => Math.max(0, Math.min(1, v)), mix = (a, b, p) => a + (b - a) * clamp(p);
function text(ctx, str, x, y, color = '#f4e3c1', px = 15) {
  ctx.font = `bold ${px}px monospace`; ctx.textAlign = 'center'; ctx.fillStyle = '#15151f'; ctx.fillText(str, x + 2, y + 2); ctx.fillStyle = color; ctx.fillText(str, x, y);
}
const box = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

// ---- the knight himself: a gladiator in full armor ----
const piece = (type, parts) => ({ type, parts, dur: 1 });
const KNIGHT_LOOK = { body: { head: 'flesh', torso: 'flesh', armL: 'flesh', armR: 'flesh', legL: 'flesh', legR: 'flesh' }, train: { abs: 0, chest: 0, armL: 0, armR: 0, legs: 0 }, potions: {}, weapons: {},
  armor: { helmet: piece('helm_knight', ['head']), chest: piece('gem_chest', ['torso']), greaves: piece('gem_greaves', []), boots: piece('gem_boots', []), bracersL: piece('gem_shoulders', []), bracersR: piece('gem_shoulders', []) } };
function man(ctx, { face, armed = true, raise = 0, moving = false, an = 0, mounted = false, dead = false }) {
  const level = face > 0 ? 0.25 : Math.PI - 0.25, lift = face > 0 ? -raise : raise;
  drawFighter(ctx, { x: 0, y: mounted ? 0 : -45, h: 45, z: 0, f: face, g: true, vx: moving ? face * 3 : 0, an, frame: 0, dead, bow: false, noLabel: true, act: null, rooted: 0, upper: mounted,
    parts: { head: 1, torso: 1, armL: 1, armR: 1, legL: 1, legR: 1 }, arms: { armL: [face > 0 ? 1.3 : 1.85, 'fist'], armR: [level + lift, armed ? 'lance' : 'fist'] } }, KNIGHT_LOOK, 0, false);
}
// rider and horse; origin on the ground
export function drawRider(ctx, x, y, face, gait, an) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,5,15,0.35)'; ctx.fillRect(-80, -4, 160, 8);
  horse(ctx, { an, gait, dir: face, k: 2.7 });
  box(ctx, '#b9413f', -34, -84, 68, 30); box(ctx, '#f2c14e', -34, -58, 68, 5); // saddle cloth
  ctx.translate(face * -4, -82); ctx.scale(1.4, 1.4);
  man(ctx, { face, mounted: true, raise: gait === 'run' ? 0 : 0.5 });
  ctx.restore();
}
function footman(ctx, k, t) {
  ctx.save(); ctx.translate(k.x, G + k.z);
  ctx.fillStyle = 'rgba(10,5,15,0.35)'; ctx.fillRect(-28, -3, 56, 6);
  if (k.st === 'change') { const p = clamp(k.t / 0.8); ctx.translate((k.from - k.x) * (1 - p), -Math.sin(p * Math.PI) * 130 - (1 - p) * 90); } // jumping off
  ctx.scale(1.4, 1.4);
  if (k.st === 'dead') ctx.translate(0, Math.min(1, k.t * 2) * 6);
  man(ctx, { face: k.face, armed: !['thrown', 'fetch'].includes(k.st), raise: k.st === 'aim' ? mix(0, 1.1, k.t / 0.5) : 0, moving: k.walking, an: t / 110, dead: k.st === 'dead' });
  ctx.restore();
}

// ---- the horse on two legs ----
const tints = new Map();
function hide(name, color = '#b86054', strength = 0.8) {
  if (!tints.has(name)) {
    const s = art(name), c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.u = s.u;
    const x = c.getContext('2d'); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = strength; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    tints.set(name, c);
  }
  return tints.get(name);
}
// one limb turning at its top; positive angle swings it forwards (the horse is drawn facing left)
function limb(ctx, img, x, y, w, h, angle, far) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); if (far) ctx.filter = 'brightness(0.72)';
  ctx.drawImage(img, -w / 2, -6, w, h); ctx.restore();
}
function beast(ctx, h, t) {
  const P = { arm: 0.15, arm2: -0.15, leg: 0, leg2: 0, lean: 0, head: 0 }, s = h.t, tell = clamp(s / (KNIGHT.tell * 0.7));
  const walking = h.st === 'go' || (h.st === 'idle' && h.walking);
  if (walking) { const w = Math.sin(t / 110); Object.assign(P, { leg: w * 0.45, leg2: -w * 0.45, arm: -w * 0.3 + 0.1, arm2: w * 0.3 - 0.1 }); }
  if (h.atk === 'arms' && h.st === 'tell') Object.assign(P, { arm: mix(0, 2.9, tell), arm2: mix(0, 2.6, tell), lean: mix(0, -0.15, tell) });
  if (h.atk === 'arms' && h.st === 'act') { const d = (s - 0.2) / 0.12; Object.assign(P, { arm: mix(2.9, 0.7, d), arm2: mix(2.6, 0.5, d), lean: mix(-0.15, 0.5, d) }); }
  if (h.atk === 'mud' && (h.st === 'tell' || h.st === 'act')) { // back turned: the hind leg flicks towards you
    const kick = h.st === 'act' ? Math.max(0, Math.sin(Math.min(s, 1.5) / 0.5 * Math.PI * 2 - 1.2)) : 0;
    Object.assign(P, { lean: h.st === 'act' ? 0.25 : 0.1, leg: -1.4 * kick, arm: 0.6, arm2: 0.4 });
  }
  if (h.atk === 'fire' && h.st === 'tell') Object.assign(P, { lean: mix(0, -0.3, tell), head: mix(0, 0.5, tell), arm: -0.7 * tell, arm2: -0.9 * tell });
  if (h.atk === 'fire' && h.st === 'act') Object.assign(P, { lean: 0.45, head: -0.35, arm: 0.5, arm2: 0.3 });
  if (h.st === 'stun') Object.assign(P, { lean: 0.4, head: -0.3 });

  const grow = h.st === 'change' ? clamp(s / 1.8) : 1;
  ctx.save(); ctx.translate(h.x, G + h.z - (h.y || 0));
  ctx.fillStyle = 'rgba(10,5,15,0.4)'; ctx.fillRect(-70, (h.y || 0) - 4, 140, 8);
  if (grow < 1) ctx.translate(Math.sin(t / 22) * 4, 0);
  if (h.st === 'dead') { const f = clamp(s / 0.9); ctx.translate(0, -30 * f); ctx.rotate(h.face * f * 1.5); }
  ctx.scale((h.face > 0 ? -1 : 1) * (0.55 + 0.45 * grow), 0.55 + 0.45 * grow);
  ctx.imageSmoothingEnabled = false;
  const leg = art('horse_legB');
  limb(ctx, leg, 22, -100, 56, 108, P.leg2, true);
  limb(ctx, leg, -18, -100, 56, 108, P.leg, false);
  ctx.translate(0, -96); ctx.rotate(-P.lean); // everything above the hips bends together
  box(ctx, '#15151f', 26, -10, 14, 16); for (let i = 0; i < 6; i++) box(ctx, '#272736', 30 + i * 8, -8 + i * 11 + Math.sin(t / 200 + i) * 3, 14, 16); // tail
  limb(ctx, hide('arm_muscle'), 46, -86, 34, 100, P.arm2, true);
  box(ctx, '#a35148', -28, -26, 56, 34); box(ctx, '#b86054', -38, -74, 76, 56); // belly and ribs
  ctx.drawImage(hide('torso_abs', '#b86054', 0.65), -30, -56, 60, 46);
  ctx.drawImage(hide('torso_muscle', '#b86054', 0.65), -58, -106, 116, 66); // the chest
  box(ctx, '#a35148', -20, -122, 40, 24); // neck
  for (let i = 0; i < 5; i++) box(ctx, '#272736', 6 + i * 7, -150 + i * 13, 16, 18); // mane
  ctx.save(); ctx.translate(-4, -114); ctx.rotate(P.head);
  const head = art('horse_body'), u = head.u;
  ctx.drawImage(head, 4 * u, 0, 22 * u, 20 * u, -58, -56, 80, 72); ctx.restore();
  box(ctx, '#b86054', -64, -102, 30, 28); box(ctx, '#b86054', 34, -102, 30, 28); // shoulders
  limb(ctx, hide('arm_muscle'), -50, -86, 38, 108, P.arm, false);
  ctx.restore();
  if (h.st === 'stun') for (let i = 0; i < 4; i++) { const a = t / 200 + i * 1.57; text(ctx, '★', h.x + Math.cos(a) * 44, G + h.z - 255 + Math.sin(a) * 10, '#ffe03a', 20); }
}

function fire(ctx, h, t) {
  const reach = Math.min(KNIGHT.fireReach, h.t * 620), y = G + h.z;
  for (let d = 30; d < reach; d += 14) {
    const tall = 18 + 34 * Math.abs(Math.sin(d * 0.07 + t / 70)) * (1 - d / (KNIGHT.fireReach * 1.6)), x = h.x + h.face * d;
    for (const z of [-22, 0, 22]) { box(ctx, '#e0402a', x - 8, y + z - tall, 16, tall); box(ctx, '#f4a65e', x - 5, y + z - tall * 0.7, 10, tall * 0.7); box(ctx, '#ffe03a', x - 3, y + z - tall * 0.35, 6, tall * 0.35); }
  }
  ctx.strokeStyle = '#f4a65e'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(h.x + h.face * 46, G + h.z - 190); ctx.lineTo(h.x + h.face * Math.min(reach, 110), y - 14); ctx.stroke();
}
function mud(ctx, list, t) {
  for (const [x0, tx, z, age] of list) {
    const p = clamp(age / KNIGHT.mudTime), x = x0 + (tx - x0) * p, y = G + z - 4 * 210 * p * (1 - p) - (1 - p) * 50;
    ctx.fillStyle = Math.floor(t / 100) % 2 ? 'rgba(255,42,42,0.45)' : 'rgba(197,29,45,0.3)'; ctx.beginPath(); ctx.ellipse(tx, G + z, 46, 16, 0, 0, Math.PI * 2); ctx.fill();
    box(ctx, '#4a2f22', x - 14, y - 12, 28, 24); box(ctx, '#6b4630', x - 9, y - 16, 16, 10); box(ctx, '#4a2f22', x + 10, y - 2, 10, 10);
  }
}
function lance(ctx, l, t) {
  ctx.save(); ctx.translate(l.x, G + l.z - (l.stuck ? 30 : 70));
  ctx.rotate(l.stuck ? Math.PI / 2 - l.dir * 0.5 : l.dir > 0 ? 0 : Math.PI); ctx.translate(-30, 0);
  drawHeld(ctx, 'lance'); ctx.restore();
  if (l.stuck) text(ctx, '▼', l.x, G + l.z - 110 + Math.sin(t / 150) * 5, '#ffe03a', 20);
}

// ---- warnings before each attack ----
function warning(ctx, kn, t) {
  const { h, k } = kn, red = 'rgba(255,40,40,0.28)', line = Math.floor(t / 120) % 2 ? '#ff2a2a' : '#c51d2d';
  let title, help;
  ctx.strokeStyle = line; ctx.lineWidth = 6; ctx.setLineDash([18, 10]);
  const area = (x, y, w, hh) => { ctx.fillStyle = red; ctx.fillRect(x, y, w, hh); ctx.strokeRect(x, y, w, hh); };
  if (h.st === 'tell' && h.hp > 0) {
    const y = G + h.z, front = len => Math.min(h.x, h.x + h.face * len);
    if (h.atk === 'charge') { area(Math.min(h.x, h.to), G + h.toz - 34, Math.abs(h.to - h.x), 68); title = 'CHARGE'; help = 'get off his line (walk up or down), or dash through (Q)'; }
    if (h.atk === 'stomp') { ctx.fillStyle = red; ctx.beginPath(); ctx.ellipse(h.to, G + h.toz, 120, 42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); title = 'HORSE SMASH'; help = 'leave the red circle, then hit them'; }
    if (h.atk === 'arms') { area(front(220), y - 40, 220, 80); title = 'ARM SMASH'; help = 'get out of the red area'; }
    if (h.atk === 'fire') { area(front(KNIGHT.fireReach), y - 36, KNIGHT.fireReach, 72); title = 'FIRE BREATH'; help = 'walk up or down, or get behind him'; }
    if (h.atk === 'mud') { title = 'MUD KICK'; help = 'keep moving: it lands where you were'; }
  }
  if (k?.st === 'aim') {
    ctx.beginPath(); ctx.moveTo(k.x + k.face * 40, G + k.z - 4); ctx.lineTo(k.face > 0 ? WORLD.w : 0, G + k.z - 4); ctx.stroke();
    title ||= 'LANCE THROW'; help ||= 'jump over it or step off the line, then hit him while he fetches it';
  }
  ctx.setLineDash([]);
  if (title) { text(ctx, title, 480, 112, '#ff5a4a', 28); text(ctx, help, 480, 136); }
}
function bar(ctx, x, w, name, hp, max, mark) {
  box(ctx, 'rgba(12,8,20,0.8)', x - 14, 22, w + 28, 50);
  text(ctx, name, x + w / 2, 42, '#f4e3c1', 16);
  box(ctx, '#3a1020', x, 50, w, 14); box(ctx, '#ea5648', x, 50, w * Math.max(0, hp) / max, 14);
  if (mark) box(ctx, '#ffe03a', x + w / 2 - 2, 46, 4, 22);
}

const lerp = (a, b, k) => a + (b - a) * k;
// b = latest picture, [pa, pb, p] = the two around the moment shown, me = you (already smoothed), drawMe paints you
export function drawKnightFight(ctx, b, [pa, pb, p], t, me, drawMe, others) {
  drawTown(ctx, 1800); ctx.imageSmoothingEnabled = false; drawRow(ctx, 0, WORLD.w);
  const kn = b.kn, h = { ...kn.h }, k = kn.k && { ...kn.k };
  for (const key of ['x', 'y', 'z']) h[key] = lerp(pa.kn.h[key], pb.kn.h[key], p);
  h.walking = Math.abs(pb.kn.h.x - pa.kn.h.x) > 0.3;
  if (k && pa.kn.k && pb.kn.k) { k.x = lerp(pa.kn.k.x, pb.kn.k.x, p); k.z = lerp(pa.kn.k.z, pb.kn.k.z, p); }
  warning(ctx, { h, k }, t);
  const big = () => {
    if (kn.ph === 2) return beast(ctx, h, t);
    const gait = h.atk === 'charge' && h.st === 'act' ? 'run' : h.walking ? 'walk' : 'stand';
    drawRider(ctx, h.x, G + h.z - h.y, h.face, gait, h.x / 14);
    if (h.st === 'stun') text(ctx, '★ ★ ★', h.x, G + h.z - 205, '#ffe03a', 20);
  };
  const things = [[h.z, big], [me.z, drawMe], ...others];
  if (k) things.push([k.z, () => footman(ctx, k, t)]);
  if (kn.lance) things.push([kn.lance.z, () => lance(ctx, kn.lance, t)]);
  for (const [, paint] of things.sort((a, c) => a[0] - c[0])) paint();
  if (kn.ph === 2 && h.atk === 'fire' && h.st === 'act') fire(ctx, h, t);
  mud(ctx, kn.mud, t);
}
export function drawKnightBars(ctx, kn, left) {
  if (kn.ph === 1) bar(ctx, 190, 580, 'THE KNIGHT', kn.h.hp, KNIGHT.hp, true);
  else { bar(ctx, 190, 270, 'THE HORSE', kn.h.hp, KNIGHT.horseHp); bar(ctx, 500, 270, 'THE KNIGHT', kn.k.hp, KNIGHT.hp / 2); }
  text(ctx, `${Math.max(0, left)}s`, 480, 90, '#7e7e8f', 13);
  if (kn.h.st === 'change') text(ctx, 'THE HORSE STANDS UP!', 480, 140, '#ff5a4a', 30);
}

// ---- in the Old Street (town coordinates) ----
export function drawStreetKnight(ctx, t, open) {
  if (!open) return;
  drawRider(ctx, KNIGHT.x, G, -1, 'stand', 0);
  text(ctx, 'Knight', KNIGHT.x, G - 178, '#f4e3c1', 16); text(ctx, '!', KNIGHT.x, G - 198 + Math.sin(t / 150) * 4, '#ffe03a', 30);
}
export function drawShrine(ctx, t) {
  const x = SHRINE.x;
  box(ctx, '#6c6c7e', x - 46, G - 22, 92, 22); box(ctx, '#8a8694', x - 52, G - 28, 104, 8);
  box(ctx, '#6c6c7e', x - 38, G - 100, 10, 74); box(ctx, '#6c6c7e', x + 28, G - 100, 10, 74);
  box(ctx, '#8b3f5c', x - 54, G - 116, 108, 18); box(ctx, '#8b3f5c', x - 36, G - 130, 72, 16);
  const bob = Math.round(Math.sin(t / 400) * 3); // a golden clover floats inside
  for (const [dx, dy] of [[-16, -76], [2, -76], [-16, -58], [2, -58]]) box(ctx, '#f2c14e', x + dx, G + dy + bob, 14, 14);
  box(ctx, '#ffe03a', x - 4, G - 64 + bob, 8, 8); box(ctx, '#b98430', x - 2, G - 42 + bob, 4, 14);
  text(ctx, 'God of Luck', x, G - 140, '#ffe03a', 15); text(ctx, `${SHRINE.price} gold a spin`, x, G - 6, '#f4e3c1', 12);
}
const RESULT = {
  heart: ['HEART OF THE DEVIL', 'Die in the arena and you may stand up again. It costs you later.', '#ff5a4a'],
  spear: ['A GOLDEN SPEAR', 'Huge damage, but whoever you cut hits harder for 5 seconds.', '#ffe03a'],
  nothing: ['Nothing.', 'The god keeps your gold.', '#a5a5b5'],
  more: [`${SHRINE.more} gold!`, 'You got back twice what you paid.', '#8fde5d'],
  less: [`${SHRINE.less} gold back`, 'Better than nothing.', '#f4a65e'],
};
export const SPIN = { roll: 1600, show: 4200 };
export function drawSpin(ctx, result, age) { // screen coordinates
  const keys = Object.keys(RESULT), done = age >= SPIN.roll;
  const [title, info, color] = RESULT[done ? result : keys[Math.floor(age / Math.max(60, age / 6)) % keys.length]];
  box(ctx, 'rgba(12,8,20,0.9)', 180, 120, 600, 110); box(ctx, '#f2c14e', 180, 120, 600, 4); box(ctx, '#f2c14e', 180, 226, 600, 4);
  text(ctx, title, 480, 170, done ? color : '#f4e3c1', 28);
  text(ctx, done ? info : 'The god of luck is thinking...', 480, 206, '#f4e3c1', 14);
}
