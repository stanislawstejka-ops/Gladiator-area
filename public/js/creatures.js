// The horse, roots, leaves and the witch's operation, all built from your drawings.
const K = 1.8; // screen pixels per art pixel for the horse
const size = (s, k) => [s.width / s.u * k, s.height / s.u * k];
// Walk = four beats, run = gallop: front pair together, back pair half a turn later.
const BEAT = { walk: { nearF: 0, farB: 0.5, farF: 1, nearB: 1.5, amp: 0.38 }, run: { nearF: 0, farF: 0.25, nearB: 1, farB: 1.25, amp: 0.75 }, stand: { nearF: 0, farF: 0, nearB: 0, farB: 0, amp: 0 } };
const dark = new Map();
function shade(s) { // the legs on the far side are a bit darker
  if (!dark.has(s)) {
    const c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.u = s.u;
    const x = c.getContext('2d'); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(40,10,30,0.35)'; x.fillRect(0, 0, c.width, c.height);
    dark.set(s, c);
  }
  return dark.get(s);
}
// Origin: on the ground, under the spot where a rider's body goes. Faces left unless dir > 0.
export function drawHorse(ctx, img, { an = 0, gait = 'stand', dir = -1, head = true, front = true, back = true, k = K }) {
  const beat = BEAT[gait], phase = an * (gait === 'run' ? 0.55 : 0.8), bob = gait === 'run' ? Math.abs(Math.sin(phase)) * 5 : gait === 'walk' ? Math.abs(Math.sin(phase * 2)) * 1.5 : 0;
  const px = x => (x - 29) * k, py = y => (y - 48) * k - bob;
  const leg = (name, pivot, at, far) => {
    const s = far ? shade(img[name]) : img[name], [w, h] = size(s, k), a = Math.sin(phase + at * Math.PI) * beat.amp;
    const left = name === 'horse_legF' ? 21 : 43;
    ctx.save(); ctx.translate(px(pivot + (far ? 4 : 0)), py(25) - (far ? 3 : 0)); ctx.rotate(a); ctx.drawImage(s, (left - pivot) * k, (21 - 25) * k, w, h + bob); ctx.restore();
  };
  ctx.save(); if (dir > 0) ctx.scale(-1, 1);
  if (front) leg('horse_legF', 27, beat.farF, true);
  if (back) leg('horse_legB', 49, beat.farB, true);
  const body = img[head ? 'horse_body' : 'horse_trunk'], [w, h] = size(body, k);
  ctx.drawImage(body, px(0), py(0), w, h);
  if (front) leg('horse_legF', 27, beat.nearF, false);
  if (back) leg('horse_legB', 49, beat.nearB, false);
  ctx.restore();
}
export function drawRot(ctx, img, x, ground, t, k = 2.4) { // the creature sways while it waits
  const [w, h] = size(img.rot, k);
  ctx.save(); ctx.translate(x, ground); ctx.rotate(Math.sin(t / 420) * 0.08); ctx.drawImage(img.rot, -w / 2, -h, w, h); ctx.restore();
}
// Roots on their way: the tip plus a trail behind it.
export function drawRoots(ctx, img, x, ground, dir) {
  const [w, h] = size(img.roots, 2.2);
  for (let i = 3; i >= 0; i--) {
    ctx.save(); ctx.globalAlpha = 1 - i * 0.22; ctx.translate(x - dir * i * 46, ground + 4); if (dir < 0) ctx.scale(-1, 1);
    const grow = i ? 0.8 : 1 + Math.sin(performance.now() / 40) * 0.12;
    ctx.drawImage(img.roots, -w / 2, -h * grow, w, h * grow); ctx.restore();
  }
}
export function drawLeaf(ctx, img, x, y) {
  const [w, h] = size(img.leaf, 2);
  ctx.save(); ctx.translate(x, y); ctx.rotate(performance.now() / 60); ctx.drawImage(img.leaf, -w / 2, -h / 2, w, h); ctx.restore();
}

// ---- the operation: 0-2.6 s the witch cuts the creature, 2.6-4.6 s the part clicks onto you ----
export const RITUAL = { cut: 2.6, click: 4.3, end: 5.8 };
const ease = p => p * p * p; // slow, then snap
// The knife drawing is a sleeve and a fist with a cleaver: the sleeve is stretched from the shoulder to the wrist.
function knifeArm(ctx, s, sx, sy, hx, hy, tilt, k = 4.6) {
  const u = s.u, dx = hx - sx, dy = hy - sy, len = Math.hypot(dx, dy);
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.atan2(dy, dx) - Math.atan2(19, 3)); // the sleeve leans a little in the art
  ctx.scale(1, len / (Math.hypot(19, 3) * k)); ctx.drawImage(s, 19 * u, 0, 11 * u, 21 * u, -4 * k, -1 * k, 11 * k, 21 * k); ctx.restore();
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(tilt); ctx.drawImage(s, 0, 20 * u, 35 * u, 9 * u, -26 * k, -1 * k, 35 * k, 9 * k); ctx.restore();
}

