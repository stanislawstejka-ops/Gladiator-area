// The fallen god's quest up in the mountains: break the box for the red rune, climb a golem, cut the line that
// keeps them alive, beat them, and then decide what to do about the god who lied to you.
import { BossFight } from './boss.js';
import { WORLD, LANE, BOW, KICK, ROT, GOLEMS, GOD } from '../shared/data.js';

const S = WORLD.scale, DT = 1 / 60, G = WORLD.ground;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const WAVE = 420;

export class MountainFight extends BossFight {
  shockHit() { return false; } // waves break on armour and stone
  // atGod = you beat the golems before and lost against the god: start there
  constructor(loadout, atGod = false) {
    super(loadout);
    this.troll = null; this.events = []; this.bolts = []; this.waves = []; this.atk = null; this.wait = 2.2; this.turn = 0;
    this.golems = [{ x: 590, z: -12, face: -1, hp: GOLEMS.hp }, { x: 830, z: 30, face: -1, hp: GOLEMS.hp }];
    this.box = { x: 80, z: 0, hp: GOLEMS.box }; this.rune = null; this.has = false;
    this.phase = 'link'; this.pt = 0; this.since = 0; this.climb = null; this.god = null; this.head = null;
    this.events.push({ s: 'quake', x: 700, y: G });
    if (atGod) this.startGod();
  }
  go(phase) { this.phase = phase; this.pt = 0; this.atk = null; this.bolts = []; this.waves = []; this.wait = 1.8; }
  startGod() {
    this.go('god'); this.golems = []; this.box = null; this.rune = null;
    this.god = { x: 720, y: 16, z: 0, face: -1, hp: GOD.hp, st: 'intro', t: 0, atk: null, last: null, n: 0, goal: null };
    this.since = this.time; // his own time limit starts now
  }

  // ---- everything that can be hit right now ----
  targets() {
    const out = [];
    if (this.box && this.box.hp > 0) out.push({ o: this.box, half: 36, tall: 62, hit: d => this.hitBox(d) });
    for (const g of this.golems) if (g.hp > 0) out.push({ o: g, half: 62, tall: 240, hit: d => this.hitGolem(g, d) });
    const k = this.god;
    if (k && k.hp > 0 && k.st !== 'intro') out.push({ o: k, half: 46, tall: 175, hit: d => this.hitGod(d) });
    return out;
  }
  hitBox(d) {
    const b = this.box; b.hp -= Math.max(1, Math.round(d));
    this.events.push({ s: 'wood', x: b.x, y: G - 40, d: Math.round(d), z: b.z });
    if (b.hp <= 0) { this.rune = { x: b.x, z: b.z }; this.box = null; this.events.push({ s: 'break', x: this.rune.x, y: G - 20 }); }
  }
  hitGolem(g, d) {
    const y = G - 140 + g.z;
    if (this.phase !== 'fight') { this.events.push({ s: 'metal', x: g.x - 30, y, d: 0, z: g.z }); return; } // the line keeps them whole
    d = Math.max(1, Math.round(d)); g.hp = Math.max(0, g.hp - d);
    this.events.push({ s: 'metal', x: g.x - 30, y: y - 10, d, z: g.z });
    if (!g.hp) { this.events.push({ s: 'quake', x: g.x, y: G }); if (this.atk?.g === g) this.atk = null; }
  }
  hitGod(d) {
    const k = this.god;
    d = Math.max(1, Math.round(d * (k.st === 'stun' ? 1.4 : 1))); k.hp = Math.max(0, k.hp - d);
    this.events.push({ s: 'flesh', x: k.x, y: G - 110 + k.z, d, z: k.z, blood: true });
    if (!k.hp) { this.go('loot'); k.st = 'dead'; k.t = 0; this.head = { x: clamp(k.x + (k.x > WORLD.w / 2 ? -120 : 120), 80, WORLD.w - 80), z: k.z }; this.events.push({ s: 'roar', x: k.x, y: G - 200 }); }
  }
  touching(t, x, y, z, pad = 0) { return Math.abs(x - t.o.x) < t.half + pad && y > G - t.tall && y < G + 4 && Math.abs(z - t.o.z) <= 40; }

