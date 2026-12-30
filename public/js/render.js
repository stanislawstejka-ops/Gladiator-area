import { WORLD, CITY, SHOPS, ARMOR, BODY, WEAPONS, ORES, CAVE_LEVELS, CAVE, LANE, POTIONS, isCentaur, kindOf, SETS } from '/shared/data.js';

import { loadSprites, url } from './sprites.js';
import { drawTown, townsfolk } from './town.js';
import { drawHorse, drawRot, drawRoots, drawLeaf, drawRitual } from './creatures.js';

const img = {};
// Hybrid rendering: upscale with hard pixel edges first, then rotate with smoothing on.
function upscale(source, n = 6) {
  const c = document.createElement('canvas'); c.width = source.width * n; c.height = source.height * n;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(source, 0, 0, c.width, c.height);
  c.u = n; return c;
}
export const load = async () => {
  for (const [name, sprite] of Object.entries(await loadSprites())) img[name] = upscale(sprite);
  img.ui_coin_big = img.ui_coin;
};
// your E button: frame 0 = waiting, frame 1 = pressed
export function drawButton(ctx, x, y, pressed, size = 64) {
  ctx.drawImage(img['button_e' + (pressed ? 1 : 0)], x - size / 2, y - size / 2, size, size);
  return { x, y, r: size / 2 };
}
const tints = new Map();
function tinted(name, color, strength = 0.7) {
  if (!color) return img[name];
  const k = name + color + strength;
  if (!tints.has(k)) {
    const s = img[name], c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.u = s.u;
    const x = c.getContext('2d'); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = strength; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    tints.set(k, c);
  }
  return tints.get(k);
}

// Placeholder pixel art for weapons (drawn pointing right from the hand). Replace with your sprites.
function pixels(rows) {
  const pal = { k: '#15151f', s: '#c9d1e0', d: '#7d879e', w: '#8a5a3a', g: '#f2c14e', r: '#b9413f' };
  const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return upscale(c);
}
const rep = (ch, n) => ch.repeat(n);
const weapons = {
  sword: pixels(['...g..............', '...g' + rep('s', 13) + '.', 'wwwg' + rep('s', 14), '...g' + rep('d', 13) + '.', '...g..............']),
  axe: pixels(['..........kss..', '.........sssss.', '........dssssss', 'wwwwwwwwwwdssss', 'wwwwwwwwwwdssss', '........dssssss', '.........sssss.']),
  hammer: pixels(['.........ddddd.', '.........dssssd', '.........dssssd', 'wwwwwwwwwdssssd', 'wwwwwwwwwdssssd', '.........dssssd', '.........ddddd.']),
  spear: pixels([rep('.', 22) + 'ss..', rep('w', 21) + 'gsssss', rep('.', 22) + 'ss..']),
  shield: pixels(['.kkkk.', 'krrrrk', 'krggrk', 'krrrrk', 'krrrrk', 'kggggk', 'kggggk', 'krrrrk', 'krrrrk', 'krrrrk', 'krggrk', 'krrrrk', 'krrrrk', 'krrrrk', 'krrrrk', '.kkkk.']),
};
weapons.lance = pixels(['.....g' + rep('.', 26), '....gg' + rep('.', 26), 'wwwwgg' + 'rrrsssrrrsssrrrsssrr' + '......', 'wwwwgg' + 'rrrsssrrrsssrrrsssrrssss..', 'wwwwgg' + 'rrrsssrrrsssrrrsssrr' + '......', '....gg' + rep('.', 26), '.....g' + rep('.', 26)]);
weapons.gold_spear = pixels([rep('.', 22) + 'gg..', rep('g', 22) + 'gggg', rep('.', 22) + 'gg..']);
weapons.devil_heart = pixels(['.kk..kk.', 'krrkkrrk', 'krsrrrrk', 'krrrrrrk', '.krrrrk.', '..krrk..', '...kk...']);
const WSIZE = { lance: [105, 22], gold_spear: [88, 10], devil_heart: [40, 36], sword: [55, 15], axe: [50, 23], hammer: [52, 24], spear: [88, 10], shield: [20, 52] };

