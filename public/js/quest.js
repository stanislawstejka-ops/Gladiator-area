// The goblins' quest: the goblins and their talk, the crystals and the door in the cave, the troll, and skeletons.
import { WORLD, LANE, GOBLINS, DOOR, TROLL, STREET, OLD_GOD, MOUNTAIN_PATH, ALLEY, MASTER, SHOPS } from '/shared/data.js';
import { drawTown, drawRow } from './town.js';
import { art } from './render.js';

const G = WORLD.ground;
const TOP = G + LANE.min - 16; // back edge of the floor you can walk on
const size = (s, k) => [s.width / s.u * k, s.height / s.u * k];
function draw(ctx, name, x, y, k) { const s = art(name), [w, h] = size(s, k); ctx.drawImage(s, x, y, w, h); }
function text(ctx, str, x, y, color = '#f4e3c1', px = 15, align = 'center') {
  ctx.font = `bold ${px}px monospace`; ctx.textAlign = align; ctx.fillStyle = '#15151f'; ctx.fillText(str, x + 2, y + 2); ctx.fillStyle = color; ctx.fillText(str, x, y);
}

// ---- the goblins in town ----
export function drawGoblins(ctx, t, mark) { // drawn in town coordinates
  const x = GOBLINS.x;
  for (const [name, dx, k] of [['goblin', -52, 2.3], ['goblin_dark', 6, 2.3]]) {
    const [w, h] = size(art(name), k), bob = Math.round(Math.sin(t / 420 + dx) * 2);
    ctx.drawImage(art(name), x + dx, G - h + bob, w, h - bob);
  }
  text(ctx, 'Goblins', x, G - 125, '#8fde5d', 17);
  if (mark) text(ctx, '!', x, G - 150 + Math.sin(t / 150) * 4, '#ffe03a', 34);
}

