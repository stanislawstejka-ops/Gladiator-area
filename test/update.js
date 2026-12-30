// Limb health, lost-limb weight, armor sets, upgrades, early fight, slow clock, god panel, jobs, free square.
import assert from 'node:assert';
import { Match } from '../server/match.js';
import { SHOPS, JOBS, KNIGHT, weightOf, maxHealth, LIMB_HEALTH, TROLL } from '../shared/data.js';

const sent = [];
const m = new Match('U', () => {}); clearInterval(m.loop);
const ws = i => ({ readyState: 1, send: d => sent.push([i, JSON.parse(d)]), close() {} });
const p = m.join(ws(0)), r = m.join(ws(1)); clearInterval(m.loop);
const run = s => { for (let k = 0; k < s * 60; k++) m.update(); };
const say = (who, msg) => m.message(who, msg);
const f = (i = 0) => m.fight.f[i];
const go = (x, i = 0) => m.fight.moveTo(f(i), { x: x / 50, y: f(i).root.getPosition().y });
const shop = id => go(SHOPS.find(s => s.id === id).x);

// training a limb raises health
assert.equal(f().maxHp, 200);
p.l.train.armL = 2; p.l.train.legs = 1; m.fight = m.rebuildCity();
assert.equal(f().maxHp, 200 + 3 * LIMB_HEALTH);

// armor sets
p.l.money = 5000; shop('smith');
say(p, { t: 'buy', shop: 'smith', item: 'leather_chest' }); assert.ok(!p.l.armor.chest, 'single pieces are not sold');
say(p, { t: 'buy', shop: 'smith', item: 'set_gem' });
assert.deepEqual(Object.keys(p.l.armor).sort(), ['boots', 'bracersL', 'bracersR', 'chest', 'greaves']); assert.equal(p.l.money, 4710);
say(p, { t: 'buy', shop: 'smith', item: 'sword', side: 'armL' });

// a lost limb's gear weighs nothing
const all = weightOf(p.l);
p.l.body.armL = null; const noArm = weightOf(p.l);
assert.equal(noArm, Math.round(all - 6 - 4.5 - 2.5 - 2 * 2), 'arm, sword, shoulder and arm muscle are gone');
p.l.body.legL = p.l.body.legR = null; p.l.body.armR = null;
m.fight = m.rebuildCity(); const x0 = f().root.getPosition().x;
say(p, { t: 'input', hb: 1, keys: { d: true }, x: 0, y: 0 }); for (let k = 0; k < 90; k++) m.fight.step();
assert.ok(f().root.getPosition().x > x0 + 0.5, 'even with no limbs you can still move');
say(p, { t: 'input', hb: 1, keys: {}, x: 0, y: 0 });
for (const k of ['armL', 'armR', 'legL', 'legR']) p.l.body[k] = 'flesh'; m.fight = m.rebuildCity();

// upgrades
say(p, { t: 'upgrade', where: 'armL' }); assert.ok(!p.l.weapons.armL.lv, 'only at the upgrade shop');
shop('upgrade'); const gold = p.l.money;
say(p, { t: 'upgrade', where: 'armL' }); assert.equal(p.l.weapons.armL.lv, 1); assert.equal(p.l.weapons.armL.dur, 144); assert.ok(p.l.money < gold);
for (let k = 0; k < 4; k++) say(p, { t: 'upgrade', where: 'armL' }); assert.equal(p.l.weapons.armL.lv, 3, 'three levels at most');
say(p, { t: 'drag', from: 'slot:armL', to: 'bag' }); assert.equal(p.l.backpack[0].lv, 3, 'the level stays with the weapon');