// Where the hip sits inside each leg frame (centre of its top rows), in art pixels.
const hips = new Map();
function hipX(s) {
  if (!hips.has(s)) {
    const d = s.getContext('2d').getImageData(0, 0, s.width, s.u * 3).data; let sum = 0, n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) { sum += ((i - 3) / 4) % s.width; n++; }
    hips.set(s, n ? sum / n / s.u : s.width / s.u / 2);
  }
  return hips.get(s);
}
const LEG_ROW = { flesh: 0, iron: 1, muscle: 2, horse: 0 };
// Where the shin and foot are inside a leg pose (art pixels), so armor lines up with them.
const shapes = new Map();
function shape(s) {
  if (!shapes.has(s)) {
    const d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, W = s.width / s.u, H = s.height / s.u;
    const span = row => { const xs = []; for (let x = 0; x < W; x++) if (d[(((row * s.u + 3) * s.width) + x * s.u + 3) * 4 + 3]) xs.push(x); return xs.length ? [xs[0], xs.at(-1) + 1] : [0, W]; };
    const shin = span(Math.floor(H * 0.7)), foot = span(H - 2);
    shapes.set(s, { shin: (shin[0] + shin[1]) / 2, footL: foot[0], footR: foot[1] });
  }
  return shapes.get(s);
}
// Diamond and gem armor is painted onto the exact outline of whatever leg pose is showing: every row of the
// leg takes the colours from the matching row of your armor piece, so it never floats or leaves gaps.
function pixelsOf(s) { // read an upscaled sprite back at art resolution
  const W = s.width / s.u, H = s.height / s.u, d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data;
  return { W, H, at: (x, y) => { const i = ((y * s.u + 3) * s.width + x * s.u + 3) * 4; return d[i + 3] ? `rgb(${d[i]},${d[i + 1]},${d[i + 2]})` : null; } };
}
const fitted = new Map();
function paintRow(out, leg, src, y, sy, x0, x1, pick) {
  const cols = []; for (let x = 0; x < src.W; x++) if (src.at(x, sy)) cols.push(x);
  if (!cols.length) return;
  for (let x = x0; x < x1; x++) {
    if (!leg.at(x, y)) continue;
    out.fillStyle = src.at(cols[Math.min(cols.length - 1, Math.floor(pick(x) * cols.length))], sy);
    out.fillRect(x, y, 1, 1);
  }
}
function fittedLeg(legName, set, side, piece) { // piece: 'leg' (hip to ankle) or 'boot' (the foot)
  const key = legName + set + side + piece;
  if (!fitted.has(key)) {
    const leg = pixelsOf(img[legName]), src = pixelsOf(img[`${set}_${piece}${side}`]);
    const c = document.createElement('canvas'); c.width = leg.W; c.height = leg.H; const out = c.getContext('2d');
    const from = piece === 'leg' ? 0 : leg.H - 5, to = piece === 'leg' ? leg.H - 3 : leg.H;
    for (let y = from; y < to; y++) {
      const xs = []; for (let x = 0; x < leg.W; x++) if (leg.at(x, y)) xs.push(x);
      if (!xs.length) continue;
      const x0 = xs[0], x1 = xs.at(-1) + 1, sy = Math.min(src.H - 1, Math.floor((y - from + 0.5) / (to - from) * src.H));
      paintRow(out, leg, src, y, sy, x0, x1, x => (x - x0 + 0.5) / (x1 - x0));
    }
    fitted.set(key, upscale(c));
  }
  return fitted.get(key);
}
function fittedHips(set) { // waist plate: top of the two leg pieces side by side
  const key = 'hips' + set;
  if (!fitted.has(key)) {
    const hip = pixelsOf(img.hips), c = document.createElement('canvas'); c.width = hip.W; c.height = hip.H; const out = c.getContext('2d');
    const half = hip.W / 2;
    for (const [side, x0] of [['L', 0], ['R', half]]) {
      const src = pixelsOf(img[`${set}_leg${side}`]);
      for (let y = 0; y < hip.H; y++) paintRow(out, hip, src, y, y + 1, x0, x0 + half, x => (x - x0 + 0.5) / half);
    }
    fitted.set(key, upscale(c));
  }
  return fitted.get(key);
}
const FITTED = { diamond: true, gem: true };
const BACK = { diamond: '#4b5bab', gem: '#43434f' };
const poses = [{}, {}]; // smoothed animation state per fighter
function pose(s, i) {
  const now = performance.now(), p = poses[i];
  if (p.g === false && s.g) p.landed = now;
  p.g = s.g;
  if (Math.abs(s.vx) > 0.3) p.dir = Math.sign(s.vx); else if (!p.dir || s.g) p.dir = s.f;
  const crouched = s.h < 40 && s.h > 15, landing = now - (p.landed || -999) < 160;
  const bend = !s.g ? (s.vy < -2 ? 1 : 2) : crouched ? 2 : landing ? 1.4 : 0; // 0 straight .. 2 deep
  const dt = Math.min(50, now - (p.t || now)); p.t = now;
  p.bend = (p.bend || 0) + (bend - (p.bend || 0)) * Math.min(1, dt / 45);
  p.h = p.h === undefined ? s.h : p.h + (s.h - p.h) * Math.min(1, dt / 55);
  const dip = s.g && landing ? 6 : 0;
  return { frame: Math.round(p.bend), lift: s.h - p.h - dip, dir: p.dir }; // lift eases the hip between heights
}
const WPIX = 2;
export const art = name => img[name];
export const horse = (ctx, opts) => drawHorse(ctx, img, opts);
export const rot = (ctx, x, ground, t) => drawRot(ctx, img, x, ground, t);
export const roots = (ctx, x, ground, dir) => drawRoots(ctx, img, x, ground, dir);
export const leaf = (ctx, x, y) => drawLeaf(ctx, img, x, y);
export const ritualScene = (ctx, ritual, t, player, sound) => drawRitual(ctx, img, ritual, t, player, sound);
// Draw a weapon with its handle in the hand. (0,0) is the hand; +x points away from the handle.
function drawWeapon(ctx, w) {
  if (w === 'ak47') { // your AK: the pistol grip sits in the hand
    const s = img.ak47, k = 0.95; ctx.drawImage(s, -28.5 * k, -15 * k, s.width / s.u * k, s.height / s.u * k);
  } else if (w === 'goblin_blade') { // your blade points down on the picture: turn it away from the hand
    const s = img[w], h = s.height / s.u * 1.15, wd = s.width / s.u * 1.15;
    ctx.save(); ctx.rotate(-Math.PI / 2); ctx.drawImage(s, -wd * 0.25, -9, wd, h); ctx.restore();
  } else if (w.startsWith('axe') || w.startsWith('staff') || w === 'pickaxe') { // your art stands upright: turn it
    const s = img[w], k = w.startsWith('staff') ? 2.2 : WPIX, wd = s.width / s.u * k, h = s.height / s.u * k;
    ctx.save(); ctx.rotate(Math.PI / 2); if (w.startsWith('axe')) ctx.scale(-1, 1); ctx.drawImage(s, -wd / 2, -h + 9, wd, h); ctx.restore();
  } else if (w === 'shield') ctx.drawImage(weapons.shield, -7, -26, 20, 52);
  else { const [ww, wh] = WSIZE[w]; ctx.drawImage(weapons[w], w.endsWith('spear') ? -26 : w === 'lance' ? -18 : -9, -wh / 2, ww, wh); }
}
export const drawHeld = drawWeapon;
function fit(ctx, name, x, y, w, h) { ctx.drawImage(img[name], x, y, w, h); }
// anything flying: 0 arrow, 1 frost orb, 2 leaf, 3 bullet
export function drawShot(ctx, x, y, angle, kind) {
  if (kind === 2) return leaf(ctx, x, y);
  if (kind !== 3) return (kind ? drawOrb : drawArrow)(ctx, x, y, angle);
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(255,224,58,0.45)'; ctx.fillRect(-26, -1.5, 22, 3); ctx.fillStyle = '#ffe03a'; ctx.fillRect(-4, -2.5, 9, 5); ctx.restore();
}
export function drawArrow(ctx, x, y, angle) {
  const s = img.arrow; ctx.save(); ctx.translate(x, y); ctx.rotate(angle - Math.PI / 2); // art points down
  ctx.drawImage(s, -s.width / s.u, -s.height / s.u * 2 + 8, s.width / s.u * 2, s.height / s.u * 2); ctx.restore();
}