// ---- the archway and the Old Street ----
function arch(ctx, x, label) {
  const stone = (a, b, w, h) => { ctx.fillStyle = '#6c6c7e'; ctx.fillRect(a, b, w, h); ctx.fillStyle = '#8a8694'; ctx.fillRect(a, b, w, 4); };
  ctx.fillStyle = '#14121f'; ctx.fillRect(x - 50, G - 150, 100, 144); ctx.fillRect(x - 36, G - 166, 72, 16);
  for (let y = G - 26; y > G - 170; y -= 24) { stone(x - 70, y, 22, 22); stone(x + 48, y, 22, 22); }
  for (const [dx, dy] of [[-58, -176], [-32, -188], [-6, -192], [20, -188], [42, -176]]) stone(x + dx, G + dy, 24, 22);
  ctx.fillStyle = '#5a3f36'; ctx.fillRect(x - 58, G - 228, 116, 26);
  text(ctx, label, x, G - 210, '#f4e3c1', 16);
}
export const drawArch = ctx => { arch(ctx, STREET.arch, 'Old Street'); arch(ctx, ALLEY.arch, 'Tavern Lane'); };
// the second side street: tavern, pigs, toilet, the old master's hut and the Infinity cave
export function drawAlley(ctx, cam) { // drawn in screen coordinates
  drawTown(ctx, cam - ALLEY.x0 + 600);
  ctx.imageSmoothingEnabled = false;
  ctx.save(); ctx.translate(-cam, 0);
  arch(ctx, ALLEY.x0 + 100, 'Back to town');
  const box = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(MASTER.x + a, G + b, w, h); };
  for (const x of [-80, 72]) box('#5a3f36', x, -130, 9, 130); // the old master's hut
  box('#43343f', -71, -110, 143, 110); box('#8b3f5c', -96, -148, 192, 20); box('#8b3f5c', -68, -164, 136, 18); box('#f2c14e', -50, -96, 12, 16);
  const cave = SHOPS.find(s => s.id === 'deep'), im = art(cave.sprite), [w, h] = size(im, cave.scale);
  ctx.drawImage(im, cave.bx - w / 2, G + 2 - h, w, h);
  ctx.fillStyle = '#272736'; ctx.fillRect(cave.x - 78, 244, 156, 26); text(ctx, cave.name, cave.x, 262);
  ctx.restore();
}
export function drawMaster(ctx, t, ready) { // drawn in town coordinates
  const s = art('oldman'), [w, h] = size(s, 2.2), bob = Math.round(Math.sin(t / 620) * 2);
  ctx.drawImage(s, MASTER.x - w / 2, G - h + bob, w, h - bob);
  text(ctx, 'Old master', MASTER.x, G - 178, '#66ffe3', 16);
  if (ready) text(ctx, '!', MASTER.x, G - 202 + Math.sin(t / 150) * 4, '#ffe03a', 34);
}
// things a crystal can hide in
const PROPS = ['barrel', 'crates', 'hay', 'well', 'cart', 'sacks', 'barrel'];
function prop(ctx, kind, x) {
  const box = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(x + a, G + b, w, h); };
  if (kind === 'barrel') { box('#8a5a3a', -26, -62, 52, 62); box('#a57048', -18, -62, 10, 62); box('#3d3f55', -28, -52, 56, 6); box('#3d3f55', -28, -18, 56, 6); }
  else if (kind === 'crates') for (const [a, b] of [[-44, -40], [2, -40], [-22, -80]]) { box('#8a5a3a', a, b, 42, 40); box('#5a3f36', a, b, 42, 5); box('#5a3f36', a, b + 35, 42, 5); box('#5a3f36', a + 18, b, 6, 40); }
  else if (kind === 'hay') { box('#d9a441', -50, -30, 100, 30); box('#e8bd55', -36, -52, 72, 24); box('#f2c14e', -18, -66, 36, 16); for (let i = 0; i < 12; i++) box('#b98430', -44 + i * 7, -8 - (i * 13) % 40, 8, 3); }
  else if (kind === 'well') { box('#6c6c7e', -40, -42, 80, 42); box('#8a8694', -44, -48, 88, 8); box('#5a3f36', -36, -110, 7, 66); box('#5a3f36', 29, -110, 7, 66); box('#8b3f5c', -46, -124, 92, 16); box('#8b3f5c', -28, -136, 56, 14); }
  else if (kind === 'cart') { box('#8a5a3a', -52, -52, 104, 28); box('#5a3f36', -52, -52, 104, 5); box('#5a3f36', 50, -44, 26, 6); for (const a of [-36, 16]) { box('#3d3f55', a, -32, 26, 32); box('#8a8694', a + 9, -21, 8, 10); } }
  else for (const [a, h] of [[-44, 40], [-8, 52], [26, 34]]) { box('#c9b7a0', a, -h, 30, h); box('#a89680', a + 9, -h - 8, 12, 10); box('#5a3f36', a + 9, -h, 12, 3); }
}
// an ordinary street, like the main one: houses behind, things to hide crystals in along the front
export function drawStreet(ctx, cam, img) { // drawn in screen coordinates; cam = how far the view has scrolled
  drawTown(ctx, cam - STREET.x0 + 1800);
  ctx.imageSmoothingEnabled = false;
  drawRow(ctx, STREET.x0 - cam, STREET.w);
  ctx.save(); ctx.translate(-cam, 0);
  arch(ctx, STREET.x0 + 110, 'Back to town');
  STREET.spots.forEach((x, i) => prop(ctx, PROPS[i], x));
  ctx.restore();
}
// the old man and the way up into the mountains
export function drawOldGod(ctx, t, mark, gone) { // drawn in town coordinates
  if (!gone) {
    const s = art('oldman'), [w, h] = size(s, 2.2), bob = Math.round(Math.sin(t / 500) * 2);
    ctx.drawImage(s, OLD_GOD.x - w / 2, G - h + bob, w, h - bob);
    text(ctx, 'Old man', OLD_GOD.x, G - 108, '#f4e3c1', 16);
    if (mark) text(ctx, '!', OLD_GOD.x, G - 132 + Math.sin(t / 150) * 4, '#ffe03a', 34);
  }
  const x = MOUNTAIN_PATH.x, box = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(x + a, G + b, w, h); };
  box('#5a3f36', -5, -110, 10, 110); box('#8a5a3a', -46, -132, 84, 30); box('#8a5a3a', 38, -126, 8, 18); box('#8a5a3a', 46, -121, 8, 8);
  text(ctx, 'Mountains', x, G - 112, '#f4e3c1', 13);
}

