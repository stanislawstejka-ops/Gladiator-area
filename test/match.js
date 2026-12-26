// Two bot players run a whole tournament against a real server.
import assert from 'node:assert';
import { SHOPS } from '../shared/data.js';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
const port = 3999;
const server = spawn('node', ['server/index.js'], { env: { ...process.env, PORT: port, PREP_SECONDS: 25 }, stdio: ['ignore', 'pipe', 'inherit'] });
process.on('exit', () => server.kill());
await new Promise(r => server.stdout.once('data', r));
const sleep = ms => new Promise(r => setTimeout(r, ms));
function bot(code) {
  const b = { state: null, snap: null, hits: 0, sounds: new Set(), ws: new WebSocket(`ws://localhost:${port}`) };
  b.send = m => b.ws.send(JSON.stringify(m));
  b.ws.on('open', () => b.send({ t: 'join', code, token: b.token }));
  b.ws.on('message', d => { const m = JSON.parse(d);
    if (m.t === 'joined') { b.you = m.you; b.token = m.token; } if (m.t === 'state') b.state = m; if (m.t === 'error') b.error = m.msg;
    if (m.t === 'snap') { b.snap = m.f; for (const e of m.ev) { b.sounds.add(e.s); if (e.d) b.hits++; } } });
  return b;
}
const a = bot('TEST'); await sleep(200); const b = bot('TEST'); await sleep(300);
const third = bot('TEST'); await sleep(200);
assert.ok(third.error, 'third player rejected');
assert.equal(a.state.phase, 'city'); assert.equal(a.state.time, 25);
const started = Date.now();
// walk player A to the blacksmith and buy a sword
a.send({ t: 'input', keys: { a: true } });
while (a.snap[0].x > SHOPS[0].x + 70) await sleep(50);
a.send({ t: 'input', keys: {} });
a.send({ t: 'buy', shop: 'smith', item: 'sword', side: 'armR' }); await sleep(200);
assert.equal(a.state.players[0].weapons.armR.type, 'sword'); assert.equal(a.state.players[0].money, 90);
a.send({ t: 'sell', item: 'sword', side: 'armR' }); await sleep(100);
assert.equal(a.state.players[0].money, 125, 'sold for half');
a.send({ t: 'buy', shop: 'smith', item: 'bow' }); await sleep(100);
assert.equal(a.state.players[0].arrows, 10);
a.send({ t: 'bow' }); await sleep(100); assert.ok(a.snap[0].bow);
a.send({ t: 'bow' }); await sleep(100); assert.ok(!a.snap[0].bow);
a.send({ t: 'buy', shop: 'alch', item: 'heal' }); await sleep(100);
assert.equal(a.state.players[0].money, 35, 'cannot buy from a distant shop');
// free training: walk out of the smithy, into the gym, and do sit-ups
a.send({ t: 'input', keys: { d: true } });
while (a.snap[0].x < SHOPS[2].x - 40) await sleep(50);
a.send({ t: 'input', keys: {} });
a.send({ t: 'inside', shop: 'train' });
for (let i = 0; i < 5; i++) a.send({ t: 'rep', kind: 'armL' }); // spam clicking
await sleep(800);
assert.equal(a.state.players[0].reps.armL, 1, 'only finished reps count, not clicks');
for (let i = 1; i < 8; i++) { a.send({ t: 'rep', kind: 'armL' }); await sleep(650); }
assert.equal(a.state.players[0].train.armL, 1, 'level up after 8 reps');
assert.equal(a.state.players[0].train.armR, 0, 'the other arm is unchanged'); assert.equal(a.state.players[0].money, 35, 'training is free');
while (a.state.phase === 'city') await sleep(200);
const prep = (Date.now() - started) / 1000; console.log('city lasted ~', prep.toFixed(1), 's');
assert.equal(a.state.phase, 'arena');
// bot A charges and swings; bot B stands still
let t = 0, fights = 0, last = 'arena';
while (a.state.phase !== 'over' && Date.now() - started < 400000) {
  if (a.state.phase !== last) { console.log('phase', a.state.phase, a.state.players.map(p => p.score)); last = a.state.phase; }
  if (a.state.phase === 'arena' && a.snap) {
    const [me, you] = a.snap, dx = you.x - me.x; t += 0.05;
    const ang = Math.sin(t * 9) * 2.2;
    a.send({ t: 'input', keys: { d: dx > 85, a: dx < -85 }, x: me.x + Math.sign(dx) * Math.cos(ang) * 100, y: me.y - 35 + Math.sin(ang) * 100 });
  } else a.send({ t: 'input', keys: {} });
  await sleep(50);
}
console.log('damaging hits', a.hits, 'sounds', [...a.sounds], 'score', a.state.players.map(p => p.score), 'champion', a.state.champion);
assert.equal(a.state.phase, 'over'); assert.ok(a.hits > 3);
// reconnect with the same token
b.ws.close(); await sleep(200); assert.ok(a.state.paused);
const b2 = bot('TEST'); b2.token = b.token; await sleep(400); assert.equal(b2.you, 1); assert.ok(!a.state.paused);
console.log('ALL CHECKS PASSED');
server.kill(); process.exit(0);
