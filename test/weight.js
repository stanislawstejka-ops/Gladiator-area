// Weight, pushing, kicks and getting back up.
import assert from 'node:assert';
import { Fight } from '../server/world.js';
import { PARTS, untrained, weightOf, speedFactor, LANE, WORLD } from '../shared/data.js';

const load = () => ({ vigor: 0, train: untrained(), body: Object.fromEntries(PARTS.map(p => [p, 'flesh'])), weapons: { armL: null, armR: null }, armor: {}, potions: {}, ores: {}, bow: false, arrows: 0, mana: 0 });
const heavy = () => { const l = load(); for (const [slot, type] of [['chest', 'diamond_chest'], ['greaves', 'diamond_greaves'], ['boots', 'diamond_boots'], ['helmet', 'helm_horned']]) l.armor[slot] = { type, dur: 999, parts: [] }; return l; };

assert.equal(weightOf(load()), 70);
const h = heavy(); assert.equal(weightOf(h), 104);
h.armor.chest.dur = 0; assert.equal(weightOf(h), 90, 'broken armor stops counting');
const armed = load(); armed.weapons.armR = { type: 'hammer', dur: 9 }; assert.equal(weightOf(armed), 82);
armed.body.armR = null; assert.equal(weightOf(armed), 64, 'a lost arm and its hammer are gone');

// walking speed: armor slows you down, leg muscle still makes you faster
const speed = l => { const f = new Fight([l, load()], { combat: true }); f.input(0, { keys: { d: true }, x: 900, y: 300 }); for (let i = 0; i < 40; i++) f.step(); return f.f[0].root.getLinearVelocity().x; };
const trained = load(); trained.train.legs = 2;
assert.ok(speed(heavy()) < speed(load()) * 0.9, 'armor makes you slower');
assert.ok(speed(trained) > speed(load()) * 1.1, 'leg muscle makes you faster despite its weight');

// put two fighters next to each other, facing
function duel(a, b) {
  const f = new Fight([a, b], { combat: true });
  for (let i = 0; i < 60; i++) f.step();
  const [p, q] = f.f, at = p.root.getPosition();
  f.moveTo(q, { x: at.x + 1.1, y: q.root.getPosition().y });
  f.input(0, { x: (at.x + 5) * 50, y: 300 }); f.input(1, { x: (at.x - 5) * 50, y: 300 }); f.step();
  return f;
}
const pushed = (a, b) => { const f = duel(a, b); f.push(f.f[0], f.f[1], { weapon: 'fist' }); return f.f[1].root.getLinearVelocity().x; };
assert.ok(pushed(heavy(), load()) > pushed(load(), load()) * 1.8, 'heavy hits push more');
assert.ok(pushed(load(), heavy()) < pushed(load(), load()), 'and heavy targets move less');

let f = duel(load(), load());
f.kick(0); for (let i = 0; i < 12; i++) f.step();
assert.ok(f.f[1].hp < f.f[1].maxHp, 'kick hurts');
assert.ok(!f.f[1].down, 'equal weights: no fall');
const hp = f.f[1].hp; f.kick(0); for (let i = 0; i < 12; i++) f.step();
assert.equal(f.f[1].hp, hp, 'kick has a cooldown');

f = duel(heavy(), load());
const q = f.f[1], floor = q.root.getPosition().y;
f.kick(0); let top = floor;
for (let i = 0; i < 40; i++) { f.step(); top = Math.min(top, q.root.getPosition().y); }
assert.ok(q.down && floor - top > 0.5, 'a much heavier kick sends you flying');
for (let i = 0; i < 120; i++) f.step();
assert.ok(q.down, 'you stay down until you press Space');
q.down.t = 0; let steps = 0;
while (q.down && steps < 600) { if (steps % 4 === 0) f.getUp(1); f.step(); steps++; }
assert.ok(steps >= 59 && steps < 90, `fast mashing gets you up in about 1 s (${steps} ticks)`);
assert.ok(Math.abs(q.root.getPosition().y - floor) < 0.3, 'standing again');

f = duel(heavy(), load()); f.push(f.f[0], f.f[1], { weapon: 'hammer' });
assert.ok(f.f[1].down, 'a heavy hammer hit knocks a light player down');
// depth: W/S move along the floor, never outside it, and attacks miss someone on another line
f = duel(load(), load());
f.input(1, { keys: { up: true }, x: 0, y: 300 }); for (let i = 0; i < 120; i++) f.step();
assert.equal(f.f[1].z, LANE.min, 'stops at the back of the arena');
f.moveTo(f.f[1], { x: f.f[0].root.getPosition().x + 1.1, y: f.f[1].root.getPosition().y });
f.input(1, { keys: {}, x: 0, y: 300 }); const full = f.f[1].hp;
f.kick(0); for (let i = 0; i < 20; i++) f.step();
assert.equal(f.f[1].hp, full, 'kick misses another depth line');
f.input(1, { keys: { s: true }, x: 0, y: 300 }); for (let i = 0; i < 200; i++) f.step();
assert.equal(f.f[1].z, LANE.max, 'stops at the front');

// a standing player can not tread a knocked down one into the floor
f = duel(heavy(), load());
f.push(f.f[0], f.f[1], { kick: true });
const gy = WORLD.ground / 50;
for (let i = 0; i < 600; i++) {
  const d = f.f[1].root.getPosition(), a = f.f[0].root.getPosition();
  if (i % 40 === 0) { f.f[0].root.setPosition({ x: d.x + 0.05, y: a.y - 1.5 }); f.f[0].root.setLinearVelocity({ x: 0, y: 14 }); }
  if (i % 7 === 0) f.push(f.f[0], f.f[1], { weapon: 'hammer' });
  f.step();
  assert.ok(f.f[1].root.getPosition().y + f.f[1].h <= gy + 0.06, `stays above the floor (tick ${i})`);
}
console.log('WEIGHT CHECKS PASSED');