export function drawRitual(ctx, img, ritual, t, player, sound) {
  const { kind, side, before, after } = ritual;
  const play = (mark, name) => { if (t >= mark && !ritual.done.has(mark)) { ritual.done.add(mark); sound(name); } };
  ctx.fillStyle = '#5e5d67'; ctx.fillRect(0, 0, 960, 540); ctx.fillStyle = '#43434f'; ctx.fillRect(0, 290, 960, 250);
  ctx.textAlign = 'center'; ctx.font = 'bold 22px monospace'; ctx.fillStyle = '#f4e3c1';
  if (t < RITUAL.cut) {
    const chop = (t % 0.45) / 0.45, down = chop < 0.6 ? 0 : (chop - 0.6) / 0.4, cut = t > RITUAL.cut - 0.55;
    for (let i = 0; i < 5; i++) play(0.45 * i + 0.4, 'flesh');
    const [bw, bh] = size(img.witch_body, 4.6), [tw, th] = size(img.witch_table, 6);
    ctx.drawImage(img.witch_table, 320, 500 - th, tw, th);
    const top = 500 - th + 50; // the creature lies on the table
    if (kind === 'horse') {
      const off = cut ? Math.min(1, (t - RITUAL.cut + 0.55) * 3) : 0;
      ctx.save(); ctx.translate(500, top);
      drawHorse(ctx, img, { front: !cut, back: !cut, k: 3 });
      if (cut) for (const [name, x] of [['horse_legF', -12], ['horse_legB', 54]]) { const [w, h] = size(img[name], 3); ctx.drawImage(img[name], x + off * 60, -h + off * 90, w, h); }
      ctx.restore();
    } else {
      const [w, h] = size(img.rot, 4), [rw, rh] = size(img.rot_arm, 4);
      ctx.save(); ctx.translate(520, top - 25); ctx.rotate(Math.PI / 2); ctx.drawImage(img.rot, -w / 2, -h / 2, w, h); ctx.restore();
      if (cut) { const off = Math.min(1, (t - RITUAL.cut + 0.55) * 3); ctx.save(); ctx.translate(520, top + off * 70); ctx.rotate(Math.PI / 2); ctx.drawImage(img.rot_arm, -rw / 2, -rh / 2, rw, rh); ctx.restore(); }
    }
    // she stands at the end of the table, turned towards it, and swings from her own shoulder
    ctx.save(); ctx.translate(660 + bw, 490 - bh); ctx.scale(-1, 1); ctx.drawImage(img.witch_body, 0, 0, bw, bh); ctx.restore();
    const swing = down * down;
    knifeArm(ctx, img.witch_knife, 660 + bw - 20 * 4.6, 490 - bh + 21 * 4.6, 645 - swing * 40, 150 + swing * 95, 0.35 - swing * 0.6);
    if (down > 0.7) { ctx.fillStyle = kind === 'horse' ? '#c53a4c' : '#8fde5d'; for (let i = 0; i < 14; i++) ctx.fillRect(520 + Math.cos(i * 2.4) * (20 + i * 6), top - 30 - Math.abs(Math.sin(i * 1.7)) * 70, 6, 6); }
    ctx.fillStyle = '#f4e3c1'; ctx.fillText('The witch is cutting...', 480, 50);
    return;
  }
  // joining: you on one side, the part on the other; it slides in and clicks shut
  ctx.fillStyle = '#272736'; ctx.fillRect(0, 0, 960, 540);
  const p = Math.min(1, (t - RITUAL.cut) / (RITUAL.click - RITUAL.cut)), gap = 1 - ease(p), joined = t >= RITUAL.click;
  play(RITUAL.click, 'click');
  const squash = joined ? 1 + Math.max(0, 0.12 - (t - RITUAL.click) * 0.5) : 1;
  ctx.save(); ctx.translate(480, 450); ctx.scale(2.3 * squash, 2.3 / squash);
  if (joined) player(after);
  else if (kind === 'horse') {
    ctx.save(); ctx.translate(0, gap * 75); drawHorse(ctx, img, { head: false, dir: -1 }); ctx.restore(); // legs below...
    ctx.save(); ctx.translate(0, -gap * 90); player({ ...before, upper: true }); ctx.restore();          // ...you above
  } else {
    const x = side === 'armL' ? -18 : 18, from = side === 'armL' ? -1 : 1;
    ctx.save(); ctx.translate(-from * gap * 70, 0); player({ ...before, without: side }); ctx.restore();
    const [w, h] = size(img.rot_arm, 1.4);
    ctx.save(); ctx.translate(x - 70 * from * -1 * gap * 1.6, -80); ctx.rotate(from * -0.15); ctx.drawImage(img.rot_arm, -w / 2, -4, w, h); ctx.restore();
  }
  ctx.restore();
  if (joined && t - RITUAL.click < 0.25) { ctx.fillStyle = `rgba(255,255,255,${0.8 - (t - RITUAL.click) * 3})`; ctx.fillRect(0, 0, 960, 540); }
  ctx.fillStyle = '#ffe03a'; ctx.font = 'bold 30px monospace';
  if (joined) { ctx.fillText('CLICK!', 480, 60); ctx.font = 'bold 18px monospace'; ctx.fillStyle = '#f4e3c1'; ctx.fillText(kind === 'horse' ? 'You are a centaur: faster and tougher, no leg armor' : 'Root arm: click to shoot leaves, R to hold your rival', 480, 510); }
}
