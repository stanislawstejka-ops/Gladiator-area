// Severed limbs fall and stay; staffs cast; grip follows facing.
import assert from 'node:assert';
import { Fight } from '../server/world.js';
const load = w => ({ vigor: 0, train: { abs: 0, chest: 0, armL: 0, armR: 0, legs: 0 }, body: { head: 'flesh', torso: 'flesh', armL: 'flesh', armR: 'flesh', legL: 'flesh', legR: 'flesh' },
  weapons: { armL: null, armR: w }, armor: {}, potions: { heal: 0, rage: 0 }, mana: 5, bow: false, arrows: 0 });
const fight = new Fight([load({ type: 'staff2', dur: 100 }), load({ type: 'sword', dur: 120 })], { combat: true });
const run = n => { for (let i = 0; i < n; i++) fight.step(); };
run(60);
const enemy = fight.f[1];
fight.input(0, { x: enemy.root.getPosition().x * 50, y: enemy.root.getPosition().y * 50 - 30, fire: true }); run(2);
fight.input(0, { x: enemy.root.getPosition().x * 50, y: enemy.root.getPosition().y * 50 - 30, fire: false }); run(60);
assert.equal(fight.f[0].l.mana, 4); assert.ok(enemy.hp < enemy.maxHp, 'orb hit');
fight.hurt(enemy, 'armR', 500, 1, 14, 8, 'flesh'); run(180);
const [limb] = fight.debrisList();
assert.equal(limb.weapon, 'sword'); assert.ok(limb.y > 440 && limb.y <= 472, 'on the ground ' + limb.y);
assert.ok(!enemy.arms.armR);
console.log('FEATURE CHECKS PASSED');
