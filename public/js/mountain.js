// Drawing for the fallen god's quest: the place in the mountains, the golems, the climb, the god and his head's beam.
import { WORLD, LANE, GOLEMS, GOD, BEAM } from '/shared/data.js';
import { art } from './render.js';

const G = WORLD.ground, TOP = G + LANE.min - 16;
const K = 2.1; // golem: screen pixels per art pixel
const clamp01 = p => Math.max(0, Math.min(1, p)), mix = (a, b, p) => a + (b - a) * clamp01(p);
const size = (s, k) => [s.width / s.u * k, s.height / s.u * k];
function box(ctx, c, x, y, w, h) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function text(ctx, str, x, y, color = '#f4e3c1', px = 15, align = 'center') {
  ctx.font = `bold ${px}px monospace`; ctx.textAlign = align; ctx.fillStyle = '#15151f'; ctx.fillText(str, x + 2, y + 2); ctx.fillStyle = color; ctx.fillText(str, x, y);
}
// one of your parts, hanging from a pivot given in its own art pixels
function part(ctx, name, x, y, k, px, py, angle = 0, flip = false) {
  const s = art(name), [w, h] = size(s, k);
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1); ctx.rotate(angle); ctx.drawImage(s, -px * k, -py * k, w, h); ctx.restore();
}

export function drawPlace(ctx) {
  ctx.imageSmoothingEnabled = false;
  const s = art('godplace'), [w, h] = size(s, 7.5);
  ctx.drawImage(s, 0, -18, w, h);
}
// the throne at the back of his place
export function drawThrone(ctx) {
  const x = 480, y = TOP + 14, b = (c, a, t, w, h) => box(ctx, c, x + a, y + t, w, h);
  b('#43434f', -74, -12, 148, 12); b('#60607a', -62, -22, 124, 10);
  b('#43434f', -46, -168, 92, 146); b('#77768c', -38, -160, 76, 138); b('#8b3f5c', -26, -144, 52, 96);
  for (const a of [-52, 38]) { b('#43434f', a, -182, 14, 160); b('#f2c14e', a + 2, -192, 10, 10); }
  b('#f2c14e', -46, -172, 92, 6); b('#66ffe3', -7, -186, 14, 14);
  b('#77768c', -60, -70, 22, 48); b('#77768c', 38, -70, 22, 48); b('#f2c14e', -62, -74, 26, 6); b('#f2c14e', 36, -74, 26, 6); b('#a5a5b5', -38, -52, 76, 30);
}

export function drawBox(ctx, b, now) {
  const s = art('chest_box'), [w, h] = size(s, 4), y = G + b.z;
  box(ctx, 'rgba(20,10,30,0.3)', b.x - 40, y - 5, 80, 8);
  ctx.drawImage(s, b.x - w / 2, y - h, w, h);
  box(ctx, '#15151f', b.x - 27, y - h - 12, 54, 8); box(ctx, '#8fde5d', b.x - 25, y - h - 10, 50 * b.hp / GOLEMS.box, 4);
  text(ctx, 'Box', b.x, y - h - 18 - Math.abs(Math.sin(now / 300)) * 4, '#ffe03a', 14);
}
export function drawRune(ctx, x, y, k, now) {
  const s = art('red_rune'), [w, h] = size(s, k);
  ctx.save(); ctx.globalAlpha = 0.25 + Math.sin(now / 150) * 0.1; ctx.fillStyle = '#ea5648'; ctx.beginPath(); ctx.arc(x, y - h / 2, w * 0.8, 0, 7); ctx.fill(); ctx.restore();
  ctx.drawImage(s, x - w / 2, y - h, w, h);
}
// the line of power that joins the two golems
export function drawLink(ctx, x1, y1, x2, y2, now) {
  for (const [width, color, jag] of [[14, 'rgba(77,166,255,0.3)', 5], [6, '#4da6ff', 8], [2, '#e8ffff', 11]]) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x1, y1);
    for (let i = 1; i < 12; i++) ctx.lineTo(x1 + (x2 - x1) * i / 12, y1 + (y2 - y1) * i / 12 + Math.sin(now / 60 + i * 2.7) * jag);
    ctx.lineTo(x2, y2); ctx.stroke();
  }
}

