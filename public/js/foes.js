// The pig mafia and the cave ambushes: scenery, monsters and bars. Monsters are built from your drawings
// (the orc and its clubs, the goblin, the troll, the AK) and the pigs from the job props.
import { WORLD, LANE, FOE } from '/shared/data.js';
import { art } from './render.js';
import { drawTroll } from './quest.js';
import { drawTown } from './town.js';

const G = WORLD.ground;
const size = (s, k) => [s.width / s.u * k, s.height / s.u * k];
function stand(ctx, name, x, bottom, k, mirror) {
  const s = art(name), [w, h] = size(s, k);
  ctx.save(); ctx.translate(x, bottom); if (mirror) ctx.scale(-1, 1); ctx.drawImage(s, -w / 2, -h, w, h); ctx.restore();
}
// the orc is drawn facing right here: the body picture faces left, the clubs already point forward
function orc(ctx, k, swing, spiked, legs = true) {
  const body = art('orc_body'), [w, h] = size(body, k);
  const arm = (name, x, angle, dim) => {
    const a = art(name), [aw, ah] = size(a, k);
    ctx.save(); ctx.translate(x, -h + 15 * k); ctx.rotate(angle); if (dim) ctx.globalAlpha *= 0.85; ctx.drawImage(a, -3.5 * k, -2 * k, aw, ah); ctx.restore();
  };
  arm('orc_arm', -5 * k, 0.15, true);
  ctx.save(); ctx.scale(-1, 1);
  if (legs) ctx.drawImage(body, -w / 2, -h, w, h); else ctx.drawImage(body, 0, 0, body.width, body.height * 0.68, -w / 2, -h, w, h * 0.68);
  ctx.restore();
  arm(spiked ? 'orc_spiked' : 'orc_club', 2 * k, swing, false);
}
const swingOf = f => f.st === 'tell' ? Math.min(1, f.t / 0.35) * 2.5 : f.st === 'act' ? 2.5 + Math.min(1, f.t / 0.2) * 2.4 : -0.15;
function goblin(ctx, f, t, rider) {
  const s = art(f.id % 2 ? 'goblin_dark' : 'goblin'), k = 2.1, [w, h] = size(s, k), lunge = f.st === 'act' ? 14 : f.st === 'tell' ? -6 : 0;
  const step = f.st === 'walk' && !rider ? Math.round(Math.abs(Math.sin(t / 80 + f.id)) * 5) : 0;
  if (rider) ctx.drawImage(s, 0, 0, s.width, s.height * 0.68, -w / 2 + lunge, -h * 0.68, w, h * 0.68);
  else ctx.drawImage(s, -w / 2 + lunge, -h - step, w, h);
  const a = f.st === 'tell' ? -2.2 : f.st === 'act' ? -0.1 : -0.8; // his knife
  ctx.save(); ctx.translate(14 + lunge, (rider ? -28 : -40) - step); ctx.rotate(a); ctx.fillStyle = '#5a3f36'; ctx.fillRect(0, -3, 10, 6); ctx.fillStyle = '#c9d1e0'; ctx.fillRect(10, -3, 24, 5); ctx.fillRect(34, -2, 5, 3); ctx.restore();
}
const pigFrame = (f, t) => f.st === 'walk' ? (Math.sin(t / 90 + f.id * 2) > 0 ? 'pig1' : 'pig0') : f.st === 'sleep' || f.st === 'tell' ? 'pig1' : 'pig0';
function mafia(ctx, f, t) { // drawn facing right
  const asleep = f.st === 'sleep', kick = f.st === 'act' ? Math.sin(t / 25) * 3 : 0;
  ctx.save(); if (asleep) ctx.scale(1.08, 0.86 + Math.sin(t / 300) * 0.03);
  stand(ctx, pigFrame(f, t), 0, 0, 5.4, true);
  const hx = 40, hy = asleep || f.st === 'tell' ? -66 : -82; // the hat of a boss, and dark glasses
  ctx.fillStyle = '#15151f'; ctx.fillRect(hx - 30, hy, 62, 8); ctx.fillRect(hx - 18, hy - 22, 38, 24); ctx.fillStyle = '#9c2f45'; ctx.fillRect(hx - 18, hy - 8, 38, 6);
  if (!asleep) { ctx.fillStyle = '#15151f'; ctx.fillRect(hx - 6, hy + 18, 34, 8); ctx.fillStyle = '#c9d1e0'; ctx.fillRect(hx + 2, hy + 20, 6, 2); }
  const gun = art('ak47'), [w, h] = size(gun, 1.25);
  ctx.save(); ctx.translate(30 - kick, -34); if (asleep) ctx.rotate(0.5); ctx.drawImage(gun, -w * 0.25, -h / 2, w, h); ctx.restore();
  if (f.st === 'act' && Math.floor(t / 50) % 2) { ctx.fillStyle = '#ffe03a'; ctx.fillRect(30 + w * 0.73 - kick, -40, 16, 12); }
  ctx.restore();
}
function creature(ctx, f, t) {
  const right = f.face > 0, mirror = () => { if (!right) ctx.scale(-1, 1); };
  if (f.kind === 'pig') return stand(ctx, pigFrame(f, t), 0, 0, 2.7, right);
  if (f.kind === 'mafia') { mirror(); return mafia(ctx, f, t); }
  mirror();
  if (f.kind === 'goblin') return goblin(ctx, f, t);
  if (f.kind === 'orc') { if (f.st === 'walk') ctx.translate(0, -Math.abs(Math.sin(t / 130 + f.id)) * 5); return orc(ctx, 3.1, swingOf(f), f.id % 2); }
  const orcish = f.kind === 'orcrider', run = f.st === 'act' || f.st === 'walk', hop = run ? Math.abs(Math.sin(t / (f.st === 'act' ? 50 : 110))) * 6 : 0;
  ctx.translate(0, -hop);
  ctx.save(); ctx.translate(-4, orcish ? -36 : -32); if (orcish) orc(ctx, 3, swingOf(f), f.id % 2 === 0, false); else goblin(ctx, f, t, true); ctx.restore();
  stand(ctx, run && Math.floor(t / 90) % 2 ? 'pig1' : 'pig0', 6, 0, orcish ? 4.4 : 4, true);
}
export function drawFoe(ctx, f, t) {
  const k = FOE[f.kind], fall = f.st === 'dead' ? Math.min(1, f.t / 0.5) : 0, y = G + f.z - f.y;
  if (f.kind === 'troll') {
    ctx.save(); ctx.translate(f.x, G + f.z); ctx.scale(0.62, 0.62); ctx.translate(-f.x, -G - f.z);
    drawTroll(ctx, { x: f.x, y: 0, z: f.z, face: f.face, t: f.t, st: f.st === 'walk' ? 'idle' : f.st, atk: 'smash' }, t, f.st === 'walk');
    ctx.restore();
  } else {
    ctx.save(); ctx.translate(f.x, y);
    ctx.fillStyle = 'rgba(10,5,15,0.35)'; ctx.fillRect(-k.hw, f.y - 4, k.hw * 2, 8);
    if (fall) { ctx.globalAlpha = 1 - Math.max(0, f.t - 1) ; ctx.translate(0, -k.hw * 0.6 * fall); ctx.rotate(-f.face * fall * 1.5); }
    ctx.imageSmoothingEnabled = false;
    creature(ctx, f, t);
    ctx.restore();
  }
  if (f.st === 'dead') return;
  ctx.textAlign = 'center';
  if (f.kind !== 'mafia' && f.hp < k.hp) { ctx.fillStyle = '#15151f'; ctx.fillRect(f.x - 26, y - k.h - 16, 52, 8); ctx.fillStyle = '#ea5648'; ctx.fillRect(f.x - 24, y - k.h - 14, 48 * f.hp / k.hp, 4); }
  if (f.st === 'tell') { ctx.font = 'bold 30px monospace'; ctx.fillStyle = '#ffe03a'; ctx.fillText('!', f.x, y - k.h - 22); }
  if (f.st === 'sleep') { ctx.font = 'bold 26px monospace'; ctx.fillStyle = '#f4e3c1'; for (let i = 0; i < 3; i++) { const p = (t / 900 + i / 3) % 1; ctx.fillText('Z', f.x + f.face * 30 + p * 40, y - k.h - 10 - p * 46); } }
}
export function drawBullets(ctx, list) {
  for (const [x, y] of list) { ctx.fillStyle = 'rgba(255,150,40,0.5)'; ctx.fillRect(x - 14, y - 2, 28, 4); ctx.fillStyle = '#ffe03a'; ctx.fillRect(x - 5, y - 4, 10, 8); }
}
// fists past all limits
export function drawShocks(ctx, list, t) {
  for (const [x, z, dir] of list || []) for (let i = 0; i < 3; i++) {
    ctx.save(); ctx.globalAlpha = 0.85 - i * 0.25; ctx.translate(x - dir * i * 26, G + z - 34); ctx.scale(dir, 1);
    ctx.strokeStyle = i ? '#8fded0' : '#f4f8fb'; ctx.lineWidth = 7 - i * 2; ctx.beginPath(); ctx.arc(-20, 0, 34 - i * 5, -1.2, 1.2); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#c9b7a0'; ctx.fillRect(x - dir * (i * 30 + (t / 20 % 12)), G + z - 6 - (i % 2) * 8, 8, 6);
  }
}
// where it happens: behind the pig farm, or deep under ground
export function drawPackPlace(ctx, kind) {
  if (kind === 'pig') {
    drawTown(ctx, 2200);
    ctx.fillStyle = '#6e4a3a'; ctx.fillRect(0, G + LANE.min - 16, WORLD.w, WORLD.h);
    ctx.fillStyle = '#563830'; for (let i = 0; i < 260; i++) ctx.fillRect((i * 193) % WORLD.w, G + LANE.min - 8 + (i * 71) % 100, 12, 5);
    ctx.fillStyle = '#8a5a3a'; for (let x = 0; x < WORLD.w; x += 70) ctx.fillRect(x, G + LANE.min - 70, 10, 62);
    ctx.fillRect(0, G + LANE.min - 58, WORLD.w, 8); ctx.fillRect(0, G + LANE.min - 34, WORLD.w, 8);
    return;
  }
  const bg = art('cavebg'), h = WORLD.w * bg.height / bg.width;
  ctx.fillStyle = '#1d1626'; ctx.fillRect(0, 0, WORLD.w, WORLD.h); ctx.drawImage(bg, 0, WORLD.h - h, WORLD.w, h);
  ctx.fillStyle = 'rgba(22,4,34,0.45)'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = '#43434f'; ctx.fillRect(0, G + LANE.min - 16, WORLD.w, WORLD.h);
  ctx.fillStyle = '#606070'; for (let i = 0; i < 200; i++) ctx.fillRect((i * 193) % WORLD.w, G + LANE.min - 12 + (i * 71) % 110, 14, 6);
  ctx.fillStyle = '#2f7a52'; // the bushes they jumped out of
  for (const x of [20, 900]) for (const [dx, dy, r] of [[0, 0, 34], [30, 10, 26], [-28, 12, 24]]) { ctx.beginPath(); ctx.arc(x + dx, G + LANE.min - 30 + dy, r, 0, 7); ctx.fill(); }
}
export function drawPackBars(ctx, kind, foes, left, t) {
  const boss = foes.find(f => f.kind === 'mafia'), alive = foes.filter(f => f.st !== 'dead').length;
  ctx.fillStyle = 'rgba(12,8,20,0.8)'; ctx.fillRect(170, 22, 620, boss ? 50 : 32);
  ctx.textAlign = 'center'; ctx.fillStyle = '#f4e3c1'; ctx.font = 'bold 17px monospace';
  ctx.fillText(kind === 'pig' ? `THE PIG MAFIA · ${alive} left` : `AMBUSH! ${alive} left`, 480, 44);
  if (boss) { ctx.fillStyle = '#3a1020'; ctx.fillRect(190, 52, 580, 12); ctx.fillStyle = '#ea5648'; ctx.fillRect(190, 52, 580 * boss.hp / FOE.mafia.hp, 12); }
  ctx.fillStyle = '#7e7e8f'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'right'; ctx.fillText(`${Math.max(0, left)}s`, 772, 43);
  if (boss?.st === 'sleep') { ctx.textAlign = 'center'; ctx.fillStyle = '#ffe03a'; ctx.font = 'bold 20px monospace'; ctx.fillText('HE IS TIRED: HIT HIM!', 480, 104); }
}
