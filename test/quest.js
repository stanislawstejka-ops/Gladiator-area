// Fast equip, dash, the goblins' quest, the troll fight, the blades and the skeletons.
import assert from 'node:assert';
import { Match } from '../server/match.js';
import { Fight } from '../server/world.js';
import { SHOPS, GOBLINS, TROLL, SKELETON, STREET, STREET_EXIT } from '../shared/data.js';

const sent = [];
const m = new Match('Q', () => {}); clearInterval(m.loop);
const ws = i => ({ readyState: 1, send: d => sent.push([i, JSON.parse(d)]), close() {} });
const p = m.join(ws(0)), r = m.join(ws(1)); clearInterval(m.loop);
const go = (i, x) => m.fight.moveTo(m.fight.f[i], { x: x / 50, y: m.fight.f[i].root.getPosition().y });
const q = () => m.quest, say = (who, a, id) => m.message(who, { t: 'quest', a, id });
const run = n => { for (let k = 0; k < n; k++) m.update(); };

say(p, 'accept'); assert.equal(q().owner, null, 'must stand by the goblins');
go(0, GOBLINS.x); say(p, 'accept'); assert.equal(q().owner, 0);
go(1, GOBLINS.x); say(r, 'accept'); assert.equal(q().owner, 0, 'only one player gets the job');
const best = q().crystals.reduce((a, b) => a.clouds > b.clouds ? a : b), weak = q().crystals.find(c => c !== best);
say(p, 'crystal', best.id); assert.equal(q().stage, 'crystal', 'crystals are in the Old Street');
const x = () => m.fight.f[0].root.getPosition().x * 50;
m.message(p, { t: 'street', to: 1 }); assert.ok(x() < 4200, 'only through the archway');
go(0, STREET.arch); m.message(p, { t: 'street', to: 1 }); assert.ok(Math.abs(x() - STREET_EXIT) < 5);
m.message(p, { t: 'input', keys: { a: true }, x: 0, y: 0 }); run(200); assert.ok(x() > STREET.x0, 'a wall ends the street');
go(0, weak.x); say(p, 'crystal', weak.id); assert.equal(q().stage, 'crystal', 'a weak crystal does nothing');
go(0, best.x); say(p, 'crystal', best.id); assert.equal(q().stage, 'door');
go(0, STREET_EXIT); m.message(p, { t: 'street', to: 0 }); assert.ok(Math.abs(x() - STREET.arch) < 5);
go(0, SHOPS.find(s => s.id === 'cave').x); m.message(p, { t: 'inside', shop: 'cave' });
say(p, 'enter'); assert.ok(!m.boss, 'the door is still locked');
say(p, 'unlock'); say(p, 'enter'); assert.ok(m.boss);

const clock = m.timer, money = p.l.money; run(200);
assert.ok(Math.abs(clock - m.timer - 200 / 60 * 0.25) < 0.05, 'the town clock runs at a quarter speed');
assert.ok(sent.some(([i, x]) => i === 0 && x.t === 'boss' && x.l), 'the fighter is told about the fight');
assert.ok(!sent.some(([i, x]) => i === 1 && x.t === 'boss'), 'the rival is not');
m.boss.me.hp = 0; m.boss.me.dead = true; run(200);
assert.ok(!m.boss); assert.equal(q().stage, 'open', 'you can try again'); assert.equal(p.l.money, money);

// the troll hurts a player who stands still, with each of its attacks
m.message(p, { t: 'inside', shop: 'cave' }); say(p, 'enter');
let boss = m.boss; const seen = new Set(); let low = boss.me.hp;
for (let k = 0; k < 60 * 120 && !boss.me.dead; k++) { boss.step(); if (boss.troll.st === 'act') seen.add(boss.troll.atk); low = Math.min(low, boss.me.hp); boss.me.hp = Math.max(boss.me.hp, 100); }
assert.deepEqual([...seen].sort(), ['leap', 'smash', 'wave']); assert.ok(low < boss.me.maxHp - 30, 'troll attacks land');
// a dash dodges
boss.me.safe = 0; boss.me.dashAt = boss.time; boss.me.dashDir = 1; assert.equal(boss.hurtPlayer(50, 0), false);