export function drawGolem(ctx, g, atk, now, walking) {
  const y = G + g.z, a = atk && atk.t !== undefined ? atk : null, tell = a ? clamp01(a.t / (GOLEMS.tell * 0.7)) : 0, hit = a ? clamp01((a.t - GOLEMS.tell + 0.12) / 0.12) : 0;
  box(ctx, 'rgba(20,10,30,0.3)', g.x - 70, y - 6, 140, 10);
  if (g.hp <= 0) { // a heap of rubble
    for (const [name, dx, ang] of [['golem_leg', -60, 1.45], ['golem_arm', 50, -1.3], ['golem_body', 0, 0]]) {
      const s = art(name), [w, h] = size(s, K * (name === 'golem_body' ? 0.85 : 1));
      ctx.save(); ctx.translate(g.x + dx, y); ctx.rotate(ang); ctx.drawImage(s, -w / 2, ang ? -h / 2 - 14 : -h * 0.8, w, h * (ang ? 1 : 0.8)); ctx.restore();
    }
    return;
  }
  ctx.save(); ctx.translate(g.x, y); if (g.face > 0) ctx.scale(-1, 1); // drawn facing left
  const step = walking && !a ? Math.sin(now / 260 + g.z) : 0;
  let armA = step * 0.15, armB = -step * 0.15, liftA = Math.max(0, step) * 8, liftB = Math.max(0, -step) * 8, lean = 0;
  if (a?.kind === 'smash') { armA = armB = mix(mix(0, 2.7, tell), 0.7, hit); lean = mix(mix(0, 0.12, tell), -0.2, hit); }
  if (a?.kind === 'stomp') { liftA = mix(mix(0, 62, tell), 0, hit); armA = mix(0, -0.5, tell) * (1 - hit); armB = -armA; }
  ctx.filter = 'brightness(0.82)'; part(ctx, 'golem_leg', 24, -61 * K - liftB, K, 19, 0); part(ctx, 'golem_arm', 46, -215 - liftA / 4, K, 11, 6, armB); ctx.filter = 'none';
  part(ctx, 'golem_leg', -24, -61 * K - liftA, K, 19, 0);
  ctx.save(); ctx.translate(0, -112 + Math.abs(step) * 3); ctx.rotate(-lean); part(ctx, 'golem_body', 0, 0, K, 26, 68);
  if (a?.kind === 'laser') { const r = 3 + tell * 7 + Math.sin(now / 40) * 2; for (const ex of [20, 30]) { ctx.fillStyle = a.t < GOLEMS.tell ? '#ff5a4a' : '#e8ffff'; ctx.fillRect((ex - 26) * K - r / 2, (9 - 68) * K - r / 2, r, r); } }
  ctx.restore();
  part(ctx, 'golem_arm', -48, -215 - liftB / 4, K, 11, 6, armA);
  ctx.restore();
}
// the red warning before every golem attack
export function golemWarning(ctx, g, a, now) {
  if (!a || a.t >= GOLEMS.tell) return;
  const blink = Math.floor(now / 120) % 2 ? '#ff2a2a' : '#c51d2d', y = G + g.z;
  ctx.strokeStyle = blink; ctx.lineWidth = 5; ctx.setLineDash([16, 10]); ctx.beginPath();
  let title, help;
  if (a.kind === 'smash') {
    const left = Math.min(g.x, g.x + g.face * 230);
    box(ctx, 'rgba(255,40,40,0.3)', left, y - 38, 230, 76); ctx.rect(left, y - 38, 230, 76);
    title = 'HAND SMASH'; help = 'get out of the red area (walk or dash: Q)';
  } else if (a.kind === 'stomp') {
    for (const z of [LANE.min, 15, LANE.max]) { ctx.moveTo(0, G + z); ctx.lineTo(WORLD.w, G + z); }
    title = 'STOMP'; help = 'a wave runs along the floor: jump (Space)';
  } else {
    for (const off of [-10, 10]) { ctx.moveTo(g.x + g.face * 14 + off, G - 236 + g.z); ctx.lineTo(a.x + off, a.y + a.z); }
    title = 'EYE LASER'; help = 'hold your weapon or shield towards him to block';
  }
  ctx.stroke(); ctx.setLineDash([]);
  text(ctx, title, 480, 108, '#ff5a4a', 28); text(ctx, help, 480, 132, '#f4e3c1', 15);
}
export function drawBolts(ctx, bolts) {
  for (const [x, y, a] of bolts) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); box(ctx, 'rgba(77,166,255,0.45)', -22, -6, 44, 12); box(ctx, '#4da6ff', -18, -3, 36, 6); box(ctx, '#fff', -8, -2, 24, 3); ctx.restore(); }
}