const P = 3; // screen pixels per art pixel
function sprite(ctx, s, x, y, ax = 0.5, ay = 0) { const w = s.width / s.u * P, h = s.height / s.u * P; ctx.drawImage(s, x - w * ax, y - h * ay, w, h); }
export function drawFighter(ctx, s, l, idx, me) {
  const color = idx ? '#4b5bab' : '#b9413f';
  const worn = key => l.armor[key]?.dur > 0 ? l.armor[key].type : null;
  const set = key => worn(key)?.split('_')[0];
  if (s.z) s = { ...s, y: s.y + s.z }; // further down the screen = closer to you
  ctx.imageSmoothingEnabled = true;
  const bodySprite = (part, fallback) => { const d = BODY[kindOf(part)][l.body[part] || 'flesh']; return tinted(d.sprite || fallback, d.tint); };
  ctx.save();
  if (s.down && !s.dead) { // lying on the floor
    ctx.translate(s.x - s.down * 22, s.y + s.h - 18); ctx.rotate(s.down * Math.PI / 2);
    s = { ...s, h: isCentaur(l) ? 65 : 45, vx: 0, g: true, frame: 0 };
  } else ctx.translate(s.x, s.y);
  if (s.dead) { ctx.translate(0, s.h - 15); ctx.rotate(-s.f * Math.PI / 2); }
  const moving = Math.abs(s.vx) > 0.3, swing = !s.g ? 0.5 : moving ? Math.sin(s.an) * 0.45 : 0;

  const an = s.frame !== undefined ? { frame: s.frame, lift: 0, dir: s.f } : pose(s, idx), hipY = s.dead ? 0 : an.lift;
  const centaur = isCentaur(l), boots = centaur ? undefined : set('boots'), greaves = centaur ? undefined : set('greaves');
  if (centaur && !s.upper) {
    ctx.save(); ctx.translate(0, s.h);
    const gait = !moving || !s.g || s.dead ? 'stand' : s.run ? 'run' : 'walk';
    drawHorse(ctx, img, { an: s.an, gait, dir: an.dir, head: false, front: s.parts.legL > 0, back: s.parts.legR > 0 });
    ctx.restore();
  }
  if (!centaur && !s.upper) for (const [part, off, dir] of [['legL', -7, 1], ['legR', 7, -1]]) {
    if (!(s.parts[part] > 0)) continue;
    const kind = l.body[part] || 'flesh', row = kind === 'flesh' ? l.train.legs : LEG_ROW[kind];
    const name = `leg${row}_${an.frame}`, leg = tinted(name, BODY.leg[kind].tint);
    const w = leg.width / leg.u * P, h = leg.height / leg.u * P;
    ctx.save(); ctx.translate(off, hipY); const kicking = s.kick > 0 && Math.sign(off) === s.f;
    ctx.rotate(kicking ? -s.f * 1.5 * Math.sin(Math.PI * s.kick) : s.legRot ?? swing * dir * (s.g ? 1 : 0.25));
    if (an.dir > 0) ctx.scale(-1, 1); // art faces left, so mirror it when heading right
    const foot = s.legRot !== undefined ? h : s.h - hipY, left = -hipX(leg) * P, top = foot - h;
    ctx.drawImage(leg, left, top, w, h);
    const fitTo = shape(img[name]), side = part.slice(-1);
    if (FITTED[greaves]) ctx.drawImage(fittedLeg(name, greaves, side, 'leg'), left, top, w, h);
    else if (greaves) { // follow the shin of whichever pose is showing
      const piece = `${greaves}_shin${side}`;
      const gh = Math.min(22, h * 0.55), cx = left + fitTo.shin * P;
      ctx.drawImage(img[piece], cx - 7, top + h - 8 - gh, 14, gh);
    }
    if (FITTED[boots]) ctx.drawImage(fittedLeg(name, boots, side, 'boot'), left, top, w, h);
    else if (boots) ctx.drawImage(img[`${boots}_bootL`], left + fitTo.footL * P - 1, top + h - 11, (fitTo.footR - fitTo.footL) * P + 2, 12);
    ctx.restore();
  }
  ctx.translate(0, hipY);
  if (s.lean) ctx.rotate(s.lean); // upper body bends around the hips
  if (!moving && s.g && !s.dead && !s.down && !s.upper && s.lean === undefined) { // standing still: slow breathing
    const breath = (1 - Math.cos(performance.now() / 1800 * Math.PI * 2 / 1.6 + idx * 2.1)) / 2;
    ctx.translate(0, -1.7 * breath); ctx.scale(1 + 0.02 * breath, 1);
  }
  // torso, hips
  if (!centaur) sprite(ctx, FITTED[greaves] ? fittedHips(greaves) : img.hips, 0, -9);
  const t = bodySprite('torso', 'torso');
  ctx.drawImage(t, -18, -46, 36, 40);
  if (l.body.torso === 'flesh') { // your abs and chest shapes, from training
    if (l.train.abs === 1) ctx.drawImage(img.abs1, -11, -26, 22, 14);
    if (l.train.abs === 2) ctx.drawImage(img.torso_abs, -14, -28, 28, 18);
    if (l.train.chest === 1) ctx.drawImage(img.chest1, -17, -45, 34, 20);
    if (l.train.chest === 2) ctx.drawImage(img.torso_muscle, -21, -47, 42, 25);
  }
  const chest = worn('chest');
  if (chest) { // armor grows with a big chest so no muscle pokes out
    const c = img[chest === 'leather_chest' ? 'leather_vest' : chest], big = l.body.torso === 'muscle' || (l.body.torso === 'flesh' && l.train.chest === 2);
    const w = chest === 'leather_chest' ? (big ? 42 : 36) : big ? 44 : 38, h = chest === 'leather_chest' ? 36 : w * c.height / c.width;
    if (FITTED[set('chest')]) { // back plate, so no skin peeks out beside the waist of the armor
      const back = tinted('torso', BACK[set('chest')], 1), cut = back.height * 0.32;
      ctx.drawImage(back, 0, cut, back.width, back.height - cut, -18, -46 + 40 * 0.32, 36, 40 * 0.68);
    }
    ctx.drawImage(c, -w / 2, -45, w, h);
  }
  ctx.fillStyle = color; ctx.fillRect(-16, -11, 32, 5); // team sash
  // the potions you carry hang from your belt
  const belt = Object.entries(l.potions).flatMap(([k, n]) => Array(Math.max(0, n)).fill(img[POTIONS[k].icon])).slice(0, 4);
  belt.forEach((p, i) => { const h = 15, w = h * p.width / p.height, x = [-17, 7, -9, -1][i]; ctx.drawImage(p, x, -8 + (i > 1 ? 2 : 0), w, h); });
  sprite(ctx, img.head, 0, -68);
  const helm = worn('helmet');
  if (helm === 'helm_knight') fit(ctx, helm, -14, -88, 26, 46);
  if (helm === 'helm_horned') fit(ctx, helm, -21, -84, 42, 42);
  if (helm === 'helm_wizard') fit(ctx, helm, -21, -90, 42, 31);

  for (const side of ['armL', 'armR']) {
    const a = s.arms[side]; if (!a) continue;
    const [angle, w] = a;
    ctx.save(); ctx.translate(side === 'armL' ? -18 : 18, -35); ctx.rotate(angle);
    const flip = Math.cos(angle) < 0;
    // weapon first, so the hand wraps over the handle
    if (w !== 'fist') { ctx.save(); ctx.translate(37, 0); ctx.rotate(-s.f * (WEAPONS[w]?.grip ?? 1)); if (s.f < 0) ctx.scale(1, -1); drawWeapon(ctx, w); ctx.restore(); }
    if (flip) ctx.scale(1, -1);
    ctx.save(); ctx.rotate(-Math.PI / 2); // arm art hangs downwards
    const lvl = l.train[side], own = (l.body[side] || 'flesh') === 'flesh' && lvl;
    const arm = own ? img[lvl === 1 ? 'arm_toned' : 'arm_muscle'] : bodySprite(side, side), aw = arm.width / arm.u * P;
    if (l.body[side] === 'rot') ctx.drawImage(arm, -12, -6, 24, 54); else ctx.drawImage(arm, -aw / 2, -5, aw, 48);
    ctx.restore();
    // the crystal hangs from your right hand, the troll's head from the other one
    for (const [what, hand] of [['crystal', s.arms.armR ? 'armR' : 'armL'], ['head', s.arms.armL ? 'armL' : 'armR']]) if (s[what] && side === hand) {
      ctx.save(); ctx.translate(37, 0); ctx.rotate(-angle + Math.sin(performance.now() / 260) * 0.12);
      if (what === 'crystal') ctx.drawImage(img.crystal, -8, -2, 17, 37);
      else { ctx.drawImage(img.troll_head, -22, 0, 44, 33); ctx.drawImage(img.troll_jaw, -22, 0, 44, 33); ctx.fillStyle = '#9c2f45'; ctx.fillRect(2, 30, 14, 5); }
      ctx.restore();
    }
    const pad = s.without ? null : set('bracers' + side.slice(-1));
    if (pad) { // armor on the arm: it turns with the arm, the way it sits on your sheets
      ctx.save(); ctx.rotate(-angle); ctx.rotate(angle - Math.PI / 2); // never mirrored: left stays left
      const name = FITTED[pad] ? `${pad}_shoulder${side.slice(-1)}` : 'leather_sleeve' + side.slice(-1), p = img[name];
      const big = l.body.torso === 'muscle' || l.train[side] === 2 || (l.body.torso === 'flesh' && l.train.chest === 2);
      const pw = big ? 23 : 19, ph = Math.min(30, pw * p.height / p.width), out = side === 'armL' ? -2 : 2; // flares outwards
      ctx.drawImage(p, out - pw / 2, -9, pw, ph);
      ctx.restore();
    }
    ctx.restore();
    if (s.without) continue;
    if (me && !s.bow && side === s.act) { ctx.fillStyle = '#f2c14e'; ctx.fillRect((side === 'armL' ? -18 : 18) + Math.cos(angle) * 40 - 3, -35 + Math.sin(angle) * 40 - 3, 6, 6); }
  }
  if (s.bow) {
    const frame = s.draw > 0.66 ? 2 : s.draw > 0.2 ? 1 : 0, b = img['bow' + frame];
    const bw = b.width / b.u * WPIX, bh = b.height / b.u * WPIX;
    ctx.save(); ctx.translate(0, -35); ctx.rotate(s.aim); ctx.translate(44, 0); ctx.scale(-1, 1);
    ctx.drawImage(b, -6, -bh / 2, bw, bh); ctx.restore();
    if (s.draw > 0 && l.arrows > 0) drawArrow(ctx, Math.cos(s.aim) * (48 - s.draw * 22), -35 + Math.sin(s.aim) * (48 - s.draw * 22), s.aim);
  }
  if (s.rooted > 0 && !s.dead) { // the roots wrap around whoever they catch
    const w = img.rootwrap, ww = 62, hh = (s.h + 52) * Math.min(1, (2 - s.rooted) * 6 + 0.3);
    ctx.drawImage(w, -ww / 2, s.h + 3 - hh - hipY, ww, hh);
  }
  ctx.restore();
  ctx.textAlign = 'center'; ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#15151f';
  if (s.lean !== undefined || s.noLabel) return;
  if (s.down && !s.dead) { // get-up bar
    ctx.fillStyle = '#15151f'; ctx.fillRect(s.x - 42, s.y - 62, 84, 12); ctx.fillStyle = '#ffe03a'; ctx.fillRect(s.x - 40, s.y - 60, 80 * s.up, 8);
    if (me) { ctx.font = 'bold 16px monospace'; ctx.fillStyle = Math.floor(performance.now() / 150) % 2 ? '#ffe03a' : '#f4e3c1'; ctx.fillText('MASH SPACE!', s.x, s.y - 68); ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#15151f'; }
  }
  ctx.fillText(me ? 'YOU' : 'RIVAL', s.x + 1, s.y - 89); ctx.fillStyle = color; ctx.fillText(me ? 'YOU' : 'RIVAL', s.x, s.y - 90);
}

function layer(paint, blur) {
  const c = document.createElement('canvas'); c.width = WORLD.w; c.height = WORLD.h; paint(c.getContext('2d'));
  if (!blur) return c;
  const small = document.createElement('canvas'); small.width = WORLD.w / 3; small.height = WORLD.h / 3;
  small.getContext('2d').drawImage(c, 0, 0, small.width, small.height);
  const out = document.createElement('canvas'); out.width = WORLD.w; out.height = WORLD.h;
  const x = out.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(small, 0, 0, out.width, out.height); return out;
}
function floor(x, a, b, top = WORLD.ground - 8) {
  x.fillStyle = a; x.fillRect(0, top, WORLD.w, WORLD.h);
  x.fillStyle = b;
  const deep = WORLD.h - top - 4;
  for (let i = 0; i < 700; i++) x.fillRect((i * 193) % WORLD.w, top + 2 + (i * 71) % deep, 8, 4);
}
const colosseum = () => layer(x => {
  x.fillStyle = '#8fc4e8'; x.fillRect(0, 0, WORLD.w, WORLD.h);
  x.fillStyle = '#c9a57a'; x.fillRect(0, 70, WORLD.w, 400);
  for (let tier = 0; tier < 3; tier++) {
    const y = 90 + tier * 110;
    x.fillStyle = '#a57f5b'; x.fillRect(0, y + 92, WORLD.w, 18);
    for (let i = 0; i < 12; i++) {
      const ax = i * 82 + 10;
      x.fillStyle = '#5b3f3a'; x.beginPath(); x.arc(ax + 30, y + 35, 30, Math.PI, 0); x.lineTo(ax + 60, y + 92); x.lineTo(ax, y + 92); x.fill();
      for (let k = 0; k < 5; k++) { x.fillStyle = ['#b9413f', '#4b5bab', '#f4a65e', '#8fde5d'][(i + k + tier) % 4]; x.fillRect(ax + 5 + k * 11, y + 62 + (k % 2) * 6, 9, 24); }
      x.fillStyle = '#e2c49a'; x.fillRect(ax + 64, y + 5, 12, 87);
    }
  }
}, true);
let arenaBg;
// Lowest art row that is part of the building itself (not a stray blade of grass or a bush).
const bases = new Map();
function baseRow(s) {
  if (!bases.has(s)) {
    const d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, W = s.width / s.u;
    let row = s.height / s.u - 1;
    for (; row > 0; row--) {
      let n = 0;
      for (let x = 0; x < W; x++) if (d[(((row * s.u + 2) * s.width) + x * s.u + 2) * 4 + 3]) n++;
      if (n >= W * 0.4) break;
    }
    bases.set(s, row + 1);
  }
  return bases.get(s);
}
// Blocky pixel hills; "depth" below 1 makes far layers scroll slower.
function hills(ctx, cam, depth, height, amp, len, seed, color, edge, trees) {
  const off = cam * depth;
  for (let i = Math.floor(off / 8); i * 8 - off < WORLD.w; i++) {
    const x = Math.floor(i * 8 - off), u = i * 8 / len + seed;
    const h = Math.round((height + Math.sin(u) * amp + Math.sin(u * 2.3 + seed) * amp * 0.35) / 8) * 8, top = WORLD.ground - h;
    ctx.fillStyle = color; ctx.fillRect(x, top, 9, h);
    ctx.fillStyle = edge; ctx.fillRect(x, top, 9, 6);
    if (trees && (i * 7) % 23 === 0) {
      ctx.fillStyle = '#5a3f36'; ctx.fillRect(x + 6, top - 12, 6, 18);
      ctx.fillStyle = '#2f7a52'; ctx.fillRect(x - 6, top - 36, 30, 24); ctx.fillRect(x, top - 46, 18, 12);
    }
  }
}
const drawFolk = (ctx, cam) => townsfolk(ctx, cam, img);
export function drawScene(ctx, phase, cam = 0) {
  if (phase !== 'city') {
    if (!arenaBg) { const bg = colosseum(); arenaBg = layer(x => { x.drawImage(bg, 0, 0); floor(x, '#e8b66d', '#c98f55', WORLD.ground + LANE.min - 16); }); }
    ctx.drawImage(arenaBg, 0, 0); return;
  }
  drawTown(ctx, cam);
  ctx.imageSmoothingEnabled = true;
  for (const s of SHOPS) {
    const im = img[s.sprite], w = im.width / im.u * s.scale, h = im.height / im.u * s.scale, x = s.bx - cam;
    if (x + w / 2 < 0 || x - w / 2 > WORLD.w) continue;
    ctx.drawImage(im, x - w / 2, WORLD.ground + 2 - baseRow(im) * s.scale, w, h);
    if (s.panel) continue; // that one has its own sign
    ctx.fillStyle = '#272736'; ctx.fillRect(s.x - cam - 66, 252, 132, 26);
    ctx.fillStyle = '#f4e3c1'; ctx.font = 'bold 17px monospace'; ctx.textAlign = 'center'; ctx.fillText(s.name, s.x - cam, 271);
  }
  drawFolk(ctx, cam);
}

const urls = new Map(); // a sprite as a picture the page can use
export function spriteUrl(name) {
  if (!urls.has(name)) { const s = img[name], c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); urls.set(name, c.toDataURL()); }
  return urls.get(name);
}
// a little picture of anything you can wear or hold, for the equipment squares
const icons = new Map();
const GEAR_SPOTS = { chest: [18, 2, 28, 30], bracersL: [0, 2, 17, 26], bracersR: [47, 2, 17, 26], greaves: [14, 30, 36, 22], boots: [14, 50, 36, 13] };
export function itemIcon(type, side = 'L') {
  const key = type + side;
  if (!icons.has(key)) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const put = (name, bx, by, bw, bh) => { const s = img[name]; if (!s) return; const k = Math.min(bw / s.width, bh / s.height), w = s.width * k, h = s.height * k; x.drawImage(s, bx + (bw - w) / 2, by + (bh - h) / 2, w, h); };
    const a = ARMOR[type];
    const pair = (name, bx, by, bw, bh) => { put(name, bx, by, bw / 2, bh); put(name.replace(/L$/, 'R'), bx + bw / 2, by, bw / 2, bh); }; // left and right
    if (SETS[type]) for (const [slot, piece] of SETS[type].pieces) { const icon = ARMOR[piece].icon, box = GEAR_SPOTS[slot]; if (slot === 'greaves' || slot === 'boots') pair(icon, ...box); else put(slot === 'bracersR' ? icon.replace(/L$/, 'R') : icon, ...box); }
    else if (a?.slot === 'greaves' || a?.slot === 'boots') pair(a.icon, 4, 4, 56, 56);
    else {
      const name = a ? (a.sided ? a.icon.replace(/L$/, side) : a.icon) : type === 'bow' ? 'bow0' : type === 'god_head' || type === 'godHead' ? 'god_head' : /axe|staff|goblin|ak47|^ore_|^pot_|^arrow$/.test(type) ? type : null;
      if (name) put(name, 4, 4, 56, 56);
      else { const n = type === 'heart' ? 'devil_heart' : type; if (weapons[n]) { const s = weapons[n], [w, h] = WSIZE[n], k = Math.min(1.5, 70 / w); x.translate(32, 32); x.rotate(n === 'shield' || n === 'devil_heart' ? 0 : -Math.PI / 4); x.drawImage(s, -w * k / 2, -h * k / 2, w * k, h * k); } }
    }
    icons.set(key, c.toDataURL());
  }
  return icons.get(key);
}