  prey() {
    const x = this.px(), near = this.targets().filter(t => this.phase === 'fight' || this.phase === 'god' || t.o === this.box)
      .sort((a, b) => Math.abs(a.o.x - x) - Math.abs(b.o.x - x))[0];
    return near ? { x: near.o.x / S, z: near.o.z, reach: (near.half + 20) / S, hit: d => near.hit(d) } : null;
  }
  kickHit(f) {
    f.kicked = true;
    for (const t of this.targets()) {
      const dx = (t.o.x - this.px()) * f.facing;
      if (Math.abs(f.z - t.o.z) <= 40 && dx > -t.half && dx < KICK.reach * S + t.half && this.feet() > G - 100) t.hit(KICK.damage * 1.6);
    }
  }
  crawlRoots() {
    this.roots = this.roots.filter(r => {
      r.x += r.dir * ROT.speed * DT; r.gone += ROT.speed * DT;
      const t = this.targets().find(t => Math.abs(r.x - t.o.x) < t.half && Math.abs(r.z - t.o.z) <= 40);
      if (t) { t.hit(20); return false; }
      return r.gone < ROT.range && r.x > 0 && r.x < WORLD.w;
    });
  }
  flyArrows() {
    this.arrows = this.arrows.filter(r => {
      r.vy += (r.magic || r.bullet ? 0 : r.leaf ? 2 : 9) * DT; r.x += r.vx * DT; r.y += r.vy * DT; r.life -= DT;
      const x = r.x * S, y = r.y * S;
      const t = this.targets().find(t => this.touching(t, x, y, r.z, -8));
      if (t) { t.hit(this.arrowDamage(r)); return false; }
      return r.life > 0 && y < G && x > 10 && x < WORLD.w - 10;
    });
  }

  // ---- the golems: slow, one of them attacks at a time ----
  golemThink() {
    const me = this.px(), alive = this.golems.filter(g => g.hp > 0);
    for (const g of alive) {
      if (this.atk?.g === g) continue;
      g.face = me > g.x ? 1 : -1;
      if (Math.abs(me - g.x) > 180) g.x += g.face * GOLEMS.speed * DT;
      g.z += clamp(this.me.z - g.z, -18 * DT, 18 * DT);
      g.x = clamp(g.x, 90, WORLD.w - 80);
    }
    if (!this.atk) {
      if ((this.wait -= DT) > 0 || !alive.length) return;
      const g = alive[this.turn % alive.length], kinds = ['stomp', 'smash', 'laser'];
      const kind = this.turn < 3 ? kinds[this.turn] : kinds[Math.floor(Math.random() * 3)];
      this.turn++; g.face = me > g.x ? 1 : -1;
      this.atk = { g, kind, t: 0, done: false, z: this.me.z, x: me, y: this.feet() - 70 };
      return;
    }
    const a = this.atk, g = a.g;
    a.t += DT;
    if (!a.done && a.t >= GOLEMS.tell) {
      a.done = true;
      if (a.kind === 'stomp') {
        this.waves.push({ x: g.x + 30, dir: 1, dmg: GOLEMS.stomp }, { x: g.x - 30, dir: -1, dmg: GOLEMS.stomp });
        this.events.push({ s: 'quake', x: g.x, y: G });
      } else if (a.kind === 'smash') {
        const d = (me - g.x) * g.face;
        if (d > -40 && d < 230 && Math.abs(this.me.z - g.z) <= 38 && this.feet() > G - 80) this.hurtPlayer(GOLEMS.smash, g.x);
        this.events.push({ s: 'quake', x: g.x + g.face * 130, y: G });
      } else {
        const eye = { x: g.x + g.face * 14, y: G - 236 }, dx = a.x - eye.x, dy = a.y - eye.y, len = Math.hypot(dx, dy) || 1;
        for (const off of [-10, 10]) this.bolts.push({ x: eye.x + off, y: eye.y, z: a.z, vx: dx / len * 560, vy: dy / len * 560, from: g.x });
        this.events.push({ s: 'cast', x: eye.x, y: eye.y });
      }
    }
    if (a.t > GOLEMS.tell + 0.6) { this.atk = null; this.wait = this.phase === 'fight' ? GOLEMS.rest : GOLEMS.rest * 1.8; }
  }
  flyBolts() {
    this.bolts = this.bolts.filter(b => {
      b.x += b.vx * DT; b.y += b.vy * DT;
      if (Math.abs(b.x - this.px()) < 26 && b.y > this.feet() - 118 && b.y < this.feet() && Math.abs(b.z - this.me.z) <= 26) {
        const f = this.me;
        if (this.guard(f, b.from)) { this.events.push({ s: 'metal', x: b.x, y: b.y + b.z, d: 0 }); return false; } // blocked
        if (this.hurtPlayer(GOLEMS.laser, b.from)) return false;
      }
      return b.y < G + 20 && b.x > -20 && b.x < WORLD.w + 20;
    });
    this.waves = this.waves.filter(w => {
      const from = w.x; w.x += w.dir * WAVE * DT;
      const x = this.px();
      if (x >= Math.min(from, w.x) - 18 && x <= Math.max(from, w.x) + 18 && this.feet() > G - 26) this.hurtPlayer(w.dmg, w.x - w.dir * 40);
      return w.x > -40 && w.x < WORLD.w + 40;
    });
  }