// ---- talking ----
export const TALK = {
  offer: [['goblin', 'Psst! Gladiator! A big troll has taken our gold.'], ['goblin', 'He hides in the mineshaft. On the third floor, behind a door, on the right.'],
    ['you', 'A door? Then how do I get in?'], ['goblin', 'With a crystal. Only the one with the MOST magic clouds opens it.'], ['goblin', 'They are hidden in the Old Street, through the archway next to us.'],
    ['goblin', 'Bring us his head, and our blades are yours. Only one of you gets this job!'], ['you', 'Deal?', 'ask']],
  busy: [['goblin', 'Too late, friend. Your rival already took the job.']],
  wait: [['goblin', 'Search the Old Street for the crystal with the most magic clouds. Then the third floor. Go!']],
  reward: [['you', 'Here. One troll head.'], ['goblin', 'HA! Look at that ugly thing! Our gold is safe again.'],
    ['goblin', 'Take the two blades. Press G in battle and two skeletons will fight for you.'], ['you', 'I like the sound of that.']],
  done: [['goblin', 'Enjoy the blades. Press G in battle to call the skeletons.']],
  god_offer: [['old', 'Do not laugh. Once... I was a god.'], ['you', 'You? A god?'], ['old', 'Two great golems stole my power. They sit on it, up in the mountains.'],
    ['old', 'Break them and give it back to me. I will pay you 2000 coins.'], ['old', 'The way up is at the end of this street. Will you do it?', 'ask']],
  god_busy: [['old', 'Your rival already gave me his word.']],
  god_wait: [['old', 'The mountain path is at the end of the street. Bring me my power.']],
  god_done: [['old', '...']],
  master_locked: [['master', 'You want to learn from me? Not yet.'], ['master', 'First give your body everything it can take. Max EVERY exercise at the Training house.'], ['master', 'Then come back, and I will show you that muscle is not power.']],
  master_hello: [['master', 'So. Every muscle is full, and you think you are strong.'], ['master', 'Muscle is not power. Sit. I will teach you to hold your mana, and to gain it.']],
  god_lie: [['godg', 'AT LAST! My power. All of it.'], ['you', 'Good. Now, about my 2000 coins...'], ['godg', 'Coins? HA! I lied, little gladiator.'],
    ['godg', 'Crawl home with nothing... or try to take my head. Choose.']],
};
export const typed = d => Math.floor((performance.now() - d.at) / 22);
export function drawDialog(ctx, d) {
  const [who, line, ask] = d.lines[d.i], n = typed(d), talking = n < line.length, mouth = talking && Math.floor(performance.now() / 130) % 2 ? 1 : 0;
  ctx.fillStyle = 'rgba(10,8,18,0.45)'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(art('dialog'), 30, 320, 900, 205);
  const them = who !== 'you';
  if (who === 'goblin') draw(ctx, 'gob_talk' + mouth, 60, 196, 6);
  else if (them) draw(ctx, (who === 'godg' ? 'god_talk' : 'oldman_talk') + mouth, 80, 200, 6);
  else draw(ctx, 'face' + mouth, 790, 200, 6);
  text(ctx, { goblin: 'Goblin', master: 'Old master', old: 'Old man', godg: 'The god', you: 'You' }[who], them ? 170 : 800, 372, who === 'goblin' ? '#8fde5d' : them ? '#66ffe3' : '#f4a65e', 18);
  const words = line.slice(0, n).split(' '), rows = [''];
  for (const w of words) { if ((rows.at(-1) + w).length > 46) rows.push(''); rows[rows.length - 1] += w + ' '; }
  rows.forEach((r, k) => text(ctx, r.trim(), 480, 398 + k * 27, '#f4e3c1', 19));
  text(ctx, talking ? '' : ask ? 'E: take the job      Esc: not now' : 'E ▶', 480, 500, '#ffe03a', 16);
}

