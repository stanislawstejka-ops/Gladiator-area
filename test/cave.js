// Cave: ores spawn, swings are rate limited, selling pays, diamond armor needs blue ore.
import assert from 'node:assert';
import { Match } from '../server/match.js';
import { SHOPS, ORES, CAVE, CAVE_LEVELS } from '../shared/data.js';
const sock = () => ({ readyState: 1, sent: [], send(d) { this.sent.push(JSON.parse(d)); }, close() {} });
const match = new Match('T', () => {}); clearInterval(match.loop);
const ws = sock(), p = match.join(ws); match.join(sock());
const goTo = id => match.fight.moveTo(match.fight.f[0], { x: SHOPS.find(s => s.id === id).x / 50, y: match.fight.f[0].root.getPosition().y });

match.message(p, { t: 'inside', shop: 'cave' });
const levels = ws.sent.filter(m => m.t === 'cave').at(-1).levels;
assert.equal(levels.length, CAVE_LEVELS.length);
levels.forEach((ores, i) => {
  assert.equal(ores.length, CAVE_LEVELS[i].count);
  for (const o of ores) assert.ok(o.x >= 140 && o.x <= 820 && o.y >= 0 && o.y < CAVE.open && Number.isFinite(o.rot), 'ore inside its level');
});
assert.ok(levels.at(-1).filter(o => o.kind === 'blue').length >= 3, 'the bottom has blue ore');
assert.ok(!levels.slice(0, 2).flat().some(o => o.kind === 'blue' || o.kind === 'pink'), 'good ores are only deeper');

const deep = levels.length - 1, blue = levels[deep].find(o => o.kind === 'blue');
match.message(p, { t: 'mine', level: 99, id: blue.id }); match.message(p, { t: 'mine', level: 'length', id: blue.id }); // junk is ignored
for (let i = 0; i < 20; i++) match.message(p, { t: 'mine', level: deep, id: blue.id }); // spam
assert.equal(p.cave[deep].find(o => o.id === blue.id).hp, ORES.blue.hits - 1, 'spam counts as one swing');
for (let i = 0; i < ORES.blue.hits; i++) { match.tick += 30; match.message(p, { t: 'mine', level: deep, id: blue.id }); }
assert.equal(p.l.ores.blue, 1);
match.message(p, { t: 'inside', shop: 'cave' });
assert.equal(p.cave[deep].length, CAVE_LEVELS[deep].count - 1, 'mined ore does not come back in the same visit');

p.l.money = 1000; goTo('smith');
match.message(p, { t: 'buy', shop: 'smith', item: 'set_diamond' });
assert.ok(!p.l.armor.chest, 'one blue ore is not enough');
p.l.ores.blue = 5; match.message(p, { t: 'buy', shop: 'smith', item: 'set_diamond' });
assert.equal(p.l.armor.boots.type, 'diamond_boots'); assert.equal(p.l.armor.bracersR.type, 'diamond_shoulders'); assert.equal(p.l.ores.blue, 0);

p.l.ores.red = 3; const money = p.l.money;
match.message(p, { t: 'sellore', kind: 'red' });
assert.equal(p.l.money, money, 'cannot sell away from the Sell Shop');
goTo('sell');
match.message(p, { t: 'sellore', kind: 'red' }); assert.equal(p.l.money, money + ORES.red.price);
match.message(p, { t: 'sellore', kind: 'red', all: true }); assert.equal(p.l.money, money + 3 * ORES.red.price);
match.message(p, { t: 'buy', shop: 'sell', item: 'arm:iron' }); assert.equal(p.l.body.armR, 'flesh');
match.city(); assert.equal(p.cave, null, 'new ores next town visit');
console.log('CAVE CHECKS PASSED');
