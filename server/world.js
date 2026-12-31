// Server-authoritative physics and damage. Clients only send keys and an aim point.
import { World, Vec2, Box, Edge, RevoluteJoint } from 'planck';
import { WORLD, CITY, BOW, WEAPONS, ARMOR, BODY, PARTS, RULES, KICK, GETUP, LANE, HORSE, ROT, DASH, SKELETON, STREET, BEAM, isCentaur, rootArm, weightOf, speedFactor, kindOf, armStrength, lifting, liftSpeed, dragged, cursed, DEVIL, RAGE, maxHealth, partMax, upBoost, ALLEY, WORLD_END, SHOCK, shockReady, castTime, REGEN } from '../shared/data.js';

const S = WORLD.scale, DT = 1 / 60;
const GROUND = 1, HULL = 2, BODYPART = 4, LIMB = 8;
const ARM_LEN = 0.85;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Fight {
  // loadouts: [player, player] with persistent body/armor/weapons
  constructor(loadouts, { combat }) {
    this.combat = combat; this.time = 0; this.minions = []; this.roots = []; this.events = []; this.hits = []; this.arrows = []; this.debris = []; this.shocks = [];
    this.world = new World({ gravity: Vec2(0, 20) });
    const g = this.world.createBody();
    const gy = WORLD.ground / S, W = (combat ? WORLD.w : WORLD_END) / S;
    for (const [a, b] of [[Vec2(0, gy), Vec2(W, gy)], [Vec2(0.3, -5), Vec2(0.3, gy)], [Vec2(W - 0.3, -5), Vec2(W - 0.3, gy)]])
      g.createFixture({ shape: Edge(a, b), filterCategoryBits: GROUND, friction: 0 });
    if (!combat) for (const x of [CITY.w, STREET.x0, STREET.x0 + STREET.w, ALLEY.x0]) g.createFixture({ shape: Edge(Vec2(x / S, -5), Vec2(x / S, gy)), filterCategoryBits: GROUND, friction: 0 }); // the streets are only joined by the archways
    this.f = loadouts.map((l, i) => this.makeFighter(l, i));
    this.world.on('begin-contact', c => this.contact(c));
    this.world.on('pre-solve', c => { // fighters on different depth lines walk past each other
      const a = c.getFixtureA().getUserData(), b = c.getFixtureB().getUserData();
      if (a && b && a.f !== b.f && this.apart(a.f, b.f.z)) c.setEnabled(false);
    });
  }

  apart(f, z) { return Math.abs(f.z - z) > LANE.reach; }

  makeFighter(l, i) {
    const x = (this.combat ? (i ? WORLD.w - 260 : 260) : CITY.start + (i ? 90 : -90)) / S;
    const root = this.world.createDynamicBody({ position: Vec2(x, WORLD.ground / S - 1.2), fixedRotation: true, allowSleep: false });
    const f = { i, l, root, z: 0, rooted: 0, rootedAt: -99, active: 'armR', facing: i ? -1 : 1, stance: '', arms: {}, fix: [], keys: {}, fire: false, cast: 0, speedy: false, aim: { x: x * S + (i ? -100 : 100), y: 340 },
      grounded: false, anim: 0, down: null, shove: 0, kickAt: null, safeUntil: 0, jumpLock: false, bow: false, draw: 0, dead: false, rage: false,
      maxHp: maxHealth(l), hp: maxHealth(l),
      parts: Object.fromEntries(PARTS.map(p => [p, partMax(l, p)])) };
    f.born = { ...l.body };
    this.shape(f);
    root.setPosition(Vec2(x, WORLD.ground / S - f.h - 0.02));
    for (const side of ['armL', 'armR']) if (f.parts[side] > 0) this.makeArm(f, side);
    if (!f.arms[f.active]) f.active = 'armL';
    return f;
  }

  legs(f) { return (f.parts.legL > 0) + (f.parts.legR > 0); }

  // (Re)build the body hit boxes whenever stance or limbs change.
  shape(f) {
    const n = this.legs(f);
    const stance = f.down ? 'down' + f.down.dir : n === 0 ? 'crawl' : f.keys.c ? 'crouch' : 'stand';
    const horse = isCentaur(f.l), key = stance + (f.parts.legL > 0) + (f.parts.legR > 0) + horse;
    if (key === f.stance) return;
    const height = { stand: 0.9, crouch: 0.68, crawl: 0.2, down1: 0.2, 'down-1': 0.2 };
    if (horse && stance === 'stand') height.stand = HORSE.height;
    if (horse && stance === 'crouch') height.crouch = HORSE.height - 0.25;
    const old = f.stance ? f.h : height[stance];
    f.stance = key; f.h = height[stance];
    const p = f.root.getPosition();
    if (f.h > old) f.root.setPosition(Vec2(p.x, p.y - (f.h - old)));
    for (const x of f.fix) f.root.destroyFixture(x);
    f.fix = [];
    const g = -(f.i + 1);
    const add = (hw, hh, cx, cy, part) => {
      const x = f.root.createFixture({ shape: Box(hw, hh, Vec2(cx, cy)), density: part ? 0.2 : 40, friction: 0,
        filterGroupIndex: g, filterCategoryBits: part ? BODYPART : HULL, filterMaskBits: part ? (this.combat ? LIMB : 0) : this.combat && !f.down ? GROUND | HULL : GROUND }); // nobody can be trodden into the floor
      x.setUserData(part ? { f, part } : { f }); f.fix.push(x);
    };
    add(0.3, (f.h + 0.3) / 2, 0, (f.h - 0.3) / 2);
    if (f.down) { // lying on the back: head points the way you were thrown
      add(0.4, 0.22, 0, 0, 'torso'); add(0.22, 0.22, f.down.dir * 0.65, 0, 'head');
      if (f.parts.legL > 0) add(0.35, 0.11, -f.down.dir * 0.7, -0.08, 'legL');
      if (f.parts.legR > 0) add(0.35, 0.11, -f.down.dir * 0.7, 0.1, 'legR');
    } else {
    add(0.33, 0.4, 0, -0.45, 'torso');
    add(0.24, 0.24, 0, -1.09, 'head');
    const [w, at] = horse ? [0.36, 0.5] : [0.13, 0.17]; // a horse's legs are wider apart
    if (f.parts.legL > 0) add(w, f.h / 2, -at, f.h / 2, 'legL');
    if (f.parts.legR > 0) add(w, f.h / 2, at, f.h / 2, 'legR');
    }
    for (const side in f.arms) f.arms[side].joint.m_localAnchorA.set(this.shoulder(side));
    f.root.setAwake(true);
  }

  shoulder(side) { return Vec2(side === 'armL' ? -0.36 : 0.36, -0.7); }

  makeArm(f, side) {
    const weapon = f.bow ? null : f.l.weapons[side], w = WEAPONS[weapon?.type] && weapon.dur > 0 ? weapon.type : 'fist';
    const def = WEAPONS[w], an = this.shoulder(side), pos = f.root.getWorldPoint(an);
    const body = this.world.createDynamicBody({ position: pos, angle: Math.PI / 2, bullet: true, gravityScale: 0.25, angularDamping: 2, allowSleep: false });
    const g = -(f.i + 1);
    const add = (shape, mass, area, kind) => {
      const x = body.createFixture({ shape, density: mass / area, friction: 0.1, restitution: 0.15, filterGroupIndex: g,
        filterCategoryBits: LIMB, filterMaskBits: this.combat ? LIMB | BODYPART : 0 });
      x.setUserData({ f, side, kind, part: side });
    };
    add(Box(ARM_LEN / 2, 0.11, Vec2(ARM_LEN / 2, 0)), 1.2, ARM_LEN * 0.22, 'arm');
        const joint = this.world.createJoint(RevoluteJoint({ enableMotor: true, maxMotorTorque: 100, motorSpeed: 0, collideConnected: false }, f.root, body, pos));
    f.arms[side] = { body, joint, w, target: Math.PI / 2 };
    this.grip(f, side);
  }

  grip(f, side) {
    const a = f.arms[side], def = WEAPONS[a.w];
    if (a.w === 'fist') return;
    if (a.blade) a.body.destroyFixture(a.blade);
    const angle = -f.facing * def.grip, mid = def.length / 2 - 0.1, hand = ARM_LEN - 0.1;
    a.blade = a.body.createFixture({ shape: Box(Math.max(def.length / 2, 0.08), def.width / 2, Vec2(hand + Math.cos(angle) * mid, Math.sin(angle) * mid), angle),
      density: def.weight / Math.max(0.05, def.length * def.width), friction: 0.1, restitution: 0.15, filterGroupIndex: -(f.i + 1), filterCategoryBits: LIMB, filterMaskBits: this.combat ? LIMB | BODYPART : 0 });
    a.blade.setUserData({ f, side, kind: 'weapon', part: side });
    a.facing = f.facing;
  }

  // A cut-off limb (with whatever it held) drops to the ground as its own body.
  sever(f, part, weapon) {
    const p = f.root.getPosition(), arm = part.startsWith('arm'), left = part.endsWith('L');
    const at = Vec2(p.x + (left ? -0.36 : 0.36), p.y + (arm ? -0.7 : f.h / 2));
    const body = this.world.createDynamicBody({ position: at, angle: f.arms[part]?.body.getAngle() ?? Math.PI / 2, angularDamping: 0.4 });
    body.createFixture({ shape: Box(0.4, 0.11), density: 1, friction: 0.8, restitution: 0.2, filterMaskBits: GROUND });
    body.setLinearVelocity(Vec2((f.i ? 1 : -1) * 2.5, -5)); body.setAngularVelocity(left ? -7 : 7);
    this.debris.push({ body, z: f.z, part, owner: f.i, kind: f.l.body[part], weapon });
  }

  // Move a fighter together with the arms, or the joints would drag the body back.
  moveTo(f, pos) {
    const from = f.root.getPosition(), dx = pos.x - from.x, dy = pos.y - from.y;
    for (const body of [f.root, ...Object.values(f.arms).map(a => a.body)]) {
      const p = body.getPosition(); body.setPosition(Vec2(p.x + dx, p.y + dy));
    }
  }

  removeArm(f, side) {
    const a = f.arms[side]; if (!a) return;
    this.world.destroyBody(a.body); delete f.arms[side];
    if (f.active === side) f.active = side === 'armL' ? 'armR' : 'armL';
  }

  // Switch between melee weapons and the two-handed bow.
  toggleBow(i) {
    const f = this.f[i];
    if (f.dead || f.down || (!f.bow && !(f.l.bow && f.arms.armL && f.arms.armR && !rootArm(f.l)))) return;
    this.setBow(f, !f.bow);
  }
  setBow(f, on) {
    f.bow = on; f.draw = 0;
    const act = f.active;
    for (const side of Object.keys(f.arms)) { this.removeArm(f, side); this.makeArm(f, side); }
    if (f.arms[act]) f.active = act;
  }

  // the god panel changed this gladiator in the middle of things
  refresh(f) {
    f.maxHp = maxHealth(f.l); f.hp = f.maxHp; f.born = { ...f.born };
    for (const p of PARTS) f.parts[p] = f.l.body[p] ? partMax(f.l, p) : 0;
    const act = f.active;
    for (const side of ['armL', 'armR']) { this.removeArm(f, side); if (f.parts[side] > 0) this.makeArm(f, side); }
    if (f.arms[act]) f.active = act;
  }
  arrowDamage(r) { return r.bullet || r.magic || r.leaf || (BOW.minDamage + (BOW.maxDamage - BOW.minDamage) * r.charge) * upBoost(r.f.l.bowLv); }

  shoot(f, charge) {
    if (!this.combat || f.l.arrows <= 0) return;
    f.l.arrows--;
    const p = f.root.getPosition(), a = f.aimAngle, v = 11 + 13 * charge;
    this.arrows.push({ f, z: f.z, charge, x: p.x + Math.cos(a) * 0.6, y: p.y - 0.7 + Math.sin(a) * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 3 });
    this.events.push({ s: 'shoot', x: p.x * S, y: (p.y - 0.7) * S });
  }

  flyArrows() {
    this.arrows = this.arrows.filter(r => {
      const from = Vec2(r.x, r.y);
      r.vy += (r.magic || r.bullet ? 0 : r.leaf ? 2 : 9) * DT; r.x += r.vx * DT; r.y += r.vy * DT; r.life -= DT;
      let hit = null;
      const bone = this.minions.find(m => m.owner !== r.f.i && Math.abs(r.x - m.x) < 0.35 && r.y > WORLD.ground / S - 1.7);
      if (bone) { this.hitMinion(bone, this.arrowDamage(r)); return false; }
      this.world.rayCast(from, Vec2(r.x, r.y), (fx, point, normal, fraction) => {
        const u = fx.getUserData();
        if (!u || u.f === r.f) return -1;
        hit = { u, x: point.x, y: point.y }; return fraction;
      });
      if (!hit) {
        const alive = r.life > 0 && r.y * S < WORLD.ground && r.x > 0.3 && r.x * S < WORLD.w - 6;
        if (!alive && r.magic) this.events.push({ s: 'splash', x: r.x * S, y: r.y * S });
        return alive;
      }
      const { u, x, y } = hit, def = u.f;
      this.push(r.f, def, { base: r.magic ? 1.5 : r.leaf || r.bullet ? 0.8 : 1.2, blocked: u.kind === 'weapon' });
      let dmg = this.arrowDamage(r);
      if (r.magic) this.events.push({ s: 'splash', x: x * S, y: y * S });
      if (u.kind === 'weapon' && def.arms[u.side]) { this.block(def, u.side, dmg, x, y); return false; }
      if (def.dead || def.parts[u.part] <= 0) return false;
      this.hurt(def, u.part, dmg, r.charge, x, y, 'blade');
      return false;
    });
  }

  block(def, side, dmg, x, y) {
    const item = def.l.weapons[side], type = def.arms[side].w;
    item.dur -= dmg * (type === 'shield' ? 1 : 0.4);
    if (item.dur <= 0) { item.dur = 0; def.rebuild = side; }
    this.events.push({ s: WEAPONS[type].material === 'wood' ? 'wood' : 'metal', x: x * S, y: y * S + def.z, d: 0 });
  }

  strength(f, part) {
    const b = f.l.body[part]; if (!b || f.parts[part] <= 0) return 0;
    const train = part.startsWith('arm') ? f.l.train[part] + f.l.train.chest / 2 : f.l.train.legs;
    const health = 0.6 + 0.4 * Math.min(1, f.parts[part] / partMax(f.l, part)); // hurt limbs get weaker
    return (f.l.godStr ?? BODY[kindOf(part)][b].str + train * 2) * health * (f.rage ? 1.35 : 1) * (b === 'rot' ? ROT.strength : 1) * cursed(f.l);
  }

  // muscles only (a hurt arm does not suddenly drop your sword)
  lift(f, side) {
    const str = armStrength(f.l, side) * (f.rage ? 1.35 : 1);
    return lifting(str, f.arms[side].w);
  }

  input(i, msg) {
    const f = this.f[i];
    f.fire = !!msg.fire;
    if (msg.keys) for (const k of ['a', 'd', 's', 'w', 'c', 'up', 'run']) f.keys[k] = !!msg.keys[k];
    if (Number.isFinite(msg.x) && Number.isFinite(msg.y)) f.aim = { x: clamp(msg.x, -500, WORLD_END + 500), y: clamp(msg.y, -500, 1000) };
  }
  swap(i) { const f = this.f[i]; if (f.bow) return; const o = f.active === 'armL' ? 'armR' : 'armL'; if (f.arms[o]) f.active = o; }
  drink(i) {
    const f = this.f[i];
    if (!this.combat || f.dead || !f.l.potions.heal) return;
    f.l.potions.heal--; this.healed(f);
  }
  healed(f) {
    f.hp = Math.min(f.maxHp, f.hp + 60);
    for (const p of PARTS) if (f.parts[p] > 0) f.parts[p] = Math.min(partMax(f.l, p), f.parts[p] + 20);
    this.events.push({ s: 'drink', x: f.root.getPosition().x * S, y: f.root.getPosition().y * S - 60 });
  }

  kick(i) {
    const f = this.f[i];
    if (!this.combat || f.dead || f.down || f.rooted > 0 || !this.legs(f) || (f.kickAt !== null && this.time - f.kickAt < KICK.cooldown)) return;
    f.kickAt = this.time; f.kicked = false;
  }

  // A quick burst sideways. You can't be hurt by the troll while dashing.
  dash(i, dir) {
    const f = this.f[i];
    if (!this.combat || f.dead || f.down || f.rooted > 0 || !this.legs(f) || this.time - (f.dashAt ?? -9) < DASH.cooldown) return;
    f.dashAt = this.time; f.dashDir = dir < 0 ? -1 : 1;
    this.events.push({ s: 'shoot', x: f.root.getPosition().x * S, y: f.root.getPosition().y * S });
  }
  dashing(f) { return this.time - (f.dashAt ?? -9) < DASH.time; }

  // Fast equipment: 1 left hand, 2 right hand, 3 bow, 4 and 5 the first two spare weapons in your backpack, 6 the free slot.
  hotbar(i, n) {
    const f = this.f[i], l = f.l;
    if (!this.combat || f.dead || f.down || this.time - (f.swapAt ?? -9) < 0.25) return;
    if (n === 3) { if (!f.bow) this.toggleBow(i); f.swapAt = this.time; return; }
    if (n === 6) {
      const it = l.pocket;
      if (it?.kind === 'potion') {
        if (it.type === 'heal') this.healed(f); else { if (it.type === 'rage') f.rage = true; else f.speedy = true; this.events.push({ s: 'drink', x: f.root.getPosition().x * S, y: f.root.getPosition().y * S - 60 }); }
        l.pocket = null;
      } else if (it?.kind === 'weapon') {
        const usable = s => f.arms[s] && l.body[s] !== 'rot';
        const side = usable(f.active) ? f.active : ['armR', 'armL'].find(usable);
        if (!side) return;
        if (f.bow) this.setBow(f, false);
        const held = l.weapons[side];
        l.weapons[side] = { type: it.type, dur: it.dur, lv: it.lv };
        l.pocket = held && held.dur > 0 ? { kind: 'weapon', ...held } : null;
        this.removeArm(f, side); this.makeArm(f, side); f.active = side;
      } else return;
    } else if (n === 1 || n === 2) {
      const side = n === 1 ? 'armL' : 'armR';
      if (!f.arms[side]) return;
      if (f.bow) this.setBow(f, false);
      f.active = side;
    } else {
      const spare = (l.backpack || []).filter(it => it.kind === 'weapon')[n - 4];
      if (!spare) return;
      const usable = s => f.arms[s] && l.body[s] !== 'rot';
      const side = usable(f.active) ? f.active : ['armR', 'armL'].find(usable);
      if (!side) return;
      if (f.bow) this.setBow(f, false);
      const held = l.weapons[side], at = l.backpack.indexOf(spare);
      if (held && held.dur > 0) l.backpack.splice(at, 1, { kind: 'weapon', ...held }); else l.backpack.splice(at, 1);
      l.weapons[side] = { type: spare.type, dur: spare.dur, lv: spare.lv };
      this.removeArm(f, side); this.makeArm(f, side); f.active = side;
    }
    f.swapAt = this.time;
  }

  // ---- the fallen god's head: one beam that fills the whole arena ----
  headBeam(i) {
    const f = this.f[i];
    if (!this.combat || this.f.length < 2 || f.dead || f.down || f.beam != null || !f.l.godHead) return;
    f.l.godHead = false; f.beam = 0; f.beamDone = false; f.draw = 0;
    this.events.push({ s: 'roar', x: f.root.getPosition().x * S, y: f.root.getPosition().y * S - 60 });
  }
  // Holding up a shield or a weapon towards where the danger comes from (mouse on that side).
  guard(f, fromX) {
    if (f.dead || f.down || f.bow || (fromX - f.root.getPosition().x * S) * f.facing < 0) return null;
    if (Object.values(f.arms).some(a => a.w === 'shield')) return 'shield';
    const a = f.arms[f.active];
    return a && a.w !== 'fist' ? 'weapon' : null;
  }
  burn(def, part) {
    if (!(def.parts[part] > 0)) return;
    def.parts[part] = 0;
    this.events.push({ s: 'lost', x: def.root.getPosition().x * S, y: def.root.getPosition().y * S + def.z - 30, z: def.z, part, who: def.i });
    if (!part.startsWith('arm') && !part.startsWith('leg')) return;
    this.sever(def, part, null); (def.l.lost ||= {})[part] = def.l.body[part]; def.l.body[part] = null;
    if (part.startsWith('arm')) { this.removeArm(def, part); if (def.bow) this.setBow(def, false); }
  }
  beamHits(f) {
    const def = this.f[1 - f.i];
    this.events.push({ s: 'quake', x: WORLD.w / 2, y: WORLD.ground });
    if (def.dead || this.time < (def.ghostUntil ?? 0)) return;
    const held = this.guard(def, f.root.getPosition().x * S);
    if (!held) { for (const p of PARTS) this.burn(def, p); def.hp = 0; def.dead = true; return; }
    // what you hide behind your guard survives; everything sticking out burns off, but you live
    const keep = held === 'shield' ? ['armL', 'armR'] : [def.active];
    for (const p of ['legL', 'legR', 'armL', 'armR']) if (!keep.includes(p)) this.burn(def, p);
    def.hp = Math.max(1, Math.round(def.hp * 0.7));
    this.events.push({ s: 'metal', x: def.root.getPosition().x * S, y: def.root.getPosition().y * S - 40, d: 0 });
  }
  beams() {
    for (const f of this.f) {
      if (f.beam == null) continue;
      f.beam += DT;
      if (!f.beamDone && f.beam >= BEAM.charge) { f.beamDone = true; this.beamHits(f); }
      if (f.beam >= BEAM.charge + BEAM.fire || f.dead) f.beam = null;
    }
  }

  // ---- skeletons summoned with the goblin blades ----
  summon(i) {
    const f = this.f[i];
    if (!this.combat || f.dead || f.down || f.summoned || !Object.values(f.arms).some(a => a.w === 'goblin_blade')) return;
    f.summoned = true;
    for (let k = 0; k < SKELETON.count; k++) {
      const x = clamp(f.root.getPosition().x + (k ? 1.3 : -1.3), 0.8, WORLD.w / S - 0.8);
      this.minions.push({ owner: i, x, z: clamp(f.z + (k ? 14 : -14), LANE.min, LANE.max), face: f.facing, hp: SKELETON.hp, cd: 0.6 + k * 0.3, swing: 0, born: this.time });
    }
    this.events.push({ s: 'cast', x: f.root.getPosition().x * S, y: f.root.getPosition().y * S - 40 });
  }
  // who a skeleton walks to and hits
  prey(owner) {
    const d = this.f[1 - owner];
    if (!d || d.dead) return null;
    return { x: d.root.getPosition().x, z: d.z, hit: (dmg, m) => {
      if (d.root.getPosition().y + d.h < WORLD.ground / S - 0.9) return; // jumped over it
      this.hurt(d, d.parts.torso > 0 ? 'torso' : 'head', dmg, 0.5, d.root.getPosition().x * S, (d.root.getPosition().y - 0.3) * S, 'blade');
    } };
  }
  // Where each moving hand or blade is and how hard it would land right now.
  swings(f) {
    const out = [];
    if (f.dead || f.down || f.bow) return out;
    for (const [side, a] of Object.entries(f.arms)) {
      const def = WEAPONS[a.w], reach = ARM_LEN + (a.w === 'fist' ? 0 : def.length - 0.1), angle = a.body.getAngle(), from = f.root.getWorldPoint(this.shoulder(side));
      const points = [1, 0.7].map(k => ({ x: from.x + Math.cos(angle) * reach * k, y: from.y + Math.sin(angle) * reach * k }));
      const speed = Math.abs(a.body.getAngularVelocity()) * reach;
      if (speed < 3) continue;
      const power = Math.min(1.6, (speed - 2.5) / 11);
      out.push({ side, points, power, dmg: def.damage * power * (0.6 + this.strength(f, side) / 25) * (a.w === 'fist' ? 1 : upBoost(f.l.weapons[side]?.lv)) });
    }
    return out;
  }
  hitMinion(m, dmg) {
    if (this.time - (m.hitAt ?? -9) < 0.35 || dmg < 1) return false;
    m.hitAt = this.time; m.hp -= Math.round(dmg);
    this.events.push({ s: 'wood', x: m.x * S, y: WORLD.ground - 40 + m.z, z: m.z, d: Math.round(dmg) });
    return true;
  }
  moveMinions() {
    if (!this.minions.length) return;
    const gy = WORLD.ground / S;
    for (const m of this.minions) {
      for (const f of this.f) if (f.i !== m.owner && !this.apart(f, m.z))
        for (const s of this.swings(f)) if (s.points.some(p => Math.abs(p.x - m.x) < 0.35 && p.y > gy - 1.7 && p.y < gy)) this.hitMinion(m, s.dmg);
      const t = this.prey(m.owner);
      m.cd = Math.max(0, m.cd - DT);
      const before = m.swing; m.swing = Math.max(0, m.swing - DT);
      if (!t || this.time - m.born < 0.5) continue;
      const dx = t.x - m.x, reach = t.reach || 1.1;
      m.face = dx > 0 ? 1 : -1;
      m.z += clamp(t.z - m.z, -60 * DT, 60 * DT);
      m.walking = Math.abs(dx) > reach * 0.9;
      if (m.walking) m.x += m.face * SKELETON.speed * DT;
      else if (m.cd === 0) { m.cd = SKELETON.every; m.swing = 0.35; }
      if (before > 0.17 && m.swing <= 0.17 && Math.abs(dx) <= reach && Math.abs(t.z - m.z) < LANE.reach) t.hit(SKELETON.damage, m);
    }
    this.minions = this.minions.filter(m => m.hp > 0);
  }

  // R with a root arm: roots crawl along the ground towards where you face
  castRoots(i) {
    const f = this.f[i], side = rootArm(f.l);
    if (!this.combat || f.dead || f.down || !side || !f.arms[side] || this.time - f.rootedAt < ROT.wait) return;
    f.rootedAt = this.time;
    this.roots.push({ owner: i, x: f.root.getPosition().x * S, z: f.z, dir: f.facing, gone: 0 });
    this.events.push({ s: 'cast', x: f.root.getPosition().x * S, y: WORLD.ground + f.z });
  }

  crawlRoots() {
    this.roots = this.roots.filter(r => {
      const from = r.x; r.x += r.dir * ROT.speed * DT; r.gone += ROT.speed * DT;
      const def = this.f[1 - r.owner], x = def.root.getPosition().x * S;
      if (!def.dead && def.grounded && !this.apart(def, r.z) && x >= Math.min(from, r.x) - 20 && x <= Math.max(from, r.x) + 20) {
        def.rooted = ROT.hold; def.shove = 0; def.draw = 0;
        this.events.push({ s: 'wood', x, y: WORLD.ground + def.z - 40 });
        return false; // jumping over them is the way to escape
      }
      return r.gone < ROT.range && r.x > 0 && r.x < WORLD.w;
    });
  }

  kickHit(f) {
    f.kicked = true;
    for (const m of this.minions) { const dx = (m.x - f.root.getPosition().x) * f.facing; if (m.owner !== f.i && dx > -0.2 && dx < KICK.reach && !this.apart(f, m.z)) this.hitMinion(m, KICK.damage * 2.5); }
    const def = this.f[1 - f.i], a = f.root.getPosition(), b = def.root.getPosition();
    const ahead = (b.x - a.x) * f.facing;
    if (def.dead || ahead < 0 || ahead > KICK.reach || this.apart(def, f.z) || Math.abs((b.y + def.h) - (a.y + f.h)) > 0.7) return; // missed, or jumped over
    const near = f.facing > 0 ? ['legL', 'legR'] : ['legR', 'legL'];
    const part = def.down ? 'torso' : near.find(p => def.parts[p] > 0) || 'torso';
    const legStr = Math.max(this.strength(f, 'legL'), this.strength(f, 'legR'));
    const dmg = (KICK.damage + legStr * 0.4) * (this.time > RULES.suddenDeath ? 2 : 1) * this.fury(f);
    this.hurt(def, part, dmg, 0.6, (b.x - f.facing * 0.2) * S, (b.y + def.h / 2) * S, 'flesh', true);
    this.push(f, def, { kick: true });
  }

  // Every attack pushes. How far depends on the difference between the two total weights (checked at this very
  // moment, so broken armor or a lost arm counts) and on how heavy the weapon is.
  push(atk, def, { kick = false, weapon = 'fist', power = 1, ratio = 1, base = null, blocked = false } = {}) {
    if (def.dead || def.rooted > 0) return; // roots hold you where you are
    const k = clamp(1 + (weightOf(atk.l) - weightOf(def.l)) / 25, 0.3, 3);
    const hit = clamp(power, 0, 1);
    let v = base ?? (kick ? 3 : (2 + WEAPONS[weapon].weight * 0.85 * ratio) * (0.4 + 0.6 * hit));
    v *= k * (blocked ? 0.6 : 1);
    const dir = Math.sign(def.root.getPosition().x - atk.root.getPosition().x) || atk.facing;
    const thrown = !def.down && this.time >= def.safeUntil && v >= (kick ? 5.5 : 5.8);
    // a kick sweeps the legs: a big one sends you flying. Hits to the body knock you onto your back.
    const vx = dir * Math.min(14, v * (kick && thrown ? 1.3 : 1));
    const vy = thrown ? -(kick ? Math.min(10, v) : 3) : kick ? -1.2 : 0;
    def.root.setLinearVelocity(Vec2(vx, Math.min(def.root.getLinearVelocity().y, vy)));
    for (const a of Object.values(def.arms)) a.body.setLinearVelocity(Vec2(vx, vy));
    def.shove = Math.max(def.shove, 0.12 + Math.min(0.25, v * 0.03));
    if (thrown) {
      def.down = { dir, t: 0, up: 0, last: -1, air: 0.1 }; def.draw = 0; def.kickAt = null;
      this.events.push({ s: 'fall', x: def.root.getPosition().x * S, y: def.root.getPosition().y * S + def.z });
    }
  }

  // One press of Space while knocked down.
  getUp(i) {
    const f = this.f[i], d = f.down;
    if (!d || f.dead || !f.grounded || this.time - d.last < 0.05) return;
    d.last = this.time; d.up = Math.min(1, d.up + 1 / GETUP.presses + 1e-6);
  }

  fallen(f) {
    const d = f.down;
    if (d.air > 0) d.air -= DT;
    else if (f.grounded) { d.t += DT; if (d.up < 1) d.up = Math.max(0, d.up - GETUP.decay * DT); }
    if (d.up >= 1 && d.t >= GETUP.minTime) { f.down = null; f.safeUntil = this.time + 1; f.jumpLock = true; }
  }

  move(f) {
    if (f.down) this.fallen(f);
    this.shape(f);
    const k = f.keys, v = f.root.getLinearVelocity(), n = this.legs(f);
    const gy = WORLD.ground / S;
    f.grounded = f.root.getPosition().y + f.h >= gy - 0.08;
    const held = f.rooted > 0 || f.beam != null; f.rooted = Math.max(0, f.rooted - DT);
    const dir = f.dead || f.down || held ? 0 : (k.d ? 1 : 0) - (k.a ? 1 : 0);
    const legStr = Math.min(34, (this.strength(f, 'legL') + this.strength(f, 'legR')) / (n || 1)); // capped, or god strength would launch you
    const armStr = Math.max(this.strength(f, 'armL'), this.strength(f, 'armR'));
    let speed;
    if (n === 2) speed = (k.run ? 6.5 : 3.8) * (0.5 + legStr / 20);
    else if (n === 1) speed = 2.0 * (0.5 + legStr / 20);
    else speed = armStr ? Math.max(0.9, 1.1 * Math.min(20, armStr) / 10) : 0.5; // crawl on your hands, or wriggle: you can always move
    if (k.c && n) speed *= 0.45;
    if (f.speedy) speed *= 1.3;
    if (isCentaur(f.l)) speed *= HORSE.speed;
    const heavy = speedFactor(weightOf(f.l));
    speed *= heavy * cursed(f.l);
    if (!this.combat) speed *= 1.8; // the town is big, so you hurry
    if (n === 1 && f.grounded && dir) speed *= 0.4 + Math.abs(Math.sin(this.time * 7)); // hopping balance
    if (this.combat && !f.dead && !f.down && !held) f.z = clamp(f.z + ((k.s ? 1 : 0) - (k.up ? 1 : 0)) * speed * LANE.speed * S * DT, LANE.min, LANE.max);
    // while shoved you barely control your feet; in the air after a throw you don't at all
    const grip = held ? 99 : f.down ? (f.grounded ? 0.25 : 0) : f.shove > 0 ? 0.12 : 0.8;
    f.shove = Math.max(0, f.shove - DT);
    const vx = this.dashing(f) && !f.down && !held ? f.dashDir * DASH.speed : v.x + clamp(dir * speed - v.x, -grip, grip);
    if (!k.w) f.jumpLock = false;
    if (f.kickAt !== null && !f.kicked && this.time - f.kickAt >= KICK.hitAt) this.kickHit(f);
    let vy = this.dashing(f) && !f.grounded ? Math.min(v.y, 0) : v.y;
    if (k.w && f.grounded && n && !f.dead && !f.down && !held && !f.jumpLock && v.y > -1) vy = -(n === 2 ? 8 : 5) * (0.75 + legStr / 40) * (0.5 + heavy / 2);
    f.root.setLinearVelocity(Vec2(vx, vy));
    if (dir && f.grounded) f.anim += Math.abs(vx) * DT * 3.2;

    const p = f.root.getPosition(), sh = this.shoulder(f.active);
    const aimY = (f.aim.y - f.z) / S, dx = f.aim.x / S - (p.x + sh.x), dy = aimY - (p.y + sh.y);
    if (Math.abs(f.aim.x / S - p.x) > 0.3) f.facing = f.aim.x / S > p.x ? 1 : -1;
    if (f.bow) {
      f.aimAngle = Math.atan2(aimY - (p.y - 0.7), dx + sh.x);
      if (f.fire && !f.dead && !f.down) f.draw = Math.min(BOW.drawTime, f.draw + DT);
      else { if (f.draw > 0.2) this.shoot(f, f.draw / BOW.drawTime); f.draw = 0; }
    }
    // the AK: hold the button and it keeps firing
    f.gun = Math.max(0, (f.gun || 0) - DT);
    const auto = f.arms[f.active] && WEAPONS[f.arms[f.active].w].auto;
    if (auto && f.fire && !f.bow && !f.dead && !f.down && f.gun === 0 && this.combat) {
      f.gun = auto.every;
      const from = f.root.getWorldPoint(this.shoulder(f.active)), a = Math.atan2(aimY - from.y, f.aim.x / S - from.x) + (Math.random() - 0.5) * 0.05;
      this.arrows.push({ f, z: f.z, bullet: auto.damage * upBoost(f.l.weapons[f.active]?.lv), x: from.x + Math.cos(a) * 1.2, y: from.y + Math.sin(a) * 1.2, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30, life: 1.2 });
      this.events.push({ s: 'gun', x: from.x * S, y: from.y * S + f.z });
    }
    // the old master's lesson: mana flows back during a fight
    if (this.combat && f.l.focus && !f.dead && (f.regen = (f.regen || 0) + DT) >= REGEN.every(f.l)) { f.regen = 0; if (f.l.mana < REGEN.cap) f.l.mana++; }
    // staff: click to throw a frost orb
    f.cast = Math.max(0, f.cast - DT);
    const hand = f.arms[f.active], magic = hand && WEAPONS[hand.w].magic;
    if (hand && f.l.body[f.active] === 'rot' && f.fire && !f.bow && !f.dead && !f.down && f.cast === 0 && this.combat) {
      f.cast = ROT.leafEvery;
      const from = f.root.getWorldPoint(this.shoulder(f.active)), a = Math.atan2(aimY - from.y, f.aim.x / S - from.x);
      this.arrows.push({ f, z: f.z, leaf: ROT.leafDamage, charge: 0.4, x: from.x + Math.cos(a) * 1.1, y: from.y + Math.sin(a) * 1.1, vx: Math.cos(a) * 14, vy: Math.sin(a) * 14, life: 1.5 });
      this.events.push({ s: 'shoot', x: from.x * S, y: from.y * S + f.z });
    }
    if (magic && f.fire && !f.bow && !f.dead && !f.down && f.cast === 0 && this.combat && f.l.mana > 0) {
      f.l.mana--; f.cast = castTime(f.l);
      const from = f.root.getWorldPoint(this.shoulder(f.active)), a = Math.atan2(aimY - from.y, f.aim.x / S - from.x);
      const boost = f.l.armor.helmet?.dur > 0 ? ARMOR[f.l.armor.helmet.type].magicBoost || 1 : 1;
      this.arrows.push({ f, z: f.z, magic: magic * boost * upBoost(f.l.weapons[f.active]?.lv), charge: 0.5, x: from.x + Math.cos(a) * 1.2, y: from.y + Math.sin(a) * 1.2, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, life: 2 });
      f.l.weapons[f.active].dur -= 1; if (f.l.weapons[f.active].dur <= 0) f.rebuild = f.active;
      this.events.push({ s: 'cast', x: from.x * S, y: from.y * S });
    }
    for (const side in f.arms) {
      const a = f.arms[side], def = WEAPONS[a.w], str = this.strength(f, side);
      const on = (f.bow || side === f.active) && !f.dead && !f.down;
      if (on) a.target = f.bow ? f.aimAngle : Math.atan2(dy, dx);
      const lift = this.lift(f, side), ratio = liftSpeed(lift); // too weak = sluggish, far too weak = it drags
      const max = def.speed * ratio;
      if (lift === 'cant') a.target = dragged(a.target ?? Math.PI / 2, f.facing);
      if (a.w !== 'fist' && a.facing !== f.facing) this.grip(f, side);
      a.joint.setMotorSpeed(clamp(wrap(a.target - a.body.getAngle()) * 30, -max, max));
      a.joint.setMaxMotorTorque(f.dead || f.down ? 2 : Math.min(60, str) * 30 * ratio * ratio * (on ? 1 : 0.5));
    }
  }

  contact(c) {
    if (!this.combat) return;
    const A = c.getFixtureA(), B = c.getFixtureB(), a = A.getUserData(), b = B.getUserData();
    if (!a || !b || a.f === b.f || this.apart(a.f, b.f.z)) return;
    const m = c.getWorldManifold(null);
    if (!m || !m.points.length) return;
    const p = m.points[0];
    const va = A.getBody().getLinearVelocityFromWorldPoint(p), vb = B.getBody().getLinearVelocityFromWorldPoint(p);
    // velocities must be read now, before the solver cancels them
    this.hits.push({ a, b, x: p.x, y: p.y, speed: Math.hypot(va.x - vb.x, va.y - vb.y), va: Math.hypot(va.x, va.y), vb: Math.hypot(vb.x, vb.y) });
  }

  resolve({ a, b, x, y, speed, va, vb }) {
    // the attacker is the limb moving faster; body boxes never attack
    if (!a.side || (b.side && vb > va)) [a, b] = [b, a];
    if (!a.side || speed < 3) return;
    const atk = a.f, def = b.f, arm = atk.arms[a.side];
    if (!arm || atk.bow || atk.dead || atk.down || def.dead || def.parts[b.part] <= 0) return;
    const pair = a.side + b.part + (b.kind || '');
    atk.cool ||= {};
    if (this.time - (atk.cool[pair] ?? -9) < 0.45) return; // one hit per continuous collision
    atk.cool[pair] = this.time;

    const type = a.kind === 'weapon' ? arm.w : 'fist', w = WEAPONS[type];
    const sudden = this.time > RULES.suddenDeath ? 2 : 1;
    const power = Math.min(1.6, (speed - 2.5) / 11);
    let dmg = w.damage * power * (0.6 + this.strength(atk, a.side) / 25) * sudden * this.fury(atk);
    const wear = type === 'fist' ? null : atk.l.weapons[a.side];
    if (wear) dmg *= upBoost(wear.lv);
    if (wear) { wear.dur -= 1 + power * 2; if (wear.dur <= 0) { wear.dur = 0; atk.rebuild = a.side; } }

    let sound = w.material === 'flesh' ? 'flesh' : 'blade';
    const ratio = w.strength ? Math.min(1, this.strength(atk, a.side) / w.strength) : 1;
    const shove = blocked => { if (this.time - (atk.pushed ?? -9) < 0.3) return; atk.pushed = this.time; this.push(atk, def, { weapon: type, power, ratio, blocked }); };
    if (b.kind === 'weapon' && def.arms[b.side]) { this.block(def, b.side, dmg, x, y); return shove(true); }
    this.hurt(def, b.part, dmg, power, x, y, sound);
    if (type === 'gold_spear') def.angryUntil = this.time + RAGE.time; // the golden spear feeds whoever it cuts
    shove(false);
  }
  fury(f) { return this.time < (f.angryUntil ?? 0) ? RAGE.bonus : 1; }

  hurt(def, part, dmg, power, x, y, sound, kicked) {
    if (this.time < (def.ghostUntil ?? 0)) return; // just back from the dead
    for (const item of Object.values(def.l.armor)) {
      if (!item || item.dur <= 0 || !item.parts.includes(part)) continue;
      item.dur = Math.max(0, item.dur - dmg * (0.5 + power));
      dmg *= 1 - ARMOR[item.type].absorb;
      sound = 'metal';
    }
    if (def.l.body[part] === 'iron') sound = 'metal';
    const bleeds = sound !== 'metal' && def.l.body[part] !== 'iron';
    dmg = Math.round(dmg);
    if (dmg < 1) return;
    def.parts[part] = Math.max(0, def.parts[part] - dmg);
    def.hp = Math.max(0, def.hp - dmg * (part === 'head' ? 1.4 : part === 'torso' ? 1 : 0.7));
    this.events.push({ s: sound, x: x * S, y: y * S + def.z, z: def.z, d: dmg, blood: bleeds });
    if (def.parts[part] === 0) {
      this.events.push({ s: 'lost', x: x * S, y: y * S + def.z, z: def.z, part, who: def.i });
      if (part.startsWith('arm') || part.startsWith('leg')) {
        const item = part.startsWith('arm') && def.arms[part] && def.arms[part].w !== 'fist' ? def.arms[part].w : null;
        this.sever(def, part, item);
        (def.l.lost ||= {})[part] = def.l.body[part]; // the wizard can grow it back
        def.l.body[part] = null;
      }
      if (part.startsWith('arm')) { this.removeArm(def, part); if (def.bow) this.setBow(def, false); }
    }
    if (def.hp <= 0 || def.parts.head <= 0 || def.parts.torso <= 0) def.dead = true;
  }

  step() {
    this.time += DT;
    for (const f of this.f) {
      if (f.rebuild) { // broken weapon -> bare hand
        const s = f.rebuild; f.rebuild = null;
        if (f.arms[s]) { const keep = f.active; this.removeArm(f, s); this.makeArm(f, s); f.active = keep;
          this.events.push({ s: 'break', x: f.root.getPosition().x * S, y: f.root.getPosition().y * S - 60 }); }
      }
      this.move(f);
    }
    this.crawlRoots();
    this.world.step(DT, 8, 3);
    for (const h of this.hits.splice(0)) this.resolve(h);
    for (const f of this.f) { // safety net: whatever happens, nobody ends up under the floor
      const p = f.root.getPosition(), floor = WORLD.ground / S - f.h;
      if (p.y > floor + 0.04) { this.moveTo(f, Vec2(p.x, floor)); const v = f.root.getLinearVelocity(); f.root.setLinearVelocity(Vec2(v.x, Math.min(0, v.y))); }
    }
    this.beams();
    this.moveMinions();
    this.shockwaves();
    this.flyArrows();
    this.offers();
  }
  // ---- a fist trained past all limits sends a shock wave along the ground ----
  shockwaves() {
    if (!this.combat) return;
    for (const f of this.f) for (const s of this.swings(f)) {
      if (f.arms[s.side].w !== 'fist' || s.power < SHOCK.power || !shockReady(f.l, s.side) || this.time - (f.shockAt ?? -9) < SHOCK.cooldown) continue;
      f.shockAt = this.time;
      const x = f.root.getPosition().x * S + f.facing * 40;
      this.shocks.push({ f, x, z: f.z, dir: f.facing, gone: 0, seen: new Set() });
      this.events.push({ s: 'quake', x, y: WORLD.ground + f.z });
    }
    this.shocks = this.shocks.filter(s => {
      const from = s.x; s.x += s.dir * SHOCK.speed * DT; s.gone += SHOCK.speed * DT;
      return !this.shockHit(s, from) && s.gone < SHOCK.range;
    });
  }
  shockHit(s, from) {
    const def = this.f[1 - s.f.i];
    if (!def || def.dead || this.apart(def, s.z) || def.root.getPosition().y + def.h < WORLD.ground / S - 0.7) return false; // jump over it
    const x = def.root.getPosition().x * S;
    if (x < Math.min(from, s.x) - 20 || x > Math.max(from, s.x) + 20) return false;
    this.hurt(def, 'torso', SHOCK.damage, 0.8, x, (def.root.getPosition().y - 0.3) * S, 'flesh');
    this.push(s.f, def, { base: 6 });
    return true;
  }
  shockList() { return this.shocks.length ? this.shocks.map(s => [Math.round(s.x), Math.round(s.z), s.dir]) : undefined; }
  minionList() { return this.minions.length ? this.minions.map(m => [Math.round(m.x * S), Math.round(m.z), m.face, Math.round(m.swing * 100) / 100, m.hp, m.owner, m.walking ? 1 : 0]) : undefined; }

  // ---- the heart of the devil: a few seconds to accept after you die ----
  offers() {
    if (!this.combat || this.f.length < 2 || this.done) return;
    for (const f of this.f) {
      if (!f.dead || !f.l.heart) continue;
      if (f.offer === undefined) { f.offer = DEVIL.window; this.events.push({ s: 'cast', x: f.root.getPosition().x * S, y: f.root.getPosition().y * S - 40 }); }
      else if (f.offer > 0) f.offer = Math.max(0, f.offer - DT);
    }
  }
  deal(i, yes) {
    const f = this.f[i];
    if (!f.dead || !(f.offer > 0) || this.done) return false;
    if (!yes) { f.offer = 0; return true; }
    const l = f.l;
    l.heart = false; l.devil = true; // the price is paid when this fight is over
    for (const p of PARTS) {
      if (f.born[p] && !l.body[p]) { l.body[p] = f.born[p]; if (l.lost) delete l.lost[p]; }
      f.parts[p] = partMax(l, p);
    }
    for (const d of this.debris.filter(d => d.owner === i)) this.world.destroyBody(d.body);
    this.debris = this.debris.filter(d => d.owner !== i);
    f.dead = false; f.offer = undefined; f.down = null; f.rooted = 0; f.hp = f.maxHp; f.rage = true; f.speedy = true; f.ghostUntil = this.time + 1.5;
    const act = f.active;
    this.shape(f);
    for (const side of ['armL', 'armR']) { this.removeArm(f, side); if (f.parts[side] > 0) this.makeArm(f, side); }
    if (f.arms[act]) f.active = act;
    this.events.push({ s: 'roar', x: f.root.getPosition().x * S, y: f.root.getPosition().y * S - 60 });
    return true;
  }

  winner() {
    const [a, b] = this.f;
    if (this.f.some(f => f.offer > 0)) return null; // the devil is waiting for an answer
    if (a.dead && b.dead) return a.hp >= b.hp ? 0 : 1;
    if (a.dead) return 1;
    if (b.dead) return 0;
    if (this.time > 150) return a.hp / a.maxHp >= b.hp / b.maxHp ? 0 : 1; // hard stop for stalemates
    return null;
  }

  debrisList() {
    return this.debris.map(d => ({ x: Math.round(d.body.getPosition().x * S), y: Math.round(d.body.getPosition().y * S + d.z), a: Math.round(d.body.getAngle() * 100) / 100,
      part: d.part, kind: d.kind, owner: d.owner, weapon: d.weapon }));
  }

  snapshot() {
    const r = n => Math.round(n * 100) / 100;
    return this.f.map(f => ({
      x: r(f.root.getPosition().x * S), z: Math.round(f.z), y: r(f.root.getPosition().y * S), h: f.h * S, f: f.facing, act: f.active,
      g: f.grounded, inside: f.inside || null, job: f.job || undefined, cast: f.cast > castTime(f.l) - 0.25, vy: r(f.root.getLinearVelocity().y), bow: f.bow, aim: r(f.aimAngle || 0), draw: r(f.draw / BOW.drawTime), an: r(f.anim), vx: r(f.root.getLinearVelocity().x), hp: Math.ceil(f.hp), max: f.maxHp, dead: f.dead, parts: f.parts,
      down: f.down ? f.down.dir : 0, beam: f.beam != null ? r(f.beam) : undefined, offer: f.offer > 0 ? r(f.offer) : undefined, fury: this.fury(f) > 1 || undefined, devil: f.l.devil || undefined, dash: this.dashing(f) ? f.dashDir : 0, summon: !f.summoned && Object.values(f.arms).some(a => a.w === 'goblin_blade'), rooted: r(f.rooted), run: !!f.keys.run, up: f.down ? r(f.down.up) : 0,
      kick: f.kickAt !== null && this.time - f.kickAt < KICK.time ? r((this.time - f.kickAt) / KICK.time) : 0,
      arms: Object.fromEntries(Object.entries(f.arms).map(([s, a]) => [s, [r(a.body.getAngle()), a.w]])),
    }));
  }
}
