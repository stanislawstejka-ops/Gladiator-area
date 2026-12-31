// Fights against a pack: the pig mafia, and whatever jumps out at you in the caves.
import { BossFight } from './boss.js';
import { WORLD, LANE, KICK, ROT, SHOCK, FOE, PACKS } from '../shared/data.js';

const S = WORLD.scale, DT = 1 / 60, G = WORLD.ground;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEPTH = 36, TIME_LIMIT = 180, BULLET = { speed: 470, height: 62 };

export class PackFight extends BossFight {
  constructor(loadout, pack, random = Math.random) {
    super(loadout);
    this.troll = { st: 'none' }; this.events = []; this.bullets = []; this.random = random;
    const list = PACKS[pack][Math.floor(random() * PACKS[pack].length)];
    this.foes = list.map((kind, id) => {
      const left = pack !== 'mafia' && id % 2 === 1; // an ambush comes from both sides
      return { id, kind, x: left ? 70 : 660 + id * 75, y: 0, z: clamp((id % 3 - 1) * 30, LANE.min, LANE.max), face: left ? 1 : -1, hp: FOE[kind].hp, st: 'walk', t: -0.6 - id * 0.25 };
    });
    this.events.push({ s: 'roar', x: 700, y: G - 200 });
  }
  get alive() { return this.foes.filter(e => e.st !== 'dead'); }
  near(e, z, reach = DEPTH) { return Math.abs(e.z - z) <= reach; }
  inside(e, x, y, pad = 0) { const k = FOE[e.kind]; return Math.abs(x - e.x) < k.hw + pad && y > G - k.h - e.y - pad && y < G - e.y + pad; }
  to(e, st) { e.st = st; e.t = 0; e.done = false; }

  hurtFoe(e, dmg, x, y, sound = 'flesh') {
    if (e.st === 'dead') return;
    if (e.st === 'sleep') dmg *= 1.5; // hit him while he naps
    dmg = Math.max(1, Math.round(dmg));
    e.hp = Math.max(0, e.hp - dmg);
    this.events.push({ s: sound, x, y: y + e.z, z: e.z, d: dmg, blood: true });
    if (!e.hp) { this.to(e, 'dead'); e.y = 0; }
  }
  // the things a normal fight throws around
  prey() {
    const px = this.px(), e = this.alive.sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
    return e ? { x: e.x / S, z: e.z, reach: (FOE[e.kind].hw + 20) / S, hit: d => this.hurtFoe(e, d, e.x, G - 60, 'blade') } : null;
  }
  kickHit(f) {
    f.kicked = true;
    for (const e of this.alive) {
      const dx = (e.x - this.px()) * f.facing;
      if (!this.near(e, f.z) || dx < -FOE[e.kind].hw || dx > KICK.reach * S + FOE[e.kind].hw || this.feet() < G - 100 - e.y) continue;
      this.hurtFoe(e, KICK.damage * 1.8, e.x - f.facing * 20, G - 40);
      e.x = clamp(e.x + f.facing * (e.kind === 'pig' || e.kind === 'goblin' ? 70 : 24), 40, WORLD.w - 40);
    }
  }
  shockHit(s, from) { // a shock wave runs through everyone on its way
    for (const e of this.alive) if (!s.seen.has(e.id) && this.near(e, s.z) && e.y < 50 && e.x >= Math.min(from, s.x) - 30 && e.x <= Math.max(from, s.x) + 30) {
      s.seen.add(e.id); this.hurtFoe(e, SHOCK.damage, e.x, G - 40);
    }
    return false;
  }
  crawlRoots() {
    this.roots = this.roots.filter(r => {
      r.x += r.dir * ROT.speed * DT; r.gone += ROT.speed * DT;
      const e = this.alive.find(e => Math.abs(r.x - e.x) < FOE[e.kind].hw && this.near(e, r.z) && e.y < 20);
      if (e) { this.hurtFoe(e, 20, r.x, G - 30, 'wood'); return false; }
      return r.gone < ROT.range && r.x > 0 && r.x < WORLD.w;
    });
  }
  flyArrows() {
    this.arrows = this.arrows.filter(r => {
      r.vy += (r.magic || r.bullet ? 0 : r.leaf ? 2 : 9) * DT; r.x += r.vx * DT; r.y += r.vy * DT; r.life -= DT;
      const x = r.x * S, y = r.y * S, e = this.alive.find(e => this.near(e, r.z, 40) && this.inside(e, x, y, 4));
      if (e) { this.hurtFoe(e, this.arrowDamage(r), x, y, 'blade'); return false; }
      return r.life > 0 && y < G && x > 10 && x < WORLD.w - 10;
    });
  }

