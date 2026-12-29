// Weapons too heavy for your muscles: the hand is slow, or the weapon will not come up at all.
import assert from 'node:assert';
import { Fight } from '../server/world.js';
import { BODY, WEAPONS, armStrength, lifting, untrained } from '../shared/data.js';

const loadout = (type, train = {}, arm = 'flesh') => ({ money: 0, body: { head: 'flesh', torso: 'flesh', armL: 'flesh', armR: arm, legL: 'flesh', legR: 'flesh' },
  weapons: { armL: null, armR: { type, dur: 100 } }, armor: {}, potions: {}, ores: {}, caught: {}, train: { ...untrained(), ...train }, vigor: 0, lost: {}, backpack: [] });

assert.equal(lifting(armStrength(loadout('sword'), 'armR'), 'sword'), 'ok', 'anyone can use a sword');
assert.equal(lifting(armStrength(loadout('axe'), 'armR'), 'axe'), 'struggle');
assert.equal(lifting(armStrength(loadout('hammer'), 'armR'), 'hammer'), 'cant');
assert.equal(lifting(armStrength(loadout('hammer', { armR: 2 }), 'armR'), 'hammer'), 'struggle', 'the gym helps');
assert.equal(lifting(armStrength(loadout('hammer', { armR: 2 }, 'muscle'), 'armR'), 'hammer'), 'ok', 'so does a muscle arm');

// point the mouse straight up and watch where the weapon goes
const raise = l => {
  const f = new Fight([l], { combat: false }); f.input(0, { keys: {}, x: 480, y: 340 });
  f.input(0, { keys: {}, x: f.f[0].root.getPosition().x * 50 + 30, y: 0 });
  for (let n = 0; n < 90; n++) f.step();
  return Math.sin(f.f[0].arms.armR.body.getAngle()); // -1 = straight up, 1 = straight down
};
assert.ok(raise(loadout('sword')) < -0.6, 'sword goes up');
assert.ok(raise(loadout('hammer')) > 0.2, 'hammer stays down');
assert.ok(raise(loadout('hammer', { armR: 2 }, 'muscle')) < -0.6, 'strong arm lifts the hammer');
console.log('LIFT CHECKS PASSED');
process.exit(0);
