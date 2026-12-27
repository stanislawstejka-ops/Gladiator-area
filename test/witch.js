// Catching, the witch, the centaur, the root arm and the backpack.
import assert from 'node:assert';
import { Match } from '../server/match.js';
import { SHOPS, horseAt, weightOf, isCentaur, ROT } from '../shared/data.js';

const m = new Match('X', () => {}); clearInterval(m.loop);
const ws = () => ({ readyState: 1, send() {}, close() {} });
const p = m.join(ws()), q = m.join(ws()); clearInterval(m.loop);
const f = () => m.fight.f[0];
const go = x => m.fight.moveTo(f(), { x: x / 50, y: f().root.getPosition().y });
const shop = id => { go(SHOPS.find(s => s.id === id).x); m.message(p, { t: 'inside', shop: id }); };

shop('witch'); m.message(p, { t: 'merge', kind: 'horse' });
assert.ok(!isCentaur(p.l), 'no horse, no operation');
m.message(p, { t: 'inside', shop: null });
go(horseAt(0, 0) + 600); m.message(p, { t: 'catch', kind: 'horse' }); assert.ok(!p.l.caught.horse, 'too far away');
go(horseAt(0, 0)); m.message(p, { t: 'catch', kind: 'horse' }); assert.ok(p.l.caught.horse);
m.message(p, { t: 'catch', kind: 'rot' }); assert.ok(!p.l.caught.rot, 'the rot is only in the cave');
shop('cave'); m.message(p, { t: 'catch', kind: 'rot' }); assert.ok(p.l.caught.rot);

p.l.money = 2000;
shop('smith'); for (const item of ['leather_greaves', 'sword']) m.message(p, { t: 'buy', shop: 'smith', item, side: 'armL' });
m.message(p, { t: 'buy', shop: 'smith', item: 'axe', side: 'armL' });
assert.equal(p.l.weapons.armL.type, 'axe'); assert.deepEqual(p.l.backpack.map(i => i.type), ['sword'], 'the old weapon is kept');
m.message(p, { t: 'equip', index: 0, side: 'R' }); assert.equal(p.l.weapons.armR.type, 'sword'); assert.equal(p.l.backpack.length, 0);
m.message(p, { t: 'handswap' }); assert.equal(p.l.weapons.armL.type, 'sword');
m.message(p, { t: 'unequip', slot: 'armL' }); assert.equal(p.l.weapons.armL, null); assert.equal(p.l.backpack[0].type, 'sword');

const kg = weightOf(p.l), hp = f().maxHp;
shop('witch'); m.message(p, { t: 'merge', kind: 'horse' });
assert.ok(isCentaur(p.l)); assert.equal(p.l.armor.greaves, undefined); assert.ok(p.l.backpack.some(i => i.type === 'leather_greaves'));
assert.ok(f().maxHp > hp && weightOf(p.l) > kg);
m.message(p, { t: 'equip', index: p.l.backpack.findIndex(i => i.type === 'leather_greaves'), side: 'R' });
assert.equal(p.l.armor.greaves, undefined, 'centaurs wear no leg armor');
m.message(p, { t: 'merge', kind: 'rot', side: 'armL' });
assert.equal(p.l.body.armL, 'rot'); assert.ok(!p.l.caught.rot);
m.message(p, { t: 'equip', index: 0, side: 'L' }); assert.equal(p.l.weapons.armL, null, 'a root arm holds nothing');

// town speed, then the arena
const speed = i => { const g = m.fight.f[i]; g.keys = { d: true }; for (let n = 0; n < 30; n++) m.fight.step(); g.keys = {}; return g.root.getLinearVelocity().x; };
m.message(p, { t: 'inside', shop: null }); m.arena();
assert.ok(speed(0) > speed(1) * 1.2, 'a centaur is faster');
const fight = m.fight, [a, b] = fight.f;
const near = () => { fight.moveTo(b, { x: a.root.getPosition().x + 4, y: b.root.getPosition().y }); b.root.setLinearVelocity({ x: 0, y: 0 }); };
for (let n = 0; n < 60; n++) fight.step(); near(); a.facing = 1;
fight.input(0, { keys: {}, x: b.root.getPosition().x * 50, y: b.root.getPosition().y * 50 - 30 });
m.message(p, { t: 'roots' }); let n = 0; while (!b.rooted && n++ < 60) fight.step();
assert.ok(b.rooted > 0, 'the roots reach the rival');
const x = b.root.getPosition().x; fight.input(1, { keys: { d: true, w: true }, x: 0, y: 0 }); for (let k = 0; k < 60; k++) fight.step();
assert.ok(Math.abs(b.root.getPosition().x - x) < 0.05, 'held in place');
for (let k = 0; k < ROT.hold * 60; k++) fight.step();
assert.ok(b.root.getPosition().x > x + 0.5, 'and free again');
m.message(p, { t: 'roots' }); assert.equal(fight.roots.length, 0, 'the roots need time to grow back');
a.active = 'armL'; near(); const full = b.hp;
fight.input(1, { keys: {}, x: 0, y: 0 });
for (let k = 0; k < 90; k++) { fight.input(0, { keys: {}, fire: true, x: b.root.getPosition().x * 50, y: (b.root.getPosition().y - 0.5) * 50 }); fight.step(); }
assert.ok(b.hp < full, 'leaves hurt');
// the wizard heals what was cut off
m.phase = 'city'; m.fight = m.rebuildCity(); p.l.money = 100;
assert.ok(!SHOPS.some(s => s.id === 'body'), 'the body shop is gone');
p.l.body.legL = null; p.l.lost.legL = 'horse';
m.message(p, { t: 'mend', part: 'legL' }); assert.equal(p.l.body.legL, null, 'only inside the wizard house');
shop('alch'); m.message(p, { t: 'mend', part: 'legL' });
assert.equal(p.l.body.legL, 'horse'); assert.equal(p.l.money, 40);
p.l.body.legR = null; m.message(p, { t: 'mend', part: 'legR' }); assert.equal(p.l.body.legR, null, 'costs gold');
console.log('WITCH CHECKS PASSED'); process.exit();
