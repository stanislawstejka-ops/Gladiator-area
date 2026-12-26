// Bow: draw, release, arrow flies and damages; crouch changes height.
import assert from 'node:assert';
import { Fight } from '../server/world.js';
const load = () => ({ vigor: 0, train: { abs: 0, chest: 0, armL: 0, armR: 0, legs: 0 }, body: { head: 'flesh', torso: 'flesh', armL: 'flesh', armR: 'flesh', legL: 'flesh', legR: 'flesh' },
  weapons: { armL: null, armR: null }, armor: {}, potions: { heal: 0, rage: 0 }, mana: 5, bow: true, arrows: 3 });
const fight = new Fight([load(), load()], { combat: true });
const run = n => { for (let i = 0; i < n; i++) fight.step(); };
run(60); fight.toggleBow(0);
const aim = { x: 700, y: fight.f[1].root.getPosition().y * 50 - 40 };
fight.input(0, { ...aim, fire: true }); run(60);
fight.input(0, { ...aim, fire: false }); run(60);
assert.equal(fight.f[0].l.arrows, 2);
assert.ok(fight.f[1].hp < fight.f[1].maxHp, 'arrow hit');
console.log('arrow damage', fight.f[1].maxHp - fight.f[1].hp);
fight.input(1, { keys: { c: true } }); run(60);
assert.equal(Math.round(fight.f[1].h * 50), 34);
console.log('BOW CHECKS PASSED');