// ---- the cave: crystals and the troll's door ----
function cloud(ctx, x, y) { // one of the magic clouds from your door
  ctx.fillStyle = '#4da6ff'; ctx.fillRect(x - 8, y + 2, 14, 5);
  ctx.fillStyle = '#66ffe3'; ctx.fillRect(x - 6, y - 3, 12, 6); ctx.fillRect(x - 2, y - 6, 6, 3); ctx.fillRect(x + 4, y, 6, 4);
}
export function drawCrystal(ctx, c, floor, t) {
  const s = art('crystal'), y = floor - 130 + Math.sin(t / 400 + c.id) * 5;
  ctx.drawImage(s, 0, 26 * s.u, s.width, s.height - 26 * s.u, c.x - 19, y, 38, 42);
  for (let k = 0; k < c.clouds; k++) { const a = t / 900 + k * Math.PI * 2 / c.clouds; cloud(ctx, Math.round(c.x + Math.cos(a) * 36), Math.round(y + 18 + Math.sin(a) * 24)); }
}
export const DOOR_STAND = DOOR.x - 120; // where you stand to point the crystal at it
export const UNLOCK = { beam: 0.4, fade: 2.2, open: 3.0, end: 3.6 };
// age = seconds since you started unlocking (null = not happening), open = already unlocked before
export function drawDoor(ctx, floor, open, age, hand) {
  const k = 3.9, [w, h] = size(art('door0'), k), x = DOOR.x - w / 2, y = floor - h;
  const playing = age !== null && age < UNLOCK.end;
  const swing = playing ? Math.max(0, Math.min(1, (age - UNLOCK.fade) / (UNLOCK.open - UNLOCK.fade + 0.4))) : open ? 1 : 0;
  const frame = playing ? Math.max(0, Math.min(4, Math.floor((age - UNLOCK.beam) / (UNLOCK.fade - UNLOCK.beam) * 5))) : open ? 4 : 0;
  ctx.fillStyle = '#272736'; ctx.fillRect(x - 6, y + 6, w + 10, h - 6);
  if (swing > 0) { ctx.fillStyle = '#0b0a12'; ctx.fillRect(x + 4, y + 14, w - 8, h - 14); }
  ctx.drawImage(art('door' + frame), x + w * swing * 0.78, y, w * (1 - swing * 0.78), h); // it swings on its right side
  if (playing && age > UNLOCK.beam && age < UNLOCK.fade && hand) { // light from the crystal
    const pulse = 5 + Math.sin(age * 30) * 2;
    for (const [width, color] of [[pulse * 3, 'rgba(102,255,227,0.25)'], [pulse, 'rgba(160,255,240,0.9)'], [2, '#fff']]) {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(DOOR.x, floor - h / 2); ctx.stroke();
    }
    for (let i = 0; i < 12; i++) { const a = i * 2.4 + age * 3, r = 12 + (age * 90 + i * 13) % 50; cloud(ctx, DOOR.x + Math.cos(a) * r, floor - h / 2 + Math.sin(a) * r); }
  }
}