  // ---- the god ----
  godThink() {
    const k = this.god, me = this.px();
    k.t += DT;
    const set = st => { k.st = st; k.t = 0; };
    const face = () => { if (Math.abs(me - k.x) > 10) k.face = me > k.x ? 1 : -1; };
    const fly = (to, speed) => { const d = to - k.x; k.x += clamp(d, -speed * DT, speed * DT); return Math.abs(d) < 3; };
    if (k.st === 'intro') { face(); if (k.t > 1.8) set('idle'); }
    else if (k.st === 'idle') {
      face(); k.z += clamp(this.me.z - k.z, -50 * DT, 50 * DT);
      if (Math.abs(me - k.x) > 210) k.x += k.face * 90 * DT;
      if (k.t > 1.1) {
        const pool = ['thunder', 'dash', 'wave'].filter(a => a !== k.last);
        k.atk = k.last === null ? 'thunder' : pool[Math.floor(Math.random() * pool.length)]; k.last = k.atk; k.n = 0; k.done = 0;
        k.goal = k.atk === 'thunder' ? (me < WORLD.w / 2 ? WORLD.w - 80 : 80) : k.atk === 'wave' ? WORLD.w / 2 : (me < k.x ? WORLD.w - 80 : 80);
        set('go');
      }
    } else if (k.st === 'go') {
      if (fly(k.goal, 620)) { k.face = k.atk === 'wave' ? k.face : k.x > WORLD.w / 2 ? -1 : 1; k.lane = this.me.z; set('tell'); }
    } else if (k.st === 'tell') {
      if (k.t > (k.atk === 'thunder' ? 1.3 : k.atk === 'wave' ? 1.0 : 0.65)) { k.done = 0; k.from = k.x; if (k.atk === 'dash') { k.z = k.lane; this.events.push({ s: 'shoot', x: k.x, y: G - 100 }); } set('act'); }
    } else if (k.st === 'act') this['god_' + k.atk](set);
    else if (k.st === 'stun') { if (k.t > GOD.stun) set('idle'); }
    k.x = clamp(k.x, 60, WORLD.w - 60);
  }
  god_thunder(set) { // two bolts of thunder at head height, over the whole floor: only crouching gets under them
    const k = this.god, f = this.me, on = k.t < 0.45 || (k.t > 0.9 && k.t < 1.35), shot = k.t < 0.45 ? 1 : 2;
    if (on) {
      if (k.done < shot) { k.done = shot; this.events.push({ s: 'quake', x: k.x, y: G }); }
      if (!(f.keys.c && f.grounded) && (this.px() - k.x) * k.face > 0) this.hurtPlayer(GOD.thunder, k.x);
    }
    if (k.t > 1.6) set('stun');
  }
  god_dash(set) { // three electric dashes along the depth you were standing on
    const k = this.god, to = k.from < WORLD.w / 2 ? WORLD.w - 80 : 80, p = Math.min(1, k.t / 0.3), from = k.x;
    k.x = k.from + (to - k.from) * p; k.face = to > k.from ? 1 : -1;
    const x = this.px();
    if (x >= Math.min(from, k.x) - 30 && x <= Math.max(from, k.x) + 30 && Math.abs(this.me.z - k.z) <= 30 && this.feet() > G - 70) this.hurtPlayer(GOD.dash, k.x - k.face * 40);
    if (p === 1) {
      if (++k.n < 3) { k.face = -k.face; k.lane = this.me.z; set('tell'); } else set('stun');
    }
  }
  god_wave(set) { // three waves of energy out of the floor, both ways
    const k = this.god;
    for (const [n, at] of [[0, 0.1], [1, 0.95], [2, 1.8]]) if (k.done === n && k.t > at) {
      k.done++; this.waves.push({ x: k.x + 30, dir: 1, dmg: GOD.wave }, { x: k.x - 30, dir: -1, dmg: GOD.wave }); this.events.push({ s: 'quake', x: k.x, y: G });
    }
    if (k.done === 3 && !this.waves.length) set('stun');
  }

