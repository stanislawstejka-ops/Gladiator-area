// The knight in the Old Street. Half one: he fights from his horse. Half two: the horse stands up on two legs,
// all muscle, and the knight carries on alone with a lance he throws and has to go and fetch.
import { Fight } from './world.js';
import { BossFight } from './boss.js';
import { WORLD, LANE, BOW, KICK, ROT, KNIGHT } from '../shared/data.js';

const S = WORLD.scale, DT = 1 / 60, G = WORLD.ground;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = list => list[Math.floor(Math.random() * list.length)];

export class KnightFight extends BossFight {
  shockHit() { return false; } // waves break on armour and stone
  constructor(loadout) {
    super(loadout);
    // "troll" is the big one, whoever it is: rider and horse first, later the standing horse
    this.troll = { x: 740, y: 0, z: 10, face: -1, hp: KNIGHT.hp, st: 'intro', t: 0, atk: null, last: null };
    this.phase = 1; this.knight = null; this.lance = null; this.mud = []; this.events.length = 0;
    this.events.push({ s: 'roar', x: 740, y: G - 150 });
  }

  // ---- who can be hit ----
  foes() {
    const list = [{ o: this.troll, half: this.phase === 1 ? 80 : 52, tall: this.phase === 1 ? 170 : 215 }];
    if (this.knight) list.push({ o: this.knight, half: 30, tall: 120 });
    return list.filter(f => f.o.hp > 0 && f.o.st !== 'intro' && f.o.st !== 'change');
  }
  foeAt(x, y, pad = 0) { return this.foes().find(({ o, half, tall }) => Math.abs(x - o.x) < half + pad && y > G - tall - (o.y || 0) && y < G - (o.y || 0))?.o; }
  hurtFoe(o, dmg, x, y, sound = 'flesh') {
    if (o.hp <= 0 || o.st === 'intro' || o.st === 'change') return;
    if (o.st === 'stun') dmg *= 1.4;
    dmg = Math.max(1, Math.round(dmg));
    o.hp = Math.max(0, o.hp - dmg);
    this.events.push({ s: sound, x, y: y + o.z, z: o.z, d: dmg, blood: o !== this.troll || this.phase === 2 });
    if (this.phase === 1) { if (o.hp <= KNIGHT.hp / 2) this.change(); }
    else if (o.hp === 0) { o.st = 'dead'; o.t = 0; o.y = 0; if (o === this.troll) this.mud = []; else this.lance = null; this.events.push({ s: 'roar', x: o.x, y: G - 150 }); }
  }
  change() { // he jumps off; the horse gets up
    const h = this.troll, hp = h.hp;
    this.phase = 2;
    const x = clamp(h.x + (h.x < WORLD.w / 2 ? 170 : -170), 100, WORLD.w - 100);
    this.knight = { x, z: h.z, y: 0, face: h.face, hp: Math.max(1, hp), st: 'change', t: 0, from: h.x };
    Object.assign(h, { hp: KNIGHT.horseHp, st: 'change', t: 0, y: 0, last: null, atk: null });
    delete h.goal;
    this.events.push({ s: 'roar', x: h.x, y: G - 200 }, { s: 'quake', x: h.x, y: G });
  }
  prey() {
    const o = this.foes().map(f => f.o).sort((a, b) => Math.abs(a.x - this.px()) - Math.abs(b.x - this.px()))[0];
    return o ? { x: o.x / S, z: o.z, reach: 70 / S, hit: d => this.hurtFoe(o, d, o.x, G - 80, 'blade') } : null;
  }
  kickHit(f) {
    f.kicked = true;
    for (const { o, half } of this.foes()) {
      const dx = (o.x - this.px()) * f.facing;
      if (this.level2(o, f.z) && dx > -half && dx < KICK.reach * S + half && this.feet() > G - 100 - (o.y || 0)) return this.hurtFoe(o, KICK.damage * 1.6, o.x - f.facing * half, G - 40);
    }
  }
  level2(o, z, reach = 40) { return Math.abs(z - o.z) <= reach; }
  crawlRoots() {
    this.roots = this.roots.filter(r => {
      r.x += r.dir * ROT.speed * DT; r.gone += ROT.speed * DT;
      const hit = this.foes().find(({ o, half }) => Math.abs(r.x - o.x) < half && this.level2(o, r.z) && (o.y || 0) < 20);
      if (hit) { this.hurtFoe(hit.o, 20, r.x, G - 30, 'wood'); return false; }
      return r.gone < ROT.range && r.x > 0 && r.x < WORLD.w;
    });
  }
  flyArrows() {
    this.arrows = this.arrows.filter(r => {
      r.vy += (r.magic || r.bullet ? 0 : r.leaf ? 2 : 9) * DT; r.x += r.vx * DT; r.y += r.vy * DT; r.life -= DT;
      const x = r.x * S, y = r.y * S, o = this.foeAt(x, y, -8);
      if (o && this.level2(o, r.z)) { this.hurtFoe(o, this.arrowDamage(r), x, y, 'blade'); return false; }
      return r.life > 0 && y < G && x > 10 && x < WORLD.w - 10;
    });
  }