// A severed limb lying around, still holding its weapon.
export function drawDebris(ctx, d) {
  const arm = d.part.startsWith('arm');
  const def = BODY[arm ? 'arm' : 'leg'][d.kind || 'flesh'];
  const sprite = tinted(arm ? def.sprite || d.part : d.kind === 'horse' ? 'horse_legF' : `leg${LEG_ROW[d.kind || 'flesh']}_0`, def.tint);
  ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
  if (d.weapon) { ctx.save(); ctx.translate(16, 0); ctx.rotate(-0.5); drawWeapon(ctx, d.weapon); ctx.restore(); }
  ctx.rotate(-Math.PI / 2);
  const w = sprite.width / sprite.u * P; ctx.drawImage(sprite, -w / 2, -22, w, 44);
  ctx.fillStyle = '#b0305c'; ctx.fillRect(-w / 2 + 2, -24, w - 6, 5);
  ctx.restore();
}
export function drawOrb(ctx, x, y, angle) {
  const s = img.orb_fly, w = s.width / s.u * 2.5, h = s.height / s.u * 2.5;
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.drawImage(s, -w * 0.7, -h / 2, w, h); ctx.restore();
}
// Inside of a shop.
function sprAt(ctx, name, x, bottom, k) { const s = img[name], w = s.width / s.u * k, h = s.height / s.u * k; ctx.drawImage(s, x - w / 2, bottom - h, w, h); }
// An ore stuck in the floor, wall or ceiling of a level, with a health bar once it has been hit.
export const ORE_SCALE = 1.5;
export function drawOre(ctx, o, floorY, glow) {
  const s = img['ore_' + o.kind], w = s.width / s.u * ORE_SCALE, h = s.height / s.u * ORE_SCALE, y = floorY - o.y;
  ctx.save(); ctx.translate(o.x, y);
  ctx.fillStyle = 'rgba(12,8,20,0.35)'; // a small blocky hollow in the rock, a bit different for every ore
  for (let i = 0; i < 4; i++) { const n = (o.id * 37 + i * 53) % 19; ctx.fillRect(-24 + (n % 3) * 4 + i * 2, -16 + i * 8, 40 - (n % 4) * 4, 8); }
  if (glow) { ctx.strokeStyle = '#ffe03a'; ctx.lineWidth = 2; ctx.strokeRect(-25, -25, 50, 50); }
  ctx.rotate(o.rot); ctx.drawImage(s, -w / 2, -h / 2, w, h); ctx.restore();
  const max = ORES[o.kind].hits;
  if (o.hp < max) { ctx.fillStyle = '#15151f'; ctx.fillRect(o.x - 18, y + 24, 36, 8); ctx.fillStyle = '#8fde5d'; ctx.fillRect(o.x - 16, y + 26, 32 * o.hp / max, 4); }
}
// The whole shaft is painted once, then we only move the camera over it.
export const CAVE_H = CAVE.top + (CAVE_LEVELS.length - 1) * CAVE.gap + 70;
let caveArt;
function paintCave() {
  const c = document.createElement('canvas'); c.width = WORLD.w; c.height = CAVE_H; const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  const bg = img.cavebg, th = Math.round(WORLD.w * bg.height / bg.width); // your cave painting, mirrored every other tile
  for (let i = 0; i * th < CAVE_H; i++) {
    x.save(); x.translate(0, i * th); if (i % 2) { x.translate(0, th); x.scale(1, -1); } x.drawImage(bg, 0, 0, WORLD.w, th); x.restore();
  }
  CAVE_LEVELS.forEach((_, i) => { // darker and more purple the deeper you go
    x.fillStyle = `rgba(22,4,34,${0.08 + i * 0.11})`; x.fillRect(0, i ? CAVE.top + (i - 1) * CAVE.gap : 0, WORLD.w, i ? CAVE.gap : CAVE.top);
  });
  // blocky rock floors, with a hole where the ladder goes through
  const rock = (y, h, hole, seed) => {
    for (let px = 0; px < WORLD.w; px += 8) {
      if (hole !== null && Math.abs(px + 4 - hole) < 34) continue;
      const n = (px * 7 + seed * 131) % 97, jag = (n % 3) * 4;
      x.fillStyle = '#272736'; x.fillRect(px, y, 8, h + jag);
      x.fillStyle = '#606070'; x.fillRect(px, y, 8, 8);
      x.fillStyle = '#7e7e8f'; if (n % 4 === 0) x.fillRect(px, y, 8, 4);
      x.fillStyle = '#43434f'; x.fillRect(px, y + 8, 8, 8 + (n % 5) * 4);
      if (n % 11 === 0) x.fillRect(px, y + h - 14, 16, 8);
    }
  };
  rock(0, CAVE.top - CAVE.open, null, 3);
  CAVE_LEVELS.forEach((_, i) => {
    const y = CAVE.top + i * CAVE.gap, last = i === CAVE_LEVELS.length - 1;
    rock(y, last ? CAVE_H - y : CAVE.gap - CAVE.open, last ? null : CAVE.ladderX(i), i);
  });
  CAVE_LEVELS.slice(0, -1).forEach((_, i) => {
    const lx = CAVE.ladderX(i), top = CAVE.top + i * CAVE.gap - 26, bottom = CAVE.top + (i + 1) * CAVE.gap;
    x.fillStyle = '#5a3f36'; x.fillRect(lx - 22, top, 7, bottom - top); x.fillRect(lx + 15, top, 7, bottom - top);
    x.fillStyle = '#8a5a3a'; for (let y = top + 10; y < bottom; y += 18) x.fillRect(lx - 15, y, 30, 6);
  });
  // way back out to the town
  x.fillStyle = '#9fd0ec'; x.beginPath(); x.ellipse(0, CAVE.top, 70, 170, 0, Math.PI * 1.5, Math.PI * 2); x.lineTo(0, CAVE.top); x.fill();
  return c;
}
export function drawCave(ctx, camY) {
  ctx.drawImage(caveArt ||= paintCave(), 0, -camY);
  ctx.font = 'bold 15px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#272736';
  ctx.fillText('\u25c0 EXIT', 6, CAVE.top - 60 - camY);
  CAVE_LEVELS.forEach((level, i) => {
    const y = CAVE.top + i * CAVE.gap - camY, next = i < CAVE_LEVELS.length - 1;
    ctx.textAlign = 'center'; ctx.fillStyle = '#f4e3c1';
    ctx.fillText(`${i + 1}. ${level.name}`, 480, y - CAVE.open - 12); // on the ceiling of its own level
    if (next) ctx.fillText('S \u25bc', CAVE.ladderX(i) + (i % 2 ? 50 : -50), y - 8);
    if (i) ctx.fillText('W \u25b2', CAVE.ladderX(i - 1) + (i % 2 ? -50 : 50), y - 8);
  });
}
function drawSellRoom(ctx) {
  ctx.fillStyle = '#272736'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = '#43434f'; ctx.fillRect(0, 440, WORLD.w, 100);
  sprAt(ctx, 'ui_coin_big', 150, 190, 12);
  ctx.fillStyle = '#8a5a3a'; for (const y of [190, 290]) ctx.fillRect(470, y, 330, 12);
  ['ore_blue', 'ore_red', 'ore_green'].forEach((n, i) => sprAt(ctx, n, 525 + i * 110, 190, 2.4));
  ['ore_yellow', 'ore_pink'].forEach((n, i) => sprAt(ctx, n, 580 + i * 110, 290, 2.4));
  ctx.fillStyle = '#8a5a3a'; ctx.fillRect(100, 320, 320, 160); ctx.fillStyle = '#b96154'; ctx.fillRect(88, 304, 344, 20);
  sprAt(ctx, 'ui_coin_big', 160, 304, 4); sprAt(ctx, 'ui_coin_big', 198, 304, 4);
}
export function drawInterior(ctx, shop) {
  const exit = () => { // a door as tall as a grown gladiator
    if (!shop.inside?.ownDoor) { ctx.fillStyle = '#15151f'; ctx.fillRect(846, 112, 106, 368); ctx.fillStyle = '#8a5a3a'; ctx.fillRect(853, 119, 92, 361); ctx.fillStyle = '#f2c14e'; ctx.fillRect(864, 310, 10, 10); }
    ctx.fillStyle = '#f4e3c1'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center'; ctx.fillText('EXIT', shop.inside?.ownDoor ? 918 : 899, shop.inside?.ownDoor ? 62 : 103);
  };
  ctx.imageSmoothingEnabled = true;
  if (shop.id === 'sell') { drawSellRoom(ctx); return exit(); }
  if (shop.inside) { // your animated room
    const r = shop.inside, s = img[r.sprite + Math.floor(performance.now() / r.ms) % r.frames];
    ctx.fillStyle = r.wall; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(s, 0, r.y, WORLD.w, WORLD.w * s.height / s.width); ctx.imageSmoothingEnabled = true;
  } else { ctx.fillStyle = '#272736'; ctx.fillRect(0, 0, WORLD.w, WORLD.h); ctx.fillStyle = '#43434f'; ctx.fillRect(0, 440, WORLD.w, 100); const s = img.dark; ctx.drawImage(s, 40, 80, 250, 238); }
  exit();
}