  // ---- climbing the golem: A = left hand, D = right hand, Q / E = swing left / right ----
  startClimb() {
    const f = this.me;
    if (this.phase !== 'link' || !this.has || f.dead) return false;
    const x = this.px(), g = this.golems.find(g => Math.abs(x - g.x) < 130 && Math.abs(f.z - g.z) <= 45);
    if (!g) return false;
    this.go('climb'); f.keys = {}; f.fire = false;
    this.climb = { g: this.golems.indexOf(g), h: 0, lane: 1, hand: null, punch: null, cd: 1.6, hit: 0 };
    return true;
  }
  climbKey(key) {
    const c = this.climb;
    if (this.phase !== 'climb' || !c) return;
    if (key === 'q') c.lane = Math.max(0, c.lane - 1);
    else if (key === 'e') c.lane = Math.min(2, c.lane + 1);
    else if ((key === 'a' || key === 'd') && key !== c.hand && c.hit <= 0) { // hands have to take turns
      c.hand = key; c.h = Math.min(100, c.h + GOLEMS.step); this.events.push({ s: 'wood', x: WORLD.w / 2, y: 400 });
      if (c.h >= 100) this.go('throw');
    }
  }
  climbStep() {
    const c = this.climb, f = this.me;
    c.hit = Math.max(0, c.hit - DT);
    if (!c.punch) { if ((c.cd -= DT) <= 0) c.punch = { lane: c.lane, t: 0 }; return; }
    c.punch.t += DT;
    if (c.punch.t < 0.95) return;
    if (c.punch.lane === c.lane) {
      f.hp = Math.max(0, f.hp - GOLEMS.punch); c.h = Math.max(0, c.h - GOLEMS.fall); c.hit = 0.6; c.hand = null;
      this.events.push({ s: 'flesh', x: WORLD.w / 2 + (c.lane - 1) * 150, y: 330, d: GOLEMS.punch }, { s: 'quake', x: WORLD.w / 2, y: G });
      if (f.hp <= 0) f.dead = true;
    } else this.events.push({ s: 'metal', x: WORLD.w / 2 + (c.punch.lane - 1) * 150, y: 330, d: 0 });
    c.punch = null; c.cd = 0.55;
  }
  throwRune() {
    if (this.phase !== 'throw') return false;
    this.has = false; this.climb = null; this.go('fight'); this.wait = 3; this.me.safe = this.time + 2;
    this.events.push({ s: 'break', x: WORLD.w / 2, y: 120 }, { s: 'quake', x: WORLD.w / 2, y: G });
    return true;
  }
  choose(fight) {
    if (this.phase !== 'choice') return false;
    if (fight) this.startGod(); else this.over = 'leave';
    return true;
  }
  takeHead() {
    if (this.phase !== 'loot' || this.took || this.pt < 1 || Math.abs(this.px() - this.head.x) > 100) return false;
    this.took = true; this.pt = 0; return true;
  }
  leave() {}