// ---- skeletons (simple stand-in art: put skeleton.png in public/override to use your own) ----
export function drawSkeleton(ctx, [x, z, face, swing, hp, owner, walking], t) {
  const own = art('skeleton');
  ctx.save(); ctx.translate(x, G + z); ctx.scale(face, 1);
  ctx.fillStyle = 'rgba(20,10,20,0.3)'; ctx.fillRect(-18, -3, 36, 6);
  const step = walking ? Math.round(Math.sin(t / 90) * 7) : 0;
  const box = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(a, b, w, h); };
  const bone = '#e8e4cf', dark = '#9c977f';
  if (own) { const [w, h] = size(own, 3); ctx.drawImage(own, -w / 2, -h, w, h); }
  else {
    box(dark, -9 - step, -34, 6, 34); box(bone, 3 + step, -34, 6, 34); box(bone, -12 - step, -3, 12, 4); box(bone, 3 + step, -3, 12, 4);
    box(bone, -10, -39, 21, 6); box(dark, -2, -66, 6, 30);
    for (const y of [-64, -56, -48]) box(bone, -11, y, 24, 4);
    box(bone, -12, -90, 24, 21); box(bone, -6, -69, 15, 5); box('#15151f', -3, -83, 6, 6); box('#15151f', 7, -83, 5, 6); box('#8fde5d', -1, -81, 3, 3);
    box(owner ? '#4b5bab' : '#b9413f', -12, -68, 24, 3);
  }
  const a = swing > 0 ? -1.9 + (0.35 - swing) / 0.35 * 2.6 : -0.3; // the sword comes down
  ctx.translate(8, -60); ctx.rotate(a); box(bone, 0, -3, 22, 6); box('#8a5a3a', 20, -4, 8, 8); box('#f2c14e', 27, -9, 4, 18); box('#c9d1e0', 31, -3, 30, 6); box('#c9d1e0', 61, -1, 4, 2);
  ctx.restore();
}