  // ---- the horse, with or without a rider ----
  set(st) { this.troll.st = st; this.troll.t = 0; delete this.troll.done; }
  choose(list) { const h = this.troll, a = h.last === null ? list[0] : pick(list.filter(x => x !== h.last)); h.atk = h.last = a; return a; }
  thinkHorse() {
    const h = this.troll, me = this.px(), mz = this.me.z;
    if (h.hp <= 0) { h.t += DT; return; }
    h.t += DT;
    const face = () => { if (Math.abs(me - h.x) > 20) h.face = me > h.x ? 1 : -1; };
    if (h.st === 'intro') { face(); if (h.t > 1.6) this.set('idle'); }
    else if (h.st === 'change') { face(); if (h.t > KNIGHT.change) this.set('idle'); }
    else if (h.st === 'idle') {
      face(); h.z += clamp(mz - h.z, -50 * DT, 50 * DT);
      if (Math.abs(me - h.x) > 200) h.x += h.face * 90 * DT;
      if (h.t > (this.phase === 1 ? 1.2 : 1.4)) {
        const a = this.choose(this.phase === 1 ? ['charge', 'stomp'] : ['arms', 'mud', 'fire']);
        if (a === 'mud') { h.goal = me < WORLD.w / 2 ? WORLD.w - 95 : 95; this.set('go'); }
        else {
          if (a === 'stomp') { h.from = h.x; h.to = clamp(me, 100, WORLD.w - 100); h.fromz = h.z; h.toz = mz; }
          if (a === 'charge') { h.z = mz; h.from = h.x; h.to = me < h.x ? 90 : WORLD.w - 90; h.face = h.to > h.x ? 1 : -1; h.toz = mz; }
          this.set('tell');
        }
      }
    } else if (h.st === 'go') { // to the corner
      h.face = h.goal > h.x ? 1 : -1; h.x += h.face * Math.min(330 * DT, Math.abs(h.goal - h.x));
      if (Math.abs(h.goal - h.x) < 2) { h.face = h.goal > WORLD.w / 2 ? -1 : 1; delete h.goal; this.set('tell'); } // looks at you, then turns round
    } else if (h.st === 'tell') { if (h.t > KNIGHT.tell) { this.set('act'); h.done = 0; h.toward = me > h.x ? 1 : -1; } }
    else if (h.st === 'act') h.atk === 'mud' ? this.mudAttack() : this[h.atk]();
    else if (h.st === 'stun' || h.st === 'rest') { if (h.t > (h.st === 'stun' ? KNIGHT.stun : 0.9)) this.set('idle'); }
    h.x = clamp(h.x, 80, WORLD.w - 80);
  }
  charge() { // the whole way across, lance first
    const h = this.troll, before = h.x;
    h.x = clamp(h.x + h.face * KNIGHT.chargeSpeed * DT, 80, WORLD.w - 80);
    const x = this.px(), tip = h.x + h.face * 110;
    if (!h.done && x > Math.min(before - h.face * 50, tip) && x < Math.max(before - h.face * 50, tip) && this.level(this.me.z, 34) && this.feet() > G - 110 && this.hurtPlayer(KNIGHT.charge, before - h.face * 60)) h.done = 1;
    if (h.x === h.to || h.t > 2) { h.face = -h.face; this.set('rest'); }
  }
  stomp() { // up and down on to the spot where you stood
    const h = this.troll, p = Math.min(1, h.t / 0.8);
    h.x = h.from + (h.to - h.from) * p; h.z = h.fromz + (h.toz - h.fromz) * p; h.y = Math.sin(Math.PI * p) * 170;
    if (p < 1) return;
    h.y = 0; this.events.push({ s: 'quake', x: h.x, y: G });
    if (Math.abs(this.px() - h.x) < 120 && this.level(this.me.z, 42) && this.feet() > G - 80) this.hurtPlayer(KNIGHT.stomp, h.x);
    this.set('stun');
  }
  arms() { // both fists into the floor
    const h = this.troll;
    if (!h.done && h.t > 0.3) {
      h.done = 1;
      const d = (this.px() - h.x) * h.face;
      if (d > -50 && d < 220 && this.level(this.me.z, 40) && this.feet() > G - 70) this.hurtPlayer(KNIGHT.arms, h.x);
      this.events.push({ s: 'quake', x: h.x + h.face * 120, y: G });
    }
    if (h.t > 0.9) this.set('rest');
  }
  mudAttack() {
    const h = this.troll;
    if (h.done < 3 && h.t > h.done * 0.5 + 0.15) { // back legs kick three clumps, each at where you are now
      h.done++;
      const tx = clamp(this.px(), 30, WORLD.w - 30);
      this.mud.push({ x0: h.x + h.toward * 40, tx, z: this.me.z, t: 0 });
      this.events.push({ s: 'wood', x: h.x, y: G });
    }
    h.face = -h.toward; // back towards you
    if (h.done === 3 && !this.mud.length) this.set('rest');
  }
  fire() { // he has filled his lungs; now it goes into the ground and rolls out
    const h = this.troll, reach = Math.min(KNIGHT.fireReach, h.t * 620);
    if (!h.done) { h.done = 1; this.events.push({ s: 'roar', x: h.x + h.face * 60, y: G - 100 }); }
    const d = (this.px() - h.x) * h.face;
    if (h.done === 1 && d > -10 && d < reach && this.level(this.me.z, 36) && this.feet() > G - 60 && this.hurtPlayer(KNIGHT.fire, h.x)) h.done = 2;
    if (h.t > 1.5) this.set('rest');
  }
  flyMud() {
    this.mud = this.mud.filter(m => {
      m.t += DT;
      if (m.t < KNIGHT.mudTime) return true;
      this.events.push({ s: 'splash', x: m.tx, y: G + m.z });
      if (Math.abs(this.px() - m.tx) < 45 && this.level(m.z, 28) && this.feet() > G - 70) this.hurtPlayer(KNIGHT.mud, m.tx - 1);
      return false;
    });
  }

