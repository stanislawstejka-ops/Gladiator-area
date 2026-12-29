// The knight's two halves, the shrine, the devil's heart and the golden spear.
import assert from 'node:assert';
import { Match } from '../server/match.js';
import { KNIGHT, SHRINE, WEAPONS, DEVIL } from '../shared/data.js';

const sent = [];
const ws = i => ({ readyState: 1, send: d => sent.push([i, JSON.parse(d)]), close() {} });
const m = new Match('K', () => {}); clearInterval(m.loop);
m.join(ws(0)); m.join(ws(1));
const [p, q] = m.players;
const go = (i, x) => m.fight.moveTo(m.fight.f[i], { x: x / 50, y: m.fight.f[i].root.getPosition().y });
const run = n => { for (let k = 0; k < n; k++) m.update(); };
const wait = () => { m.tick += 200; };

// ---- shrine ----
m.message(p, { t: 'spin' }); assert.equal(p.l.money, 160, 'too far from the shrine');
go(0, SHRINE.x);
const spin = what => { m.roll = () => what; wait(); m.message(p, { t: 'spin' }); };
spin('less'); assert.equal(p.l.money, 160 - 30 + 10);
spin('more'); assert.equal(p.l.money, 140 - 30 + 60);
m.message(p, { t: 'spin' }); assert.equal(p.l.money, 170, 'one spin at a time');
spin('heart'); assert.ok(p.l.heart);
spin('spear'); assert.equal(p.l.weapons.armR.type, 'gold_spear');
spin('nothing'); assert.equal(p.l.money, 80);
assert.ok(sent.some(([i, x]) => i === 0 && x.t === 'spin' && x.result === 'spear'));
delete m.roll;
const n = { heart: 0, spear: 0, nothing: 0, more: 0, less: 0 };
for (let k = 0; k < 20000; k++) n[m.roll()]++;
assert.ok(Math.abs(n.heart / 20000 - 0.125) < 0.015 && Math.abs(n.spear / 20000 - 0.125) < 0.015, 'special items are not too rare');

// ---- knight ----
m.message(p, { t: 'knight' }); assert.ok(!m.boss, 'he is in the Old Street');
go(0, KNIGHT.x); m.message(p, { t: 'knight' }); assert.ok(m.boss);
go(1, KNIGHT.x); m.message(q, { t: 'knight' }); assert.ok(!m.bosses[1], 'one challenger at a time');
KNIGHT.timeLimit = 1e9; let boss = m.boss; const seen = new Set();
const watch = frames => { for (let k = 0; k < frames; k++) { boss.step(); if (boss.troll.st === 'act') seen.add(boss.troll.atk); if (boss.knight?.st === 'thrown') seen.add('lance'); if (boss.knight?.st === 'fetch') seen.add('fetch'); boss.me.hp = boss.me.maxHp; boss.me.dead = false; } };
watch(60 * 30); assert.deepEqual([...seen].sort(), ['charge', 'stomp']);
boss.troll.st = 'idle'; boss.troll.y = 0; boss.troll.hp = KNIGHT.hp;
boss.hurtFoe(boss.troll, KNIGHT.hp / 2, boss.troll.x, 400); assert.equal(boss.phase, 2); assert.equal(boss.knight.hp, KNIGHT.hp / 2); assert.equal(boss.troll.hp, KNIGHT.horseHp);
seen.clear(); watch(60 * 90); assert.deepEqual([...seen].sort(), ['arms', 'fetch', 'fire', 'lance', 'mud']);
// standing still costs you
boss.me.hp = boss.me.maxHp; let low = boss.me.hp;
for (let k = 0; k < 60 * 40; k++) { boss.step(); low = Math.min(low, boss.me.hp); boss.me.hp = Math.max(boss.me.hp, 100); }
assert.ok(low < boss.me.maxHp - 30, 'attacks land');
boss.knight.st = 'walk'; boss.troll.st = 'idle'; boss.troll.y = 0;
boss.hurtFoe(boss.troll, 999, boss.troll.x, 400); assert.ok(!boss.over, 'the knight is still up');
boss.hurtFoe(boss.knight, 999, boss.knight.x, 400);
run(60 * 5); assert.ok(!m.boss); assert.equal(m.knight.beaten, 0);
assert.ok([p.l.weapons.armL, p.l.weapons.armR, ...p.l.backpack].some(w => w?.type === 'lance'), 'the lance is yours');
go(1, KNIGHT.x); m.message(q, { t: 'knight' }); assert.ok(!m.bosses[1], 'only one lance');

// ---- golden spear: whoever it cuts hits harder ----
m.arena();
const [a, b] = m.fight.f;
a.angryUntil = 0; m.fight.time = 1;
b.angryUntil = m.fight.time + 5; assert.ok(m.fight.fury(b) > 1); b.angryUntil = 0;

// ---- devil's heart ----
m.fight.hurt(a, 'armL', 999, 0.5, 100, 400, 'blade'); assert.equal(p.l.body.armL, null);
a.hp = 0; a.dead = true; run(2); assert.ok(a.offer > 0); assert.equal(m.phase, 'arena', 'the fight waits for the answer');
m.message(p, { t: 'devil', yes: true });
assert.ok(!a.dead && a.hp === a.maxHp && p.l.body.armL === 'flesh' && a.arms.armL, 'fully healed');
assert.ok(!p.l.heart);
run(2); assert.equal(m.phase, 'arena');
b.hp = 0; b.dead = true; run(2); assert.equal(m.phase, 'result');
assert.equal(p.l.cursed, 1);
run(60 * 5); assert.equal(m.phase, 'city'); assert.equal(m.fight.f[0].maxHp, Math.round(200 * (1 - DEVIL.loss)));
// saying nothing = staying dead
p.l.heart = true; m.arena(); m.fight.f[0].hp = 0; m.fight.f[0].dead = true; run(60 * DEVIL.window + 5); assert.equal(m.phase, 'result'); assert.ok(p.l.heart, 'kept for later');
assert.ok(WEAPONS.gold_spear.damage > WEAPONS.spear.damage * 2);
console.log('KNIGHT CHECKS PASSED');