// ---- the troll ----
const K = 2.7;
const ease = p => p * p * (3 - 2 * p), clamp01 = p => Math.max(0, Math.min(1, p)), mix = (a, b, p) => a + (b - a) * ease(clamp01(p));
// joint angles: positive swings forwards (the art faces left)
function pose(tr, now, moving) {
  const P = { arm: 0.05, elbow: 0, arm2: -0.05, elbow2: 0, hip: 0, knee: 0, hip2: 0, knee2: 0, lean: 0, head: 0, jaw: Math.sin(now / 700) * 0.3 + 0.3 };
  const t = tr.t;
  if (moving) { const s = Math.sin(now / 130); P.hip = s * 0.4; P.hip2 = -s * 0.4; P.knee = -Math.max(0, -s) * 0.6; P.knee2 = -Math.max(0, s) * 0.6; P.arm = -s * 0.3; P.arm2 = s * 0.3; }
  if (tr.st === 'intro') { const o = clamp01((t - 0.3) * 4) * clamp01((1.8 - t) * 4); Object.assign(P, { arm: -0.9 * o, arm2: -0.7 * o, elbow: 0.9 * o, elbow2: 0.9 * o, head: 0.35 * o, jaw: 8 * o, lean: 0.06 * o }); }
  const tell = clamp01(t / (TROLL.tell * 0.7));
  if (tr.atk === 'smash' && (tr.st === 'tell' || tr.st === 'act')) {
    let a = mix(0, 2.85, tell), e = mix(0, 0.5, tell), lean = mix(0, -0.12, tell), bend = 0.15;
    if (tr.st === 'act') { const down = (t - 0.3) / 0.15; a = mix(2.85, 0.75, down); e = mix(0.5, -0.1, down); lean = mix(-0.12, 0.55, down); bend = mix(0.15, 0.55, down); }
    Object.assign(P, { arm: a, arm2: a - 0.25, elbow: e, elbow2: e, lean, hip: bend, knee: -bend * 1.8, hip2: bend, knee2: -bend * 1.8, jaw: tr.st === 'act' ? 6 : 2 });
  }
  if (tr.atk === 'wave' && (tr.st === 'tell' || tr.st === 'act')) {
    let up = tell;
    if (tr.st === 'act') up = t < 0.35 ? 1 - clamp01((t - 0.22) / 0.13) : t < 1.35 ? clamp01((t - 0.55) / 0.4) * (1 - clamp01((t - 1.22) / 0.13)) : 0;
    Object.assign(P, { hip: 1.35 * up, knee: -1.5 * up, arm: -0.5 * up, arm2: 0.4 * up, elbow: 0.6 * up, lean: -0.12 * up, jaw: 2 + 3 * up });
  }
  if (tr.atk === 'leap' && tr.st === 'tell') Object.assign(P, { hip: 0.9 * tell, knee: -1.7 * tell, hip2: 0.7 * tell, knee2: -1.5 * tell, arm: -1.1 * tell, arm2: -0.9 * tell, elbow: 0.4 * tell, lean: 0.25 * tell, jaw: 3 });
  if (tr.atk === 'leap' && tr.st === 'act') Object.assign(P, { hip: 1.1, knee: -1.6, hip2: 0.4, knee2: -1.2, arm: 2.5, arm2: 2.2, elbow: 0.6, elbow2: 0.6, lean: -0.1, jaw: 8 });
  if (tr.st === 'stun') { const up = clamp01((TROLL.stun - t) * 3); Object.assign(P, { hip: 0.6 * up, knee: -1.3 * up, hip2: 0.5 * up, knee2: -1.1 * up, lean: 0.45 * up, arm: 0.5 * up, arm2: 0.3 * up, elbow: 0.5 * up, elbow2: 0.4 * up, head: -0.2, jaw: 4 }); }
  if (tr.st === 'dead') Object.assign(P, { arm: 1.2, arm2: 0.7, elbow: 0.4, hip: 0.3, knee: -0.6, jaw: 6 });
  return P;
}
// one limb of two pieces: shoulder/hip pivot, then elbow/knee
function limb(ctx, at, upper, lower, a, b) {
  const piece = (p, from) => { const s = art(p.name), [w, h] = size(s, 1); ctx.drawImage(s, p.box[0] - from[0], p.box[1] - from[1], w, h); };
  ctx.save(); ctx.translate(at[0], at[1]); ctx.rotate(a); piece(upper, upper.pivot);
  ctx.translate(lower.pivot[0] - upper.pivot[0], lower.pivot[1] - upper.pivot[1]); ctx.rotate(b); piece(lower, lower.pivot); ctx.restore();
}
const OPEN = [{ name: 'troll_armU', box: [12, 51], pivot: [22, 57] }, { name: 'troll_armF', box: [3, 82], pivot: [34, 84] }];
const FIST = [{ name: 'troll_fistU', box: [48, 54], pivot: [58, 60] }, { name: 'troll_fistF', box: [41, 84], pivot: [68, 86] }];
const LEG = [{ name: 'troll_thigh', box: [88, 76], pivot: [101, 80] }, { name: 'troll_shin', box: [78, 96], pivot: [100, 99] }];
export function drawTroll(ctx, tr, now, moving) {
  const P = pose(tr, now, moving), reach = (h, k) => 19 * Math.cos(h) + 24 * Math.cos(h + k);
  const drop = 43 - Math.max(reach(P.hip, P.knee), reach(P.hip2, P.knee2)); // feet stay on the floor
  ctx.save(); ctx.translate(tr.x, G + tr.z - tr.y);
  ctx.fillStyle = 'rgba(10,5,15,0.4)'; ctx.fillRect(-80, tr.y - 4, 160, 8);
  if (tr.st === 'dead') { const fall = ease(clamp01(tr.t / 0.9)); ctx.translate(-tr.face * 0, -28 * fall); ctx.rotate(tr.face * fall * 1.5); }
  ctx.scale(tr.face > 0 ? -K : K, K); ctx.translate(-85, -103);
  ctx.imageSmoothingEnabled = false;
  ctx.translate(0, drop);
  const roar = tr.st === 'intro' && P.jaw > 4; if (roar) ctx.translate(Math.sin(now / 25), 0);
  const hips = [[91, 60], [79, 60]];
  const body = () => { ctx.translate(85, 58); ctx.rotate(-P.lean); ctx.translate(-85, -58); };
  limb(ctx, hips[1], ...LEG, P.hip2, P.knee2);
  ctx.save(); body(); ctx.filter = 'brightness(0.82)'; limb(ctx, [76, 30], ...FIST, P.arm2, P.elbow2); ctx.restore();
  ctx.save(); body();
  draw(ctx, 'troll_torso', 64, 20, 1);
  if (tr.st !== 'dead' || !tr.headGone) { // the head, with a jaw that opens
    ctx.save(); ctx.translate(76, 20); ctx.rotate(P.head); ctx.translate(-76, -20);
    if (P.jaw > 1) { ctx.fillStyle = '#5b1d33'; ctx.fillRect(59, 15, 17, Math.round(P.jaw) + 2); ctx.fillStyle = '#c53a4c'; ctx.fillRect(65, 16 + Math.round(P.jaw * 0.6), 9, 3); }
    draw(ctx, 'troll_head', 56, 1, 1); draw(ctx, 'troll_jaw', 56, 1 + Math.round(P.jaw), 1);
    if (P.jaw > 3) { ctx.fillStyle = '#fff'; for (const x of [61, 65, 69]) { ctx.fillRect(x, 15, 2, 2); ctx.fillRect(x + 1, 14 + Math.round(P.jaw), 2, 2); } }
    ctx.restore();
  }
  ctx.restore();
  limb(ctx, hips[0], ...LEG, P.hip, P.knee);
  ctx.save(); body(); limb(ctx, [92, 31], ...OPEN, P.arm, P.elbow); ctx.restore();
  ctx.restore();
  if (tr.st === 'stun') for (let i = 0; i < 4; i++) { const a = now / 200 + i * 1.57; text(ctx, '★', tr.x + tr.face * 40 + Math.cos(a) * 42, G + tr.z - tr.y - 205 + Math.sin(a) * 10, '#ffe03a', 20); }
}

