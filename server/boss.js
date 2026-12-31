// The troll fight: one gladiator against the troll. It runs beside the town, so the rival keeps playing.
import { Vec2 } from 'planck';
import { Fight } from './world.js';
import { WORLD, LANE, BOW, KICK, ARMOR, TROLL, ROT } from '../shared/data.js';

const S = WORLD.scale, DT = 1 / 60, G = WORLD.ground;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const HALF = 72, TALL = 250; // the troll's hit box in pixels
export const DEPTH = { body: 38, smash: 38, leap: 45, rock: 22 }; // how far up or down each thing still reaches
export const WAVE_SPEED = 430;

export class BossFight extends Fight {
  constructor(loadout) {
    super([structuredClone(loadout)], { combat: true }); // a copy: nothing is used up or broken for real
    this.troll = { x: 720, y: 0, z: 10, face: -1, hp: TROLL.hp, st: 'intro', t: 0, atk: null, last: null };
    this.rocks = []; this.waves = []; this.over = null; this.took = false; this.ended = 0;
    this.events.push({ s: 'roar', x: 720, y: G - 200 });
  }
  get me() { return this.f[0]; }
  px() { return this.me.root.getPosition().x * S; }
  feet() { return (this.me.root.getPosition().y + this.me.h) * S; }
  level(z, reach = DEPTH.body) { return Math.abs(z - this.troll.z) <= reach; } // same depth line as the troll?
  set(st) { this.troll.st = st; this.troll.t = 0; }

  // ---- hurting each other ----
  hurtPlayer(dmg, fromX) {
    const f = this.me;
    if (f.dead || this.dashing(f) || this.time < (f.safe ?? 0)) return false;
    const chest = f.l.armor.chest, absorb = chest?.dur > 0 ? ARMOR[chest.type].absorb * 0.6 : 0;
    dmg = Math.round(dmg * (1 - absorb));
    f.hp = Math.max(0, f.hp - dmg); f.safe = this.time + 0.6;
    const dir = this.px() < fromX ? -1 : 1;
    f.root.setLinearVelocity(Vec2(dir * 8, -5)); f.shove = 0.3;
    this.events.push({ s: 'flesh', x: this.px(), y: this.feet() - 60 + f.z, d: dmg, blood: true, z: f.z });
    if (f.hp <= 0) f.dead = true;
    return true;
  }
  touches(x, y, pad = 0) { const t = this.troll; return Math.abs(x - t.x) < HALF + pad && y > G - TALL - t.y && y < G - t.y; }
  hurtTroll(dmg, x, y, sound = 'flesh') {
    const t = this.troll;
    if (t.st === 'dead' || t.st === 'intro') return;
    if (t.st === 'stun') dmg *= 1.4; // your moment
    dmg = Math.max(1, Math.round(dmg));
    t.hp = Math.max(0, t.hp - dmg);
    this.events.push({ s: sound, x, y: y + t.z, z: t.z, d: dmg, blood: true });
    if (t.hp === 0) { this.set('dead'); t.y = 0; this.rocks = []; this.waves = []; this.events.push({ s: 'roar', x: t.x, y: G - 200 }); }
  }

  // ---- things from the normal fight that need a second gladiator ----
  prey() { const t = this.troll; return t.st === 'dead' ? null : { x: t.x / S, z: t.z, reach: (HALF + 20) / S, hit: d => this.hurtTroll(d, t.x, G - 80, 'blade') }; }
  kickHit(f) {
    f.kicked = true;
    const dx = (this.troll.x - this.px()) * f.facing;
    if (this.level(f.z) && dx > -HALF && dx < KICK.reach * S + HALF && this.feet() > G - 100 - this.troll.y) this.hurtTroll(KICK.damage * 1.6, this.troll.x - f.facing * HALF, G - 40);
  }
  crawlRoots() {
    this.roots = this.roots.filter(r => {
      r.x += r.dir * ROT.speed * DT; r.gone += ROT.speed * DT;
      if (Math.abs(r.x - this.troll.x) < HALF && this.level(r.z) && this.troll.y < 20) { this.hurtTroll(20, r.x, G - 30, 'wood'); return false; }
      return r.gone < ROT.range && r.x > 0 && r.x < WORLD.w;
    });
  }
  flyArrows() {
    this.arrows = this.arrows.filter(r => {
      r.vy += (r.magic || r.bullet ? 0 : r.leaf ? 2 : 9) * DT; r.x += r.vx * DT; r.y += r.vy * DT; r.life -= DT;
      const x = r.x * S, y = r.y * S;
      if (this.touches(x, y, -10) && this.level(r.z) && this.troll.st !== 'dead') {
        this.hurtTroll(this.arrowDamage(r), x, y, 'blade'); return false;
      }
      return r.life > 0 && y < G && x > 10 && x < WORLD.w - 10;
    });
  }