// the free square takes anything
say(p, { t: 'drag', from: 'bag:0', to: 'pocket' }); assert.equal(p.l.pocket.type, 'sword'); assert.equal(p.l.backpack.length, 0);
p.l.potions.heal = 2; say(p, { t: 'drag', from: 'potion:heal', to: 'pocket' });
assert.equal(p.l.pocket.type, 'heal'); assert.equal(p.l.potions.heal, 1); assert.equal(p.l.backpack[0].type, 'sword', 'what was there goes home');
p.l.ores.blue = 1; say(p, { t: 'drag', from: 'ore:blue', to: 'pocket' }); assert.equal(p.l.pocket.kind, 'ore'); assert.equal(p.l.potions.heal, 2);
say(p, { t: 'drag', from: 'slot:helmet', to: 'pocket' }); assert.equal(p.l.pocket.kind, 'ore', 'empty square: nothing happens');
say(p, { t: 'drag', from: 'slot:bracersL', to: 'pocket' }); assert.ok(!p.l.armor.bracersL); assert.equal(p.l.ores.blue, 1);
say(p, { t: 'drag', from: 'pocket', to: 'chest' }); assert.ok(p.l.pocket, 'a shoulder does not go on the chest');
say(p, { t: 'drag', from: 'pocket', to: 'bracersR' }); assert.ok(!p.l.pocket && p.l.armor.bracersR);
say(p, { t: 'drag', from: 'bag:0', to: 'armR' }); assert.equal(p.l.weapons.armR.type, 'sword');
p.l.heart = true; say(p, { t: 'drag', from: 'heart', to: 'pocket' }); assert.ok(!p.l.heart); say(p, { t: 'drag', from: 'pocket', to: 'bag' }); assert.ok(p.l.heart);
p.l.heart = false;

// jobs
for (const id of Object.keys(JOBS)) {
  go(JOBS[id].x); const before = p.l.money;
  say(p, { t: 'job', id }); assert.equal(p.l.job?.id, id); say(p, { t: 'input', hb: 1, keys: { d: true }, x: 0, y: 0 });
  run(JOBS[id].time - 1); assert.equal(p.l.money, before, 'takes time');
  assert.ok(Math.abs(f().root.getPosition().x * 50 - JOBS[id].x) < 5, 'you stay at your work');
  run(1.2); assert.equal(p.l.money, before + JOBS[id].pay); assert.equal(p.l.job, null); assert.equal(f().inside, null);
  say(p, { t: 'input', hb: 1, keys: {}, x: 0, y: 0 });
}
go(JOBS.pigs.x); say(p, { t: 'job', id: 'pigs' }); say(p, { t: 'job', id: null }); assert.equal(p.l.job, null);
m.city();

// the clock runs at a quarter speed during a boss fight, and the horn breaks the fight off when it runs out
go(KNIGHT.x); say(p, { t: 'knight' }); assert.ok(m.bosses[0]);
let clock = m.timer; run(4); assert.ok(Math.abs(clock - m.timer - 1) < 0.05);
say(r, { t: 'ready' }); say(p, { t: 'ready' }); assert.equal(m.phase, 'city', 'not while somebody fights a boss');
m.timer = 0.01; run(0.1); assert.equal(m.phase, 'arena'); assert.ok(!m.bosses[0]); assert.equal(m.knight.by, null);
assert.ok(sent.some(([i, x]) => i === 0 && x.t === 'bossend' && x.horn));

// early fight needs both
m.city(); say(p, { t: 'ready' }); assert.equal(m.phase, 'city'); say(p, { t: 'ready' }); say(r, { t: 'ready' }); assert.equal(m.phase, 'city', 'taken back');
say(p, { t: 'ready' }); assert.equal(m.phase, 'arena');

// god panel
say(p, { t: 'god', code: 'wrong', hp: 999 }); assert.notEqual(f().maxHp, 999);
say(p, { t: 'god', code: 'kirolo', hp: 999, str: 80 }); assert.equal(f().maxHp, 999); assert.equal(f().hp, 999); assert.ok(f().parts.head > 200);
say(p, { t: 'god', code: 'kirolo', give: 'ak47' }); assert.equal(f().arms[f().active].w, 'ak47');
const rival = f(1).hp;
for (let k = 0; k < 90; k++) { const at = f(1).root.getPosition(); say(p, { t: 'input', hb: 1, keys: {}, fire: true, x: at.x * 50, y: at.y * 50 - 20 }); m.update(); }
assert.ok(f(1).hp < rival, 'the AK hits');
say(p, { t: 'god', code: 'kirolo', reset: true }); assert.ok(f().maxHp < 300);
m.city(); go(KNIGHT.x); say(p, { t: 'knight' }); say(p, { t: 'god', code: 'kirolo', give: 'ak47', hp: 5000 });
assert.equal(m.bosses[0].me.maxHp, 5000); assert.equal(f().maxHp, 5000, 'the rival sees the same health');
const big = m.bosses[0].troll.hp; for (let k = 0; k < 300; k++) { const b = m.bosses[0]; say(p, { t: 'input', hb: 1, keys: {}, fire: true, x: b.troll.x, y: 380 }); m.update(); }
assert.ok(m.bosses[0].troll.hp < big, 'and hits bosses');
console.log('UPDATE CHECKS PASSED'); process.exit(0);