// ---- the climb, seen from behind ----
export const laneX = lane => 480 + (lane - 1) * 130;
export function drawClimb(ctx, c, now, climber) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD.h); sky.addColorStop(0, '#3f7fd6'); sky.addColorStop(1, '#a9d4ff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = '#f4f8fb'; for (let i = 0; i < 6; i++) ctx.fillRect((i * 190 + now / 90) % 1100 - 100, 40 + (i * 97 + c.h * 4) % 500, 90, 16);
  ctx.imageSmoothingEnabled = false;
  const top = -250 + c.h * 3.1; // the higher you get, the further down he slides
  part(ctx, 'golem_body', 480, top, 9, 26, 0);
  for (const x of [360, 600]) part(ctx, 'golem_leg', x, top + 68 * 9, 9, 19, 0);
  if (c.h > 55) { const far = mix(-60, 130, (c.h - 55) / 45); part(ctx, 'golem_body', 850, far, 1.6, 26, 0); drawLink(ctx, 640, top + 230, 850, far + 45, now); }
  // the climber: hands take turns
  const x = laneX(c.lane), y = 420 + (c.hit > 0 ? Math.sin(now / 30) * 6 : 0);
  climber(x, y, c.hand);
  if (c.punch) { // his fist
    const p = c.punch.t / 0.95, px = laneX(c.punch.lane);
    if (p < 0.75 && Math.floor(now / 100) % 2) box(ctx, 'rgba(255,40,40,0.35)', px - 60, 0, 120, WORLD.h);
    else box(ctx, 'rgba(255,40,40,0.18)', px - 60, 0, 120, WORLD.h);
    const fy = p < 0.65 ? mix(-260, -120, p / 0.65) : mix(-120, 360, (p - 0.65) / 0.35);
    part(ctx, 'golem_arm', px, fy, 5.2, 11, 52);
    text(ctx, '!', px, 90, '#ff5a4a', 48);
  }
  box(ctx, '#15151f', 902, 80, 26, 380); box(ctx, '#8fde5d', 906, 456 - 3.72 * c.h, 18, 3.72 * c.h); text(ctx, 'TOP', 915, 70, '#f4e3c1', 14);
  box(ctx, 'rgba(12,8,20,0.75)', 150, 486, 660, 46);
  text(ctx, 'Climb: press A then D, then A... (your hands take turns)', 480, 505, '#f4e3c1', 15);
  text(ctx, 'Q swing left · E swing right: get out of the red column!', 480, 524, '#ffe03a', 15);
}
export const LINK_A = [250, 300], LINK_B = [800, 140];
export function drawThrow(ctx, now, flying, climber) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD.h); sky.addColorStop(0, '#3f7fd6'); sky.addColorStop(1, '#a9d4ff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.imageSmoothingEnabled = false;
  part(ctx, 'golem_body', 250, 240, 9, 26, 0);
  part(ctx, 'golem_body', 800, 70, 3, 26, 0);
  if (!flying || flying.p < 1) drawLink(ctx, ...LINK_A, ...LINK_B, now);
  climber(265, 250);
  if (flying) {
    const p = flying.p, x = mix(330, flying.x, p), y = mix(160, flying.y, p) - Math.sin(p * Math.PI) * 60;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p * 12); drawRune(ctx, 0, 20, 1.1, now); ctx.restore();
  } else drawRune(ctx, 335, 215, 1.1, now);
  text(ctx, 'Click on the line to throw the red rune at it', 480, 470, '#ffe03a', 20);
}
// how far a click is from the line
export function offLine(x, y) {
  const [ax, ay] = LINK_A, [bx, by] = LINK_B, p = clamp01(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
  return Math.hypot(x - ax - (bx - ax) * p, y - ay - (by - ay) * p);
}

// ---- the god ----
export function drawGod(ctx, k, now) {
  const y = G + k.z - k.y - Math.sin(now / 300) * 4, s = 3.4;
  box(ctx, 'rgba(20,10,30,0.3)', k.x - 40, G + k.z - 5, 80, 8);
  ctx.save(); ctx.translate(k.x, y);
  if (k.st === 'dead') { const f = clamp01(k.t / 0.8); ctx.translate(0, -20 * f + k.y * f); ctx.rotate(f * 1.5); }
  if (k.face < 0) ctx.scale(-1, 1);
  if (k.st !== 'dead') { // crackling aura
    ctx.fillStyle = 'rgba(102,255,227,0.18)'; ctx.beginPath(); ctx.ellipse(0, -75, 62 + Math.sin(now / 90) * 5, 96, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 3; i++) { const a = now / 350 + i * 2.1; part(ctx, 'god_bolt', Math.cos(a) * 66, -75 + Math.sin(a) * 60, 1.6, 6, 15, Math.sin(now / 60 + i) * 0.6); }
  }
  let armA = 0.1 + Math.sin(now / 400) * 0.08, armB = armA;
  const charging = k.st === 'tell' || k.st === 'act';
  if (charging && k.atk === 'thunder') { armA = armB = mix(0.2, 1.55, k.st === 'act' ? 1 : k.t / 0.8); }
  if (charging && k.atk === 'wave') { armA = armB = k.st === 'tell' ? mix(0, 2.6, k.t / 0.7) : mix(2.6, 0.3, k.t / 0.12); }
  if (k.atk === 'dash' && charging) armA = armB = -1;
  if (k.st === 'stun') armA = armB = 0.5;
  part(ctx, 'god_armL', -8 * s, -33 * s, s, 6, 3, armB);
  part(ctx, 'god_body', 0, 0, s, 10.5, 41);
  part(ctx, 'god_armR', 8 * s, -33 * s, s, 5, 3, -armA);
  ctx.restore();
  if (k.st === 'stun') for (let i = 0; i < 4; i++) { const a = now / 200 + i * 1.57; text(ctx, '★', k.x + Math.cos(a) * 40, y - 152 + Math.sin(a) * 9, '#ffe03a', 18); }
}
function zap(ctx, x1, y1, x2, y2, now, w) {
  for (const [width, color, jag] of [[w * 3, 'rgba(102,255,227,0.3)', 6], [w, '#66ffe3', 9], [w / 3, '#fff', 12]]) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x1, y1);
    const n = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 45));
    for (let i = 1; i < n; i++) ctx.lineTo(x1 + (x2 - x1) * i / n + Math.sin(now / 31 + i * 4.3) * jag * (y1 === y2 ? 0 : 1), y1 + (y2 - y1) * i / n + Math.cos(now / 23 + i * 3.1) * jag);
    ctx.lineTo(x2, y2); ctx.stroke();
  }
}
export function godWarningAndThunder(ctx, k, now) {
  const end = k.face > 0 ? WORLD.w : 0, high = G - 112, blink = Math.floor(now / 120) % 2 ? '#ff2a2a' : '#c51d2d';
  const red = (title, help) => { text(ctx, title, 480, 108, '#ff5a4a', 28); text(ctx, help, 480, 132, '#f4e3c1', 15); };
  const dashes = draw => { ctx.strokeStyle = blink; ctx.lineWidth = 5; ctx.setLineDash([16, 10]); ctx.beginPath(); draw(); ctx.stroke(); ctx.setLineDash([]); };
  if (k.st === 'tell' && k.atk === 'thunder') {
    for (const dx of [-30, 26]) zap(ctx, k.x + dx, G + k.z, k.x + dx * 0.4, G + k.z - mix(20, 140, k.t / 1.1), now, 5); // power rises out of the ground
    dashes(() => { ctx.moveTo(k.x, high); ctx.lineTo(end, high); ctx.moveTo(k.x, high + 30); ctx.lineTo(end, high + 30); });
    red('THUNDER BLAST', 'it flies at head height: hold C to crouch under it');
  }
  if (k.st === 'act' && k.atk === 'thunder' && (k.t < 0.45 || (k.t > 0.9 && k.t < 1.35))) { zap(ctx, k.x + k.face * 30, high, end, high, now, 16); zap(ctx, k.x + k.face * 30, high + 12, end, high + 12, now + 500, 6); }
  if (k.st === 'tell' && k.atk === 'dash') {
    box(ctx, 'rgba(255,40,40,0.25)', 0, G + k.lane - 30, WORLD.w, 60);
    dashes(() => { ctx.moveTo(k.x, G + k.lane); ctx.lineTo(k.x < 480 ? WORLD.w : 0, G + k.lane); });
    red('ENERGY DASH (x3)', 'step off the red line (W / S), jump or dash (Q)');
  }
  if (k.st === 'act' && k.atk === 'dash') zap(ctx, k.from, G + k.z - 80, k.x, G + k.z - 80, now, 12);
  if (k.st === 'tell' && k.atk === 'wave') {
    dashes(() => { for (const z of [LANE.min, 15, LANE.max]) { ctx.moveTo(0, G + z); ctx.lineTo(WORLD.w, G + z); } });
    red('ENERGY WAVES (x3)', 'jump over every wave (Space)');
  }
  if (k.st === 'act' && k.atk === 'wave') for (const dx of [-46, 46]) zap(ctx, k.x + dx * 0.5, G + k.z - 60, k.x + dx, G + k.z, now, 6);
}
export function drawEnergyWaves(ctx, waves) { // your blue wave, standing up and running
  const s = art('golem_wave'), [w, h] = size(s, 0.9);
  for (const [x, dir] of waves) for (const z of [LANE.min, 2, 32, LANE.max]) {
    ctx.save(); ctx.translate(x, G + z - w / 2); if (dir < 0) ctx.scale(-1, 1); ctx.rotate(-Math.PI / 2); ctx.drawImage(s, -w / 2, -h / 2, w, h); ctx.restore();
  }
}
export function drawGodHead(ctx, x, y, k) { const s = art('god_head'), [w, h] = size(s, k); ctx.drawImage(s, x - w / 2, y - h, w, h); }
export function drawBars(ctx, mt, left) {
  const bar = (x, w, name, hp, max) => {
    box(ctx, 'rgba(12,8,20,0.8)', x, 22, w, 50); text(ctx, name, x + w / 2, 42, '#f4e3c1', 16);
    box(ctx, '#3a1020', x + 12, 50, w - 24, 14); box(ctx, '#4da6ff', x + 12, 50, (w - 24) * hp / max, 14); box(ctx, 'rgba(255,255,255,0.35)', x + 12, 50, (w - 24) * hp / max, 4);
  };
  if (mt.phase === 'god') { bar(170, 620, 'THE FALLEN GOD', mt.god.hp, GOD.hp); text(ctx, `${Math.max(0, left)}s`, 760, 42, '#7e7e8f', 13, 'right'); }
  else if (mt.phase === 'link' || mt.phase === 'fight') mt.golems.forEach((g, i) => bar(170 + i * 320, 300, mt.phase === 'link' ? 'GOLEM (linked)' : 'GOLEM', g.hp, GOLEMS.hp));
}