  shockHit(s) {
    if (!this.level(s.z) || Math.abs(s.x - this.troll.x) > HALF || this.troll.y > 20) return false;
    this.hurtTroll(12, s.x, G - 40); return true;
  }

  // ---- the troll ----
  think() {
    const t = this.troll, me = this.px();
    t.t += DT;
    const follow = () => { t.z += clamp(this.me.z - t.z, -45 * DT, 45 * DT); }; // he walks up and down after you
    const face = () => { if (Math.abs(me - t.x) > 20) t.face = me > t.x ? 1 : -1; };
    if (t.st === 'intro') { face(); if (t.t > 1.8) this.set('idle'); }
    else if (t.st === 'idle') {
      face(); follow();
      if (Math.abs(me - t.x) > 190) t.x += t.face * 110 * DT;
      if (t.t > 1.3) {
        const pool = ['smash', 'wave', 'leap'].filter(a => a !== t.last);
        t.atk = t.last === null ? 'smash' : pool[Math.floor(Math.random() * pool.length)]; t.last = t.atk;
        if (t.atk === 'wave') this.set('go'); else { this.aim(); this.set('tell'); }
      }
    } else if (t.st === 'go') { // walk to the side away from you, then stomp from there
      const to = me < WORLD.w / 2 ? WORLD.w - 110 : 130;
      t.goal ??= to; t.face = t.goal > t.x ? 1 : -1;
      t.x += t.face * Math.min(300 * DT, Math.abs(t.goal - t.x));
      if (Math.abs(t.goal - t.x) < 2) { t.face = t.goal > WORLD.w / 2 ? -1 : 1; delete t.goal; this.set('tell'); }
    } else if (t.st === 'tell') { if (t.t > TROLL.tell) { this.set('act'); t.done = 0; } }
    else if (t.st === 'act') this[t.atk]();
    else if (t.st === 'stun') { if (t.t > TROLL.stun) this.set('idle'); }
    else if (t.st === 'rest') { if (t.t > 0.8) this.set('idle'); }
    t.x = clamp(t.x, 90, WORLD.w - 90);
  }
  aim() { // where the next attack goes; the client draws it as a red line
    const t = this.troll;
    if (t.atk === 'leap') { t.from = t.x; t.to = clamp(this.px(), 100, WORLD.w - 100); t.fromz = t.z; t.toz = this.me.z; }
  }
  smash() { // both arms come down, then rocks fly
    const t = this.troll;
    if (!t.done && t.t > 0.45) {
      t.done = 1;
      const d = (this.px() - t.x) * t.face;
      if (d > -40 && d < 290 && this.level(this.me.z, DEPTH.smash) && this.feet() > G - 80) this.hurtPlayer(TROLL.smash, t.x);
      for (let k = 0; k < 7; k++) this.rocks.push({ x: t.x + t.face * 150, y: G - 10, vx: t.face * (-60 + k * 75) + (Math.random() - 0.5) * 60, vy: -520 - Math.random() * 260, size: 8 + Math.random() * 8, z: clamp(t.z + (k % 3 - 1) * 30, LANE.min, LANE.max), hot: true });
      this.events.push({ s: 'quake', x: t.x + t.face * 150, y: G });
    }
    if (t.t > 1.2) this.set('rest');
  }
  wave() { // two stomps, each sends a wave across the floor; the troll stays put
    const t = this.troll;
    for (const [n, at] of [[0, 0.35], [1, 1.35]]) if (t.done === n && t.t > at) {
      t.done++; this.waves.push({ x: t.x + t.face * 80, dir: t.face }); this.events.push({ s: 'quake', x: t.x + t.face * 80, y: G });
    }
    if (t.done === 2 && !this.waves.length) this.set('rest');
  }
  leap() {
    const t = this.troll, p = Math.min(1, t.t / 0.85);
    t.x = t.from + (t.to - t.from) * p; t.z = t.fromz + (t.toz - t.fromz) * p; t.y = Math.sin(Math.PI * p) * 230;
    if (p === 1) {
      t.y = 0;
      if (Math.abs(this.px() - t.x) < 130 && this.level(this.me.z, DEPTH.leap) && this.feet() > G - 90) this.hurtPlayer(TROLL.leap, t.x);
      this.events.push({ s: 'quake', x: t.x, y: G });
      this.set('stun');
    }
  }
  flyRocks() {
    this.rocks = this.rocks.filter(r => {
      r.vy += 1100 * DT; r.x += r.vx * DT; r.y += r.vy * DT;
      if (r.hot && r.vy > 0 && Math.abs(r.z - this.me.z) <= DEPTH.rock && Math.abs(r.x - this.px()) < 22 + r.size && r.y > this.feet() - 130 && r.y < this.feet()) { r.hot = false; this.hurtPlayer(TROLL.rock, r.x); return false; }
      return r.y < G + 10 && r.x > -20 && r.x < WORLD.w + 20;
    });
    this.waves = this.waves.filter(w => {
      const from = w.x; w.x += w.dir * WAVE_SPEED * DT;
      const x = this.px();
      if (x >= Math.min(from, w.x) - 18 && x <= Math.max(from, w.x) + 18 && this.feet() > G - 26) this.hurtPlayer(TROLL.wave, w.x - w.dir * 40);
      return w.x > -40 && w.x < WORLD.w + 40;
    });
  }

