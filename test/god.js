// The fallen god: old man, golems, box and rune, the climb, the choice, the god, and his head in the arena.
import assert from 'node:assert';
import { Match } from '../server/match.js';
import { Fight } from '../server/world.js';
import { MountainFight } from '../server/mountain.js';
import { OLD_GOD, MOUNTAIN_PATH, GOLEMS, BEAM } from '../shared/data.js';

const sent = [];
const m = new Match('G', () => {}); clearInterval(m.loop);
const ws = i => ({ readyState: 1, send: d => sent.push([i, JSON.parse(d)]), close() {} });
const p = m.join(ws(0)), r = m.join(ws(1)); clearInterval(m.loop);
const go = (i, x) => m.fight.moveTo(m.fight.f[i], { x: x / 50, y: m.fight.f[i].root.getPosition().y });
const say = (who, a) => m.message(who, { t: 'godquest', a });
const run = n => { for (let k = 0; k < n; k++) m.update(); };

say(p, 'accept'); assert.equal(m.god.owner, null, 'must stand by the old man');
go(0, OLD_GOD.x); say(p, 'accept'); assert.equal(m.god.owner, 0);
go(1, OLD_GOD.x); say(r, 'accept'); assert.equal(m.god.owner, 0, 'only one player');
go(0, MOUNTAIN_PATH.x); say(p, 'go'); assert.ok(m.bosses[0] instanceof MountainFight);
let fight = m.bosses[0];
const clock = m.timer; run(60); assert.ok(Math.abs(clock - m.timer - 0.25) < 0.01, 'the town clock runs at a quarter speed');
assert.ok(sent.some(([i, x]) => i === 0 && x.t === 'boss' && x.kind === 'mountain' && x.mt));
const golem = fight.golems[0];
fight.hitGolem(golem, 50); assert.equal(golem.hp, GOLEMS.hp, 'linked golems cannot be hurt');
assert.ok(!fight.startClimb(), 'no climbing without the rune');

// every golem attack really lands on somebody standing still
const seen = new Set();
for (let k = 0; k < 60 * 30; k++) { fight.me.hp = fight.me.maxHp; fight.step(); if (fight.atk) seen.add(fight.atk.kind); }
assert.deepEqual([...seen].sort(), ['laser', 'smash', 'stomp']);

fight.hitBox(999); assert.ok(fight.rune && !fight.box, 'the box gives the rune');
const at = x => fight.moveTo(fight.me, { x: x / 50, y: fight.me.root.getPosition().y });
fight.me.z = fight.rune.z; at(fight.rune.x); fight.step(); assert.ok(fight.has, 'picked up');
const g = fight.golems[0]; fight.me.z = g.z; at(g.x - 80);
m.message(p, { t: 'quest', a: 'climb' }); assert.equal(fight.phase, 'climb');
m.message(p, { t: 'climb', k: 'a' }); m.message(p, { t: 'climb', k: 'a' }); assert.equal(fight.climb.h, GOLEMS.step, 'same hand twice does nothing');
// standing still gets you punched; swinging aside dodges
let hp = fight.me.hp; for (let k = 0; k < 60 * 3; k++) fight.step(); assert.ok(fight.me.hp < hp, 'the fist hits');
fight.me.hp = fight.me.maxHp; hp = fight.me.hp;
for (let k = 0; k < 60 * 6; k++) { const c = fight.climb; if (c.punch && c.punch.lane === c.lane) m.message(p, { t: 'climb', k: c.lane ? 'q' : 'e' }); fight.step(); }
assert.equal(fight.me.hp, hp, 'all dodged');
for (let k = 0; k < 40 && fight.phase === 'climb'; k++) m.message(p, { t: 'climb', k: k % 2 ? 'a' : 'd' });
assert.equal(fight.phase, 'throw'); m.message(p, { t: 'throw' }); assert.equal(fight.phase, 'fight');
fight.hitGolem(fight.golems[0], 999); fight.hitGolem(fight.golems[1], 999); fight.step(); assert.equal(fight.phase, 'absorb');
for (let k = 0; k < 60 * 5; k++) fight.step(); assert.equal(fight.phase, 'choice');
m.message(p, { t: 'choice', fight: true }); assert.equal(fight.phase, 'god');

// the god's three attacks, and what gets you out of them
const moves = new Set(); let low = fight.me.hp;
for (let k = 0; k < 60 * 40; k++) { fight.step(); if (fight.god.st === 'act') moves.add(fight.god.atk); low = Math.min(low, fight.me.hp); fight.me.hp = fight.me.maxHp; }
assert.deepEqual([...moves].sort(), ["dash", "thunder", "wave"]); assert.ok(low < fight.me.maxHp - 25);
const k = fight.god; let hits = 0; const real = fight.hurtPlayer; fight.hurtPlayer = () => hits++;
Object.assign(k, { st: 'act', atk: 'thunder', t: 0.1, x: 900, face: -1, done: 1 }); at(400); fight.me.grounded = true; fight.me.keys = { c: true }; fight.god_thunder(() => {}); assert.equal(hits, 0, 'crouch under the thunder');
fight.me.keys = {}; fight.god_thunder(() => {}); assert.equal(hits, 1); fight.hurtPlayer = real;

// losing keeps the golems beaten: you come straight back to the god
fight.me.hp = 0; fight.me.dead = true; run(200); assert.ok(!m.bosses[0]); assert.equal(m.god.stage, 'god'); assert.ok(!p.l.godHead);
go(0, MOUNTAIN_PATH.x); say(p, 'go'); fight = m.bosses[0]; assert.equal(fight.phase, 'god');
for (let n = 0; n < 130; n++) fight.step();
fight.hitGod(9999); assert.equal(fight.phase, 'loot');
for (let n = 0; n < 80; n++) fight.step(); fight.me.z = fight.head.z; at(fight.head.x);
m.message(p, { t: 'quest', a: 'head' }); run(100); assert.ok(!m.bosses[0]); assert.equal(m.god.stage, 'done'); assert.ok(p.l.godHead);

// in the arena: a bare rival is burnt away, a guarded one loses what sticks out and lives
const loadout = () => structuredClone(p.l);
const duel = (weapon) => {
  const a = loadout(), b = { ...loadout(), godHead: false, weapons: { armL: null, armR: weapon ? { type: weapon, dur: 100 } : null } };
  const f = new Fight([a, b], { combat: true });
  f.input(0, { keys: {}, x: 900, y: 340 }); f.input(1, { keys: {}, x: 0, y: 340 });
  for (let n = 0; n < 30; n++) f.step();
  f.headBeam(0); assert.ok(!a.godHead, 'one use');
  for (let n = 0; n < (BEAM.charge + BEAM.fire + 0.2) * 60; n++) f.step();
  return f;
};
let d = duel(null); assert.equal(d.winner(), 0, 'no guard, no rival');
d = duel('sword'); let t = d.f[1]; assert.equal(d.winner(), null); assert.ok(t.hp > 0 && t.parts.head > 0 && t.parts.torso > 0 && t.parts.armR > 0);
assert.ok(!t.parts.legL && !t.parts.legR && !t.parts.armL, 'the rest burnt off');
d = duel('shield'); t = d.f[1]; assert.ok(t.parts.armL > 0 && t.parts.armR > 0 && !t.parts.legL);
console.log('GOD CHECKS PASSED');
process.exit(0);