  // ---- what they do ----
  think(e) {
    const k = FOE[e.kind], me = this.px();
    e.t += DT;
    if (e.st === 'dead' || e.t < 0) return;
    const dx = me - e.x, far = Math.abs(dx), face = () => { if (far > 8) e.face = dx > 0 ? 1 : -1; };
    const follow = (rate = 55) => { e.z += clamp(this.me.z - e.z, -rate * DT, rate * DT); };
    const hit = (reach = DEPTH) => !e.done && this.near(e, this.me.z, reach) && (e.done = true);
    if (e.st === 'walk') {
      face(); follow();
      if (k.attack === 'shoot') { // keeps his distance, then opens fire
        const want = me < WORLD.w / 2 ? WORLD.w - 130 : 130;
        e.x += clamp(want - e.x, -k.speed * 2 * DT, k.speed * 2 * DT);
        if (e.t > 1.2) this.to(e, 'tell');
      } else {
        if (far > k.reach * 0.8) e.x += e.face * k.speed * DT;
        if (e.t > 0.25 && far <= k.reach && this.near(e, this.me.z, 40)) this.to(e, 'tell');
      }
    } else if (e.st === 'tell') {
      if (e.t > k.tell) { this.to(e, 'act'); e.from = e.x; e.goal = clamp(me, 50, WORLD.w - 50); e.last = -9; }
    } else if (e.st === 'act') {
      if (k.attack === 'jump') {
        const p = Math.min(1, e.t / 0.75);
        e.x = e.from + (e.goal - e.from) * p; e.y = Math.sin(Math.PI * p) * 130;
        if (Math.abs(e.x - this.px()) < k.hw + 18 && this.feet() > G - e.y - 40 && hit()) this.hurtPlayer(k.dmg, e.from);
        if (p === 1) { e.y = 0; this.to(e, 'rest'); }
      } else if (k.attack === 'charge') {
        e.x += e.face * 430 * DT;
        if (Math.abs(e.x - this.px()) < k.hw && this.feet() > G - 70 && hit()) this.hurtPlayer(k.dmg, e.x - e.face * 40);
        if (e.t > 0.9 || e.x < 50 || e.x > WORLD.w - 50) this.to(e, 'rest');
      } else if (k.attack === 'shoot') {
        face(); follow(40);
        if (e.t - e.last >= k.every) {
          e.last = e.t;
          this.bullets.push({ x: e.x + e.face * 60, y: G - BULLET.height, z: e.z, vx: e.face * BULLET.speed, dmg: k.dmg, from: e.x });
          this.events.push({ s: 'gun', x: e.x, y: G - BULLET.height });
        }
        if (e.t > k.shoot) this.to(e, 'sleep'); // worn out
      } else {
        const d = dx * e.face;
        if (e.t > 0.1 && d > -25 && d < k.reach + 15 && this.feet() > G - 70 && hit(34)) this.hurtPlayer(k.dmg, e.x);
        if (e.t > 0.4) this.to(e, 'rest');
      }
    } else if (e.st === 'sleep') { if (e.t > k.sleep) this.to(e, 'walk'); }
    else if (e.st === 'rest' && e.t > k.rest) this.to(e, 'walk');
    e.x = clamp(e.x, 40, WORLD.w - 40);
  }
  flyBullets() {
    this.bullets = this.bullets.filter(b => {
      const from = b.x; b.x += b.vx * DT;
      const px = this.px(), top = this.feet() - (this.me.h * S + 62);
      if (px >= Math.min(from, b.x) - 12 && px <= Math.max(from, b.x) + 12 && Math.abs(b.z - this.me.z) <= 24 && b.y < this.feet() - 6 && b.y > top && this.hurtPlayer(b.dmg, b.from)) return false;
      return b.x > -20 && b.x < WORLD.w + 20;
    });
  }

  step() {
    const f = this.me;
    this.fightStep();
    if (this.over) return;
    if (!this.alive.length) { this.bullets = []; if ((this.ended += DT) > 1.6) this.over = 'win'; return; }
    if (f.dead) { if ((this.ended += DT) > 2) this.over = 'lose'; return; }
    for (const s of this.swings(f)) for (const e of this.alive) {
      const p = this.near(e, f.z) && s.points.find(p => this.inside(e, p.x * S, p.y * S, 6));
      f.cool ||= {};
      if (!p || this.time - (f.cool[s.side + e.id] ?? -9) < 0.45) continue;
      f.cool[s.side + e.id] = this.time;
      this.hurtFoe(e, s.dmg, p.x * S, p.y * S, f.arms[s.side].w === 'fist' ? 'flesh' : 'blade');
    }
    for (const e of this.foes) this.think(e);
    this.flyBullets();
    if (this.time > TIME_LIMIT) this.over = 'lose';
  }

  state() {
    const r = Math.round, gear = JSON.stringify(this.me.l), changed = gear !== this.sent;
    this.sent = gear;
    return { l: changed ? this.me.l : undefined, f: this.snapshot(), sk: this.minionList(), sw: this.shockList(),
      fo: this.foes.map(e => [e.id, e.kind, r(e.x), r(e.y), r(e.z), e.face, e.st, r(Math.max(0, e.t) * 100) / 100, e.hp]),
      bl: this.bullets.map(b => [r(b.x), r(b.y + b.z), Math.sign(b.vx)]), left: r(TIME_LIMIT - this.time),
      ar: this.arrows.map(a => [r(a.x * S), r(a.y * S + a.z), Math.atan2(a.vy, a.vx), a.magic ? 1 : a.leaf ? 2 : a.bullet ? 3 : 0]), rt: this.roots.map(o => [r(o.x), r(o.z), o.dir]) };
  }
}
export class PigFight extends PackFight { constructor(l, random) { super(l, 'mafia', random); this.kind = 'pig'; } }
export class AmbushFight extends PackFight { constructor(l, tier, random) { super(l, tier, random); this.kind = 'ambush'; } }