// ---- the god's head in the arena: s = the one holding it ----
export function drawBeam(ctx, s, t, now) {
  const x = s.x, y = s.y + s.z - 45;
  ctx.imageSmoothingEnabled = false;
  if (t < BEAM.charge) {
    const p = t / BEAM.charge;
    ctx.fillStyle = `rgba(102,255,227,${0.15 + p * 0.3})`; ctx.beginPath(); ctx.arc(x + s.f * 20, y - 40, 14 + p * 60 + Math.sin(now / 30) * 4, 0, 7); ctx.fill();
    drawGodHead(ctx, x + s.f * 20, y - 10, 2);
    for (let i = 0; i < 10; i++) { const a = i * 0.63 + now / 90, r = 160 * (1 - (now / 400 + i / 10) % 1); ctx.fillStyle = '#e8ffff'; ctx.fillRect(x + s.f * 20 + Math.cos(a) * r, y - 40 + Math.sin(a) * r, 5, 5); }
    text(ctx, "THE GOD'S HEAD!", 480, 90, '#66ffe3', 30); text(ctx, 'Face it with a weapon or shield in your hand!', 480, 118, '#f4e3c1', 16);
    return;
  }
  const p = t - BEAM.charge, grow = clamp01(p / 0.15), fade = clamp01((BEAM.fire - p) / 0.3), from = x + s.f * 30;
  ctx.save(); ctx.globalAlpha = fade;
  // it swallows the whole arena, spreading out from the head
  const reach = grow * WORLD.w;
  for (const [h, color] of [[WORLD.h * 2, 'rgba(77,166,255,0.55)'], [WORLD.h * 0.9, 'rgba(102,255,227,0.8)'], [200, '#e8ffff'], [90, '#fff']]) {
    const hh = h + Math.sin(now / 25 + h) * 14;
    ctx.fillStyle = color; ctx.fillRect(s.f > 0 ? from : from - reach, y - hh / 2, reach, hh);
    ctx.fillRect(s.f > 0 ? from - reach * 0.5 : from, y - hh / 4, reach * 0.5, hh / 2);
    ctx.beginPath(); ctx.arc(from, y, Math.min(hh / 2, 130), 0, 7); ctx.fill();
  }
  for (let i = 0; i < 40; i++) { ctx.fillStyle = '#fff'; ctx.fillRect((i * 157 + now * 2 * s.f) % WORLD.w, (i * 83) % WORLD.h, 40, 3); }
  drawGodHead(ctx, from - s.f * 10, y + 34, 2);
  ctx.restore();
}