// the red warning before every attack: what is coming, where, and how to get away
export function drawWarning(ctx, tr, now) {
  if (tr.st !== 'tell') return;
  const blink = Math.floor(now / 120) % 2 ? '#ff2a2a' : '#c51d2d';
  ctx.strokeStyle = blink; ctx.lineWidth = 6; ctx.setLineDash([18, 10]); ctx.beginPath();
  let title, help;
  const red = 'rgba(255,40,40,0.28)', y = G + tr.z;
  if (tr.atk === 'smash') {
    const left = Math.min(tr.x, tr.x + tr.face * 290);
    ctx.fillStyle = red; ctx.fillRect(left, y - 38, 290, 76); ctx.rect(left, y - 38, 290, 76);
    title = 'ARM SMASH'; help = 'leave the red area (walk up, down or away, or dash: Q), then dodge the rocks';
  } else if (tr.atk === 'wave') {
    const end = tr.face > 0 ? WORLD.w : 0;
    for (const z of [LANE.min, 15, LANE.max]) { ctx.moveTo(tr.x + tr.face * 60, G + z); ctx.lineTo(end, G + z); }
    title = 'GROUND WAVE (x2)'; help = 'it fills the whole floor: jump over it (Space)';
  } else {
    ctx.moveTo(tr.from, y - 200); ctx.quadraticCurveTo((tr.from + tr.to) / 2, G - 520, tr.to, G + tr.toz);
    ctx.moveTo(tr.to + 130, G + tr.toz); ctx.ellipse(tr.to, G + tr.toz, 130, 45, 0, 0, Math.PI * 2);
    ctx.fillStyle = red; ctx.fillRect(tr.to - 92, G + tr.toz - 30, 184, 60);
    title = 'LEAP'; help = 'get out of the red circle (dash: Q), then hit him';
  }
  ctx.stroke(); ctx.setLineDash([]);
  text(ctx, title, 480, 108, '#ff5a4a', 30); text(ctx, help, 480, 132, '#f4e3c1', 15);
}