  step() {
    const f = this.me;
    if (this.over) return;
    this.pt += DT;
    if (f.dead) { this.time += DT; if ((this.ended += DT) > 2) this.over = 'lose'; return; }
    if (this.phase === 'climb' || this.phase === 'throw') { this.time += DT; if (this.phase === 'climb') this.climbStep(); return; }
    if (this.phase === 'absorb' || this.phase === 'choice') { // nothing moves while he talks
      f.keys = {}; f.fire = false;
      if (this.phase === 'absorb' && this.pt > 3.6) this.go('choice');
      return;
    }
    const before = this.time - this.since;
    this.fightStep();
    for (const s of this.swings(f)) for (const t of this.targets()) {
      if (!s.points.some(p => this.touching(t, p.x * S, p.y * S, f.z))) continue;
      f.cool ||= new Map();
      const key = f.cool.get(t.o) || {};
      if (this.time - (key[s.side] ?? -9) < 0.45) continue;
      key[s.side] = this.time; f.cool.set(t.o, key); t.hit(s.dmg);
    }
    if (this.rune && Math.abs(this.px() - this.rune.x) < 55 && Math.abs(f.z - this.rune.z) <= 40) { this.rune = null; this.has = true; this.events.push({ s: 'cast', x: this.px(), y: G - 80 }); }
    if (this.phase === 'link' || this.phase === 'fight') this.golemThink();
    if (this.phase === 'god') this.godThink();
    if (this.god?.st === 'dead') this.god.t += DT;
    this.flyBolts();
    if (this.phase === 'fight' && this.golems.every(g => g.hp <= 0)) { this.go('absorb'); this.events.push({ s: 'roar', x: WORLD.w / 2, y: G - 200 }); }
    if (this.phase === 'loot' && this.took && this.pt > 1.2) this.over = 'win';
    if (before < GOD.timeLimit && this.time - this.since >= GOD.timeLimit && this.phase !== 'loot') this.over = 'lose';
  }

  state() {
    const r = Math.round, t = n => Math.round(n * 100) / 100, a = this.atk, k = this.god, c = this.climb;
    const gear = JSON.stringify(this.me.l), changed = gear !== this.sent;
    this.sent = gear;
    return { l: changed ? this.me.l : undefined, f: this.snapshot(), sk: this.minionList(), mt: {
      phase: this.phase, pt: t(this.pt), has: this.has,
      box: this.box && { x: this.box.x, z: this.box.z, hp: this.box.hp }, rune: this.rune,
      left: r(GOD.timeLimit - (this.time - this.since)), golems: this.golems.map(g => ({ x: r(g.x), z: r(g.z), face: g.face, hp: g.hp })),
      atk: a && { g: this.golems.indexOf(a.g), kind: a.kind, t: t(a.t), x: r(a.x), y: r(a.y), z: r(a.z) },
      climb: c && { g: c.g, h: c.h, lane: c.lane, hand: c.hand, punch: c.punch && { lane: c.punch.lane, t: t(c.punch.t) }, hit: t(c.hit) },
      god: k && { x: r(k.x), y: r(k.y), z: r(k.z), face: k.face, hp: k.hp, st: k.st, t: t(k.t), atk: k.atk, lane: r(k.lane || 0), from: r(k.from || 0) },
      head: this.phase === 'loot' && !this.took ? this.head : null, took: this.took },
      bl: this.bolts.map(b => [r(b.x), r(b.y + b.z), t(Math.atan2(b.vy, b.vx))]), wv: this.waves.map(w => [r(w.x), w.dir]), rk: [],
      ar: this.arrows.map(a => [r(a.x * S), r(a.y * S + a.z), Math.atan2(a.vy, a.vx), a.magic ? 1 : a.leaf ? 2 : a.bullet ? 3 : 0]), rt: this.roots.map(o => [r(o.x), r(o.z), o.dir]) };
  }
}