  // ---- the knight on his own feet ----
  thinkKnight() {
    const k = this.knight; if (!k || k.hp <= 0) { if (k) k.t += DT; return; }
    k.t += DT;
    const me = this.px(), set = st => { k.st = st; k.t = 0; };
    const face = () => { if (Math.abs(me - k.x) > 10) k.face = me > k.x ? 1 : -1; };
    if (k.st === 'change') { face(); if (k.t > KNIGHT.change) set('walk'); }
    else if (k.st === 'walk') { // keeps his distance and lines you up
      face(); k.z += clamp(this.me.z - k.z, -55 * DT, 55 * DT);
      const gap = Math.abs(me - k.x), want = gap < 210 ? -k.face : gap > 330 ? k.face : 0;
      k.x = clamp(k.x + want * 85 * DT, 60, WORLD.w - 60); k.walking = !!want;
      // he waits while the horse is winding something up, so you can read both
      if (k.t > 2.2 && this.troll.st !== 'tell') set('aim');
    } else if (k.st === 'aim') {
      if (k.t > KNIGHT.tell) { this.lance = { x: k.x + k.face * 40, z: k.z, y: G - 70, dir: k.face, to: clamp(me + k.face * 110, 40, WORLD.w - 40), stuck: false, hit: false }; this.events.push({ s: 'shoot', x: k.x, y: G - 70 }); set('thrown'); }
    } else if (k.st === 'thrown') { if (this.lance?.stuck && k.t > 0.5) set('fetch'); }
    else if (k.st === 'fetch') { // empty handed: your chance
      const to = this.lance.x;
      k.face = to > k.x ? 1 : -1; k.walking = true;
      k.x += k.face * Math.min(KNIGHT.fetchSpeed * DT, Math.abs(to - k.x)); k.z += clamp(this.lance.z - k.z, -80 * DT, 80 * DT);
      if (Math.abs(to - k.x) < 3) { this.lance = null; k.walking = false; set('walk'); }
    }
  }
  flyLance() {
    const l = this.lance; if (!l || l.stuck) return;
    const before = l.x;
    l.x += l.dir * KNIGHT.lanceSpeed * DT;
    const x = this.px();
    if (!l.hit && x >= Math.min(before, l.x) - 16 && x <= Math.max(before, l.x) + 16 && this.level(l.z, 28) && this.feet() > G - 45 && this.hurtPlayer(KNIGHT.lance, before - l.dir * 30)) l.hit = true;
    if ((l.to - l.x) * l.dir <= 0 || l.x < 40 || l.x > WORLD.w - 40) { l.x = clamp(l.x, 40, WORLD.w - 40); l.stuck = true; l.y = G; this.events.push({ s: 'wood', x: l.x, y: G + l.z }); }
  }

