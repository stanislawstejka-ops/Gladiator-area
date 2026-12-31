// The Infinity cave seen from the side: walk any way you like, the camera follows. No edges.
import { WORLD, ORES, isCentaur } from '/shared/data.js';
import { CELL, isOpen, oreKind } from '/shared/deep.js';
import { art, drawFighter } from './render.js';

const R = 22; // how wide you are
export const newDeep = m => ({ seed: m.seed, gone: new Set(m.gone), hits: new Map(m.hits), x: CELL / 2, y: CELL / 2, face: 1, swing: -1e9, aim: null, an: 0 });
export function hitRock(d, m) { d.hits.set(m.key, m.left); if (!m.left) d.gone.add(m.key); }
const free = (d, x, y) => [[-R, -R], [R, -R], [-R, R], [R, R]].every(([a, b]) => isOpen(d.seed, Math.floor((x + a) / CELL), Math.floor((y + b) / CELL)));
export function walkDeep(d, keys, dt) {
  let dx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), dy = (keys.s ? 1 : 0) - (keys.up ? 1 : 0);
  if (dx) d.face = dx;
  const step = (keys.run ? 330 : 230) * dt / (dx && dy ? Math.SQRT2 : 1);
  if (dx && free(d, d.x + dx * step, d.y)) d.x += dx * step; else dx = 0;
  if (dy && free(d, d.x, d.y + dy * step)) d.y += dy * step; else dy = 0;
  if (dx || dy) d.an += dt * 11;
  d.moving = !!(dx || dy); d.climbing = !!dy && !dx;
}
const camera = d => [d.x - WORLD.w / 2, d.y - WORLD.h / 2];
const orePos = (d, cx, cy) => [cx * CELL + CELL / 2, cy * CELL + CELL / 2 + (isOpen(d.seed, cx, cy + 1) ? 0 : 22)];
// the ore under the mouse if you can reach it, otherwise the nearest one
export function reach(d, mouse) {
  const [ox, oy] = camera(d), list = [];
  const cx = Math.floor(d.x / CELL), cy = Math.floor(d.y / CELL);
  for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) {
    const kind = !d.gone.has(x + ',' + y) && oreKind(d.seed, x, y); if (!kind) continue;
    const [px, py] = orePos(d, x, y), dist = Math.hypot(px - d.x, py - d.y);
    if (dist < 125) list.push({ x, y, px, py, kind, dist, hover: mouse && Math.hypot(px - mouse.x - ox, py - mouse.y - oy) < 36 });
  }
  return list.find(o => o.hover) || list.sort((a, b) => a.dist - b.dist)[0] || null;
}
export const atExit = d => Math.hypot(d.x - CELL / 2, d.y - CELL / 2) < 70;
export function drawDeep(ctx, t, d, me, l, idx, mouse, swingTime) {
  const [ox, oy] = camera(d);
  ctx.fillStyle = '#15111f'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.save(); ctx.translate(-Math.round(ox), -Math.round(oy));
  const target = reach(d, mouse);
  for (let cy = Math.floor(oy / CELL) - 1; cy <= Math.floor((oy + WORLD.h) / CELL) + 1; cy++) for (let cx = Math.floor(ox / CELL) - 1; cx <= Math.floor((ox + WORLD.w) / CELL) + 1; cx++) {
    const x = cx * CELL, y = cy * CELL, n = Math.abs((cx * 7 + cy * 13) % 11), deep = Math.max(0, Math.min(1, cy / 40));
    if (isOpen(d.seed, cx, cy)) {
      ctx.fillStyle = `rgb(${62 - deep * 22},${50 - deep * 28},${70 - deep * 14})`; ctx.fillRect(x, y, CELL, CELL);
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x + n * 7, y + (n * 29) % 80, 16, 8);
      if (!isOpen(d.seed, cx, cy + 1)) { ctx.fillStyle = '#7e7e8f'; ctx.fillRect(x, y + CELL - 8, CELL, 8); }
      if (!isOpen(d.seed, cx, cy - 1)) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y, CELL, 10); ctx.fillStyle = '#606070'; for (let i = 0; i < 3; i++) ctx.fillRect(x + 8 + i * 30 + n, y, 10, 10 + (n + i * 3) % 4 * 4); }
    } else {
      ctx.fillStyle = cy < 0 ? '#2a2638' : `rgb(${96 - deep * 40},${96 - deep * 50},${112 - deep * 38})`; ctx.fillRect(x, y, CELL, CELL);
      ctx.fillStyle = 'rgba(20,10,30,0.3)'; ctx.fillRect(x + (n % 4) * 16, y + (n % 3) * 24, 40, 20); ctx.fillRect(x + (n % 5) * 14, y + 56 + (n % 2) * 16, 28, 14);
    }
    const key = cx + ',' + cy, kind = !d.gone.has(key) && oreKind(d.seed, cx, cy);
    if (kind) {
      const s = art('ore_' + kind), w = s.width / s.u * 1.6, h = s.height / s.u * 1.6, [px, py] = orePos(d, cx, cy), left = d.hits.get(key);
      if (target && target.x === cx && target.y === cy) { ctx.strokeStyle = '#ffe03a'; ctx.lineWidth = 2; ctx.strokeRect(px - 26, py - 26, 52, 52); }
      ctx.drawImage(s, px - w / 2, py - h / 2, w, h);
      if (left !== undefined) { ctx.fillStyle = '#15151f'; ctx.fillRect(px - 18, py + 24, 36, 8); ctx.fillStyle = '#8fde5d'; ctx.fillRect(px - 16, py + 26, 32 * left / ORES[kind].hits, 4); }
    }
  }
  // the way out
  ctx.fillStyle = '#9fd0ec'; ctx.beginPath(); ctx.ellipse(CELL / 2, CELL - 8, 34, 70, 0, Math.PI, 0); ctx.fill();
  // you, with the pickaxe
  const sp = Math.min(1, (t - d.swing) / swingTime), up = d.aim && sp < 1 ? Math.atan2(d.aim.py - d.y, Math.max(20, Math.abs(d.aim.px - d.x))) : 0;
  const a = sp < 1 ? up - 1.5 + sp * 2 : -0.5, mirror = v => d.face > 0 ? v : Math.PI - v, tool = me.arms.armR ? 'armR' : 'armL';
  const arms = Object.fromEntries(Object.keys(me.arms).map(k => [k, d.climbing ? [(k === 'armL' ? -1.9 : -1.25) + Math.sin(d.an) * 0.4, 'fist'] : k === tool ? [mirror(a), 'pickaxe'] : [mirror(1.3), 'fist']]));
  const tall = isCentaur(l) ? 65 : 45, scale = isCentaur(l) ? 0.62 : 0.72;
  ctx.translate(d.x, d.y + R); ctx.scale(scale, scale);
  drawFighter(ctx, { ...me, x: 0, y: -tall, h: tall, z: 0, rooted: 0, f: d.face, g: true, vx: d.moving ? d.face * 3 : 0, an: d.an, dead: false, bow: false, act: null, down: 0, kick: 0, dash: 0, noLabel: true, arms }, l, idx, true);
  ctx.restore();
  // it is dark down there
  const glow = ctx.createRadialGradient(480, 270, 90, 480, 270, 520);
  glow.addColorStop(0, 'rgba(8,4,16,0)'); glow.addColorStop(1, 'rgba(8,4,16,0.88)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  const depth = Math.max(0, Math.floor(d.y / CELL)), across = Math.floor(d.x / CELL);
  ctx.fillStyle = 'rgba(12,8,20,0.85)'; ctx.fillRect(280, 8, 400, 30);
  ctx.textAlign = 'center'; ctx.font = 'bold 15px monospace'; ctx.fillStyle = '#f4e3c1';
  ctx.fillText(`Infinity cave · depth ${depth}${depth ? '' : ' (entrance level)'} · ${across > 0 ? across + ' →' : across < 0 ? '← ' + -across : 'middle'}`, 480, 29);
  ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#c9d1e0';
  ctx.fillText('W A S D walk · Space or click mines · red from depth 9, pink from 18, blue from 30', 480, 530);
}