// Training animations. p = progress through one repetition (0..1); 0 = resting. (x, y) = floor under the player.
export function drawExercise(ctx, kind, p, l, me, x, y) {
  const k = Math.sin(Math.PI * p); // out and back again
  const tall = isCentaur(l) ? 65 : 45, base = { ...me, x: 0, y: -tall, h: tall, f: 1, g: true, vx: 0, an: 0, dead: false, bow: false, s: 0, frame: 0, lean: 0, act: null };
  const arms = angle => Object.fromEntries(Object.keys(me.arms).map(a => [a, [typeof angle === 'function' ? angle(a) : angle, 'fist']]));
  ctx.save(); ctx.translate(x, y); ctx.scale(2.8, 2.8);
  if (kind === 'abs') { // lying on the floor, sit up
    drawFighter(ctx, { ...base, y: isCentaur(l) ? -tall : -10, frame: 2, legRot: -1.25, lean: -1.5 + k * 1.3, arms: arms(-1.1 + k) }, l, 0, true);
  } else if (kind === 'chest') { // push-up: the whole body tips around the toes
    const tilt = 0.95 + k * 0.3; // radians from upright
    ctx.translate(-55, -10); ctx.rotate(tilt);
    drawFighter(ctx, { ...base, arms: arms(Math.PI / 2 - tilt) }, l, 0, true);
  } else if (kind === 'armL' || kind === 'armR') { // one hand at a time
    const left = kind === 'armL', up = 1.55 - k * 1.9, a = left ? Math.PI - up : up, off = left ? -18 : 18; // each arm curls outwards
    drawFighter(ctx, { ...base, arms: arms(side => side === kind ? a : 1.6) }, l, 0, true);
    ctx.drawImage(img.dumbbell, off + Math.cos(a) * 40 - 17, -80 + Math.sin(a) * 40 - 10, 34, 20);
  } else { // deadlift: bend down, grab the bar, stand up
    const lean = k * 1.15, h = tall - k * 20;
    drawFighter(ctx, { ...base, y: -h, h, frame: k > 0.65 ? 2 : k > 0.3 ? 1 : 0, lean, arms: arms(Math.PI / 2 - lean) }, l, 0, true);
    const hx = Math.sin(lean) * 35, hy = -h - Math.cos(lean) * 35 + 40;
    ctx.drawImage(img.dumbbell, hx - 42, Math.min(hy, -18) - 16, 84, 34);
  }
  ctx.restore();
}