// up and down works here, and the troll only reaches its own depth
boss.me.dashAt = -9; boss.me.z = 0; boss.input(0, { keys: { s: true }, x: 0, y: 0 }); for (let k = 0; k < 30; k++) { boss.troll.st = 'stun'; boss.troll.t = 0; boss.step(); }
assert.ok(boss.me.z > 20, 'S walks towards you');
boss.troll.z = -30; boss.me.z = 60; const before = boss.troll.hp; boss.hurtPlayer = () => assert.fail('smash reached another depth');
boss.troll.st = 'act'; boss.troll.atk = 'smash'; boss.troll.t = 0.5; boss.troll.done = 0; boss.troll.x = boss.me.root.getPosition().x * 50 + 100; boss.troll.face = -1; boss.smash();
delete boss.hurtPlayer; assert.equal(boss.troll.hp, before); boss.rocks = [];
// beat it: swing the arm in circles next to the troll
boss.troll.st = 'idle'; boss.troll.t = 0;
let hits = boss.troll.hp;
for (let k = 0; k < 60 * 170 && boss.troll.st !== 'dead'; k++) {
  boss.troll.st = 'stun'; boss.troll.t = 0; boss.troll.y = 0; boss.me.z = boss.troll.z;
  boss.moveTo(boss.me, { x: (boss.troll.x - 100) / 50, y: boss.me.root.getPosition().y });
  const a = k / 6, at = boss.me.root.getPosition();
  boss.input(0, { keys: {}, x: at.x * 50 + Math.cos(a) * 100, y: at.y * 50 - 35 + Math.sin(a) * 100 });
  boss.step();
}
assert.equal(boss.troll.st, 'dead', `troll survived with ${boss.troll.hp} of ${hits}`);
say(p, 'leave'); run(1); assert.ok(m.boss, 'not without the head');
boss.moveTo(boss.me, { x: boss.headX() / 50, y: boss.me.root.getPosition().y }); say(p, 'head'); assert.ok(boss.took);
boss.moveTo(boss.me, { x: 1.2, y: boss.me.root.getPosition().y }); say(p, 'leave'); run(2);
assert.ok(!m.boss); assert.equal(q().stage, 'head');

// the reward
p.l.weapons.armR = { type: 'sword', dur: 50 };
go(0, GOBLINS.x); say(p, 'turnin'); assert.equal(q().stage, 'done');
assert.equal(p.l.weapons.armL.type, 'goblin_blade'); assert.equal(p.l.weapons.armR.type, 'goblin_blade');
assert.deepEqual(p.l.backpack.map(i => i.type), ['sword']);

// skeletons, fast equip and dash in the arena
m.arena();
m.message(p, { t: 'summon' }); assert.equal(m.fight.minions.length, SKELETON.count);
m.message(p, { t: 'summon' }); assert.equal(m.fight.minions.length, SKELETON.count, 'once per battle');
const rival = m.fight.f[1], full = rival.hp; run(60 * 8);
assert.ok(rival.hp < full, 'skeletons fight for you');
m.fight.hitMinion(m.fight.minions[0], 999); m.fight.moveMinions(); assert.equal(m.fight.minions.length, SKELETON.count - 1, 'and can be broken');

m.arena(); const me = () => m.fight.f[0], wait = () => run(20);
m.message(p, { t: 'hotbar', n: 1 }); assert.equal(me().active, 'armL'); wait();
m.message(p, { t: 'hotbar', n: 4 }); assert.equal(p.l.weapons.armL.type, 'sword'); assert.equal(me().arms.armL.w, 'sword'); assert.equal(p.l.backpack[0].type, 'goblin_blade'); wait();
p.l.bow = true; p.l.arrows = 3;
m.message(p, { t: 'hotbar', n: 3 }); assert.ok(me().bow); wait();
m.message(p, { t: 'hotbar', n: 2 }); assert.ok(!me().bow); assert.equal(me().active, 'armR'); wait();
const x0 = me().root.getPosition().x; m.message(p, { t: 'dash', dir: 1 }); run(12);
assert.ok(me().root.getPosition().x - x0 > 1.5, 'dash moves you fast');
console.log('QUEST CHECKS PASSED'); process.exit();