let hall;
function paintHall() {
  const c = document.createElement('canvas'); c.width = WORLD.w; c.height = WORLD.h; const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  const bg = art('cavebg'), th = Math.round(WORLD.w * bg.height / bg.width);
  x.drawImage(bg, 0, 0, WORLD.w, th); if (th < WORLD.h) x.drawImage(bg, 0, th, WORLD.w, th);
  x.fillStyle = 'rgba(22,4,34,0.45)'; x.fillRect(0, 0, WORLD.w, WORLD.h);
  x.fillStyle = '#54536a'; x.fillRect(0, TOP, WORLD.w, WORLD.h - TOP);
  for (let i = 0; i < 500; i++) { x.fillStyle = i % 3 ? '#605f78' : '#48475c'; x.fillRect((i * 193) % WORLD.w, TOP + 6 + (i * 71) % (WORLD.h - TOP - 10), 12, 4); }
  for (let a = 0; a < WORLD.w; a += 8) {
    const n = (a * 7) % 97;
    x.fillStyle = '#7e7e8f'; x.fillRect(a, TOP, 8, n % 4 ? 5 : 9);
    x.fillStyle = '#272736'; x.fillRect(a, 0, 8, 12 + (n % 7) * 5); // rocks hanging from the roof
  }
  x.fillStyle = '#f2c14e'; // the goblins' gold
  for (let i = 0; i < 90; i++) { const px = 850 + ((i * 37) % 100), py = TOP + 4 - ((i * 13) % Math.max(4, 50 - Math.abs(px - 900))); x.fillRect(px, py, 8, 5); }
  return c;
}
export function drawHall(ctx) { ctx.drawImage(hall ||= paintHall(), 0, 0); }
export function drawExitDoor(ctx, glow) {
  const [w, h] = size(art('door4'), 3.9);
  ctx.fillStyle = '#0b0a12'; ctx.fillRect(14, G - h + 12, w, h - 12);
  text(ctx, 'EXIT', 14 + w / 2, G - h - 6, glow ? '#ffe03a' : '#7e7e8f');
}
export function drawRocks(ctx, rocks, waves, now) {
  for (const [x, y, s] of rocks) { ctx.fillStyle = '#272736'; ctx.fillRect(x - s, y - s, s * 2, s * 2); ctx.fillStyle = '#7e7e8f'; ctx.fillRect(x - s + 3, y - s + 3, s * 2 - 6, s * 2 - 6); ctx.fillStyle = '#a5a5b5'; ctx.fillRect(x - s + 3, y - s + 3, s, 4); }
  for (const [x, dir] of waves) for (const z of [LANE.min, -5, 20, 45, LANE.max]) for (let i = 0; i < 6; i++) {
    const px = x - dir * i * 12, h = Math.max(4, 30 - i * 5 + Math.sin(now / 40 + i) * 4);
    ctx.fillStyle = i ? '#7e7e8f' : '#c9b7a0'; ctx.fillRect(px - 7, G + z - h, 14, h);
  }
}
export function drawBossBar(ctx, tr, left) {
  ctx.fillStyle = 'rgba(12,8,20,0.8)'; ctx.fillRect(170, 22, 620, 50);
  text(ctx, 'THE GOLD TROLL', 480, 42, '#f4e3c1', 17);
  ctx.fillStyle = '#3a1020'; ctx.fillRect(190, 50, 580, 14); ctx.fillStyle = '#ea5648'; ctx.fillRect(190, 50, 580 * tr.hp / TROLL.hp, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(190, 50, 580 * tr.hp / TROLL.hp, 4);
  text(ctx, `${Math.max(0, left)}s`, 760, 42, '#7e7e8f', 13, 'right');
}