  step() {
    const f = this.me;
    Fight.prototype.step.call(this);
    if (this.over) return;
    if (this.phase === 2 && this.troll.hp <= 0 && this.knight.hp <= 0) { this.troll.t += DT; this.knight.t += DT; if ((this.ended += DT) > 3.5) this.over = 'win'; return; }
    if (f.dead) { if ((this.ended += DT) > 2) this.over = 'lose'; return; }
    for (const s of this.swings(f)) {
      let o;
      const p = s.points.find(p => (o = this.foeAt(p.x * S, p.y * S)) && this.level2(o, f.z));
      f.cool ||= {};
      if (!p || this.time - (f.cool[s.side] ?? -9) < 0.45) continue;
      f.cool[s.side] = this.time;
      this.hurtFoe(o, s.dmg, p.x * S, p.y * S, f.arms[s.side].w === 'fist' ? 'flesh' : 'blade');
    }
    this.thinkHorse(); this.thinkKnight(); this.flyMud(); this.flyLance();
    if (this.time > KNIGHT.timeLimit) this.over = 'lose';
  }
  takeHead() { return false; }
  leave() {}

  state() {
    const r = Math.round, h = this.troll, k = this.knight, gear = JSON.stringify(this.me.l), changed = gear !== this.sent;
    this.sent = gear;
    const t2 = v => r(v * 100) / 100;
    return { l: changed ? this.me.l : undefined, f: this.snapshot(), sk: this.minionList(),
      kn: { ph: this.phase,
        h: { x: r(h.x), y: r(h.y), z: r(h.z), face: h.face, hp: h.hp, st: h.st, t: t2(h.t), atk: h.atk, from: r(h.from || 0), to: r(h.to || 0), toz: r(h.toz || 0), toward: h.toward || h.face },
        k: k && { x: r(k.x), z: r(k.z), face: k.face, hp: k.hp, st: k.st, t: t2(k.t), from: r(k.from), walking: !!k.walking },
        lance: this.lance && { x: r(this.lance.x), z: r(this.lance.z), dir: this.lance.dir, stuck: this.lance.stuck },
        mud: this.mud.map(m => [r(m.x0), r(m.tx), r(m.z), t2(m.t)]) },
      left: r(KNIGHT.timeLimit - this.time),
      ar: this.arrows.map(a => [r(a.x * S), r(a.y * S + a.z), Math.atan2(a.vy, a.vx), a.magic ? 1 : a.leaf ? 2 : a.bullet ? 3 : 0]), rt: this.roots.map(o => [r(o.x), r(o.z), o.dir]) };
  }
}