  fightStep() { Fight.prototype.step.call(this); } // the ordinary physics and damage, without the troll
  step() {
    const f = this.me;
    super.step();
    if (this.over) return;
    if (this.troll.st === 'dead') { this.troll.t += DT; this.ended += DT; if (this.ended > 40) this.over = 'win'; return; }
    if (f.dead) { if ((this.ended += DT) > 2) this.over = 'lose'; return; }
    for (const s of this.swings(f)) {
      const p = this.level(f.z) && s.points.find(p => this.touches(p.x * S, p.y * S));
      f.cool ||= {};
      if (!p || this.time - (f.cool[s.side] ?? -9) < 0.45) continue;
      f.cool[s.side] = this.time;
      this.hurtTroll(s.dmg, p.x * S, p.y * S, f.arms[s.side].w === 'fist' ? 'flesh' : 'blade');
    }
    this.think(); this.flyRocks();
    if (this.time > TROLL.timeLimit) this.over = 'lose';
  }

  takeHead() { if (this.troll.st !== 'dead' || Math.abs(this.px() - this.headX()) > 100) return false; this.took = true; return true; }
  headX() { // the head rolls clear of the body
    const t = this.troll, ahead = t.x + t.face * 250;
    return ahead > 60 && ahead < WORLD.w - 60 ? ahead : clamp(t.x - t.face * 110, 60, WORLD.w - 60);
  }
  leave() { if (this.took && this.px() < 130) this.over = 'win'; }

  state() {
    const t = this.troll, r = Math.round, gear = JSON.stringify(this.me.l), changed = gear !== this.sent;
    this.sent = gear;
    return { l: changed ? this.me.l : undefined, f: this.snapshot(), sk: this.minionList(), sw: this.shockList(),
      tr: { x: r(t.x), y: r(t.y), z: r(t.z), toz: r(t.toz || 0), face: t.face, hp: t.hp, st: t.st, t: r(t.t * 100) / 100, atk: t.atk, from: r(t.from || 0), to: r(t.to || 0), head: this.took ? null : r(this.headX()) },
      rk: this.rocks.map(k => [r(k.x), r(k.y + k.z), r(k.size)]), wv: this.waves.map(w => [r(w.x), w.dir]), took: this.took, left: r(TROLL.timeLimit - this.time),
      ar: this.arrows.map(a => [r(a.x * S), r(a.y * S + a.z), Math.atan2(a.vy, a.vx), a.magic ? 1 : a.leaf ? 2 : a.bullet ? 3 : 0]), rt: this.roots.map(o => [r(o.x), r(o.z), o.dir]) };
  }
}
