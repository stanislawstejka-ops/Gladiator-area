// One room = one two-player tournament: lobby -> city -> arena -> ... -> over
import { randomUUID, randomInt } from 'node:crypto';
import { Fight } from './world.js';
import { BossFight } from './boss.js';
import { KnightFight } from './knight.js';
import { MountainFight } from './mountain.js';
import { PackFight, PigFight, AmbushFight } from './creatures.js';
import { oreKind } from '../shared/deep.js';
import { WITCH, BACKPACK, MEND_PRICE, LIMBS, isCentaur, rootArm, horseAt, ORES, noOres, MINE_TIME, CAVE_LEVELS, CAVE, BOW, ARROWS, REP_TIME, trainCap, repsFor, maxedOut, untrained, canTrain, STOCK, ARMOR_KEY, WEAPONS, ARMOR, BODY, POTIONS, TRAIN, RULES, SHOPS, PARTS, kindOf, GOBLINS, CRYSTAL_CLOUDS, STREET, STREET_EXIT, OLD_GOD, MOUNTAIN_PATH, KNIGHT, SHRINE, offer, ALLEY, ALLEY_EXIT, MASTER, AMBUSH, MAFIA_PRIZE, INGREDIENTS, RECIPES, SCRUB, UPGRADE, maxDur, upgradePrice, JOBS, GOD_CODE, partMax, limbHealth } from '../shared/data.js';

const fresh = () => ({ money: RULES.startMoney, score: 0, vigor: 0, train: untrained(), reps: untrained(),
  body: Object.fromEntries(PARTS.map(p => [p, 'flesh'])), weapons: { armL: null, armR: null }, armor: {},
  potions: { heal: 0, rage: 0, speed: 0 }, mana: 0, bow: false, arrows: 0, ores: noOres(),
  focus: 0, breath: 0, godHead: false, heart: false, devil: false, cursed: 0, pocket: null, job: null, bowLv: 0, lost: {}, backpack: [], caught: { horse: false, rot: false }, wild: { horse: false, rot: null } });

// Random ores for every cave level, scattered over the floor, the back wall and the ceiling.
// x is across the screen, y is the height of the ore's centre above that level's floor, rot its angle.
export function spawnCave() {
  let id = 0;
  const rand = (a, b) => a + (b - a) * randomInt(0, 10001) / 10000;
  const place = surface => surface === 0 ? { x: rand(140, 820), y: rand(14, 24), rot: rand(-0.45, 0.45) }  // floor
    : surface === 1 ? { x: rand(140, 820), y: rand(55, 140), rot: rand(-Math.PI, Math.PI) }               // wall
    : { x: rand(140, 820), y: rand(CAVE.open - 34, CAVE.open - 24), rot: Math.PI + rand(-0.5, 0.5) };      // ceiling
  return CAVE_LEVELS.map(level => {
    const roll = () => { let n = randomInt(Object.values(level.chance).reduce((a, b) => a + b, 0));
      return Object.keys(level.chance).find(k => (n -= level.chance[k]) < 0); };
    const ores = [];
    for (let i = 0; i < level.count; i++) {
      const kind = level.sure[i] || roll(), surface = [0, 0, 1, 1, 1, 2][randomInt(6)];
      let spot, best = -1;
      for (let t = 0; t < 60 && best < 62; t++) { // keep the ores apart; take the roomiest try
        const s = place(surface), gap = Math.min(999, ...ores.map(o => Math.hypot(o.x - s.x, o.y - s.y)));
        if (gap > best) { best = gap; spot = s; }
      }
      ores.push({ id: ++id, kind, x: Math.round(spot.x), y: Math.round(spot.y), rot: Math.round(spot.rot * 100) / 100, hp: ORES[kind].hits });
    }
    return ores;
  });
}

// One goblin quest per match, for whoever takes it first: offer -> crystal -> door -> open -> fight -> head -> done
const newQuest = () => ({ owner: null, stage: 'offer', crystals: null });
// The fallen god, also one per match: offer -> mountain (golems) -> god (if you chose to fight him) -> done
const newGodQuest = () => ({ owner: null, stage: 'offer' });
// The knight: "by" = who is fighting him now, "beaten" = who took his lance
const newKnight = () => ({ by: null, beaten: null });
const fightKind = b => b instanceof PackFight ? b.kind : b instanceof MountainFight ? 'mountain' : b instanceof KnightFight ? 'knight' : 'troll';

export class Match {
  constructor(code, onEmpty) { this.code = code; this.players = []; this.phase = 'lobby'; this.timer = 0; this.tick = 0; this.bosses = [null, null]; this.quest = newQuest(); this.god = newGodQuest(); this.knight = newKnight(); this.onEmpty = onEmpty;
    // fixed 60 steps a second of real time: a late timer catches up (a little), an early one waits
    let last = performance.now(), owed = 0;
    this.loop = setInterval(() => {
      const now = performance.now(); owed = Math.min(owed + now - last, 100); last = now;
      for (; owed >= 1000 / 60; owed -= 1000 / 60) this.update();
    }, 8); }

  get boss() { return this.bosses.find(Boolean) || null; } // somebody is off fighting a boss

  join(ws, token) {
    let p = this.players.find(q => q.token === token);
    if (p) { p.ws?.close(); p.ws = ws; p.gone = 0; p.sent = null; p.held = []; p.heard = null; }
    else {
      if (this.players.length >= 2) return null;
      p = { ws, token: randomUUID(), l: fresh(), gone: 0, held: [] }; this.players.push(p);
    }
    for (const b of this.bosses) if (b) b.sent = null; // a rejoining player needs the gear again
    this.send(p, { t: 'joined', code: this.code, you: this.players.indexOf(p), token: p.token });
    if (this.phase === 'lobby' && this.players.length === 2) this.city(); else this.sync();
    return p;
  }

  leave(p, ws) { if (p.ws !== ws) return; p.ws = null; p.gone = Date.now(); if (this.fight) this.fight.f[this.players.indexOf(p)].keys = {}; this.sync(); }

  send(p, msg) { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(msg)); }
  all(msg) { for (const p of this.players) this.send(p, msg); }
  // Moving pictures: on a slow connection skip one instead of queueing it (old ones arriving late is the lag),
  // but keep its sounds and hits for the next.
  stream(p, msg, ev) {
    if (p.ws?.readyState !== 1) return;
    if (p.ws.bufferedAmount > 8000) { if (p.held.length < 40) p.held.push(...ev); return; }
    this.send(p, { ...msg, k: this.tick, ev: p.held.length ? p.held.splice(0).concat(ev) : ev });
  }
  sync() { // only what changed since the last time goes out
    const msg = { t: 'state', phase: this.phase, time: Math.ceil(this.timer), paused: this.paused(), winner: this.result ?? null,
      champion: this.champion ?? null, ready: this.ready, quest: this.quest, god: this.god, knight: this.knight, away: this.bosses.findIndex(Boolean), awayKind: this.boss ? fightKind(this.boss) : null, players: this.players.map(p => p.l) };
    const key = JSON.stringify(msg);
    msg.age = this.phase === 'city' ? this.townTime() : 0;
    for (const p of this.players) if (p.sent !== key && p.ws?.readyState === 1) { p.sent = key; this.send(p, msg); }
  }
  paused() { return this.phase !== 'lobby' && this.players.some(p => !p.ws); }

  city() { for (const p of this.players) { p.session = null; p.cave = null; p.deep = null; p.mineTick = -1e9; p.job = null; p.l.job = null; } this.ready = [false, false]; this.phase = 'city'; this.timer = Number(process.env.PREP_SECONDS) || RULES.prep; this.result = null; this.fight = new Fight(this.players.map(p => p.l), { combat: false }); this.wild(); this.sync(); }
  // a new horse in the street and a rot in the cave, one of each for every player who doesn't have one yet
  questStep(p, i, a, id) {
    const q = this.quest, f = this.fight.f[i], l = p.l;
    if (this.phase !== 'city') return false;
    const atGoblins = !f.inside && Math.abs(f.root.getPosition().x * 50 - GOBLINS.x) < 170;
    if (a === 'accept') {
      if (q.owner !== null || !atGoblins) return false;
      const clouds = [...CRYSTAL_CLOUDS];
      const spots = [...STREET.spots];
      q.crystals = [0, 1, 2].map(n => ({ id: n, x: spots.splice(randomInt(spots.length), 1)[0], clouds: clouds.splice(randomInt(clouds.length), 1)[0] }));
      q.owner = i; q.stage = 'crystal'; return true;
    }
    if (q.owner !== i) return false;
    if (a === 'turnin') {
      if (q.stage !== 'head' || !atGoblins) return false;
      for (const side of ['armL', 'armR']) {
        const blade = { type: 'goblin_blade', dur: WEAPONS.goblin_blade.durability };
        if (this.unfit(l, blade.type, side.slice(-1))) { l.backpack.push({ kind: 'weapon', ...blade }); continue; }
        this.stash(l, 'weapon', l.weapons[side], true); l.weapons[side] = blade;
      }
      q.stage = 'done'; this.fight = this.rebuildCity(); return true;
    }
    if (a === 'crystal' && q.stage === 'crystal') {
      const c = q.crystals[id];
      if (!c || f.inside || c.clouds !== Math.max(...CRYSTAL_CLOUDS) || Math.abs(f.root.getPosition().x * 50 - c.x) > 170) return false;
      q.stage = 'door'; return true;
    }
    if (f.inside !== 'cave') return false;
    if (a === 'unlock' && q.stage === 'door') { q.stage = 'open'; return true; }
    if (a === 'enter' && q.stage === 'open' && !this.bosses[i]) {
      this.bosses[i] = new BossFight(l); p.session = null; q.stage = 'fight'; this.timer = Math.max(this.timer, 15); return true;
    }
    return false;
  }
  // the old god's errands
  godStep(p, i, a) {
    const q = this.god, f = this.fight.f[i];
    if (this.phase !== 'city' || this.paused() || f.inside) return false;
    const x = f.root.getPosition().x * 50;
    if (a === 'accept') {
      if (q.owner !== null || Math.abs(x - OLD_GOD.x) > 170) return false;
      q.owner = i; q.stage = 'mountain'; return true;
    }
    if (a === 'go' && q.owner === i && (q.stage === 'mountain' || q.stage === 'god') && !this.bosses[i] && Math.abs(x - MOUNTAIN_PATH.x) < 170) {
      this.bosses[i] = new MountainFight(p.l, q.stage === 'god'); p.session = null; this.timer = Math.max(this.timer, 15); return true;
    }
    return false;
  }
  // time is up while someone is still fighting a boss: the fight is broken off, nothing is lost
  horn() {
    this.bosses.forEach((b, i) => {
      if (!b) return;
      const done = b instanceof PackFight ? !b.alive.length : b instanceof MountainFight ? b.phase === 'loot' : b instanceof KnightFight ? b.troll.hp <= 0 && b.knight?.hp <= 0 : b.troll.st === 'dead';
      b.over = done ? 'win' : 'horn';
      this.endBoss(i);
    });
  }
  // a boss fight is over. Troll: win = you carry his head. God: his head is yours to use in the arena. Knight: his lance.
  // Losing costs nothing.
  endBoss(i) {
    const boss = this.bosses[i], won = boss.over === 'win', kind = fightKind(boss), l = this.players[i].l;
    this.bosses[i] = null;
    const p = this.players[i];
    let back = null, lostOres = 0;
    if (kind === 'ambush') {
      if (boss.over === 'lose') for (const k of Object.keys(l.ores)) { const n = Math.ceil(l.ores[k] / 2); l.ores[k] -= n; lostOres += n; } // they rob you
      else back = p.back; // carry on mining where you were
    } else if (kind === 'pig') { if (won) l.money += MAFIA_PRIZE; }
    else if (kind === 'troll') this.quest.stage = won ? 'head' : 'open';
    else if (kind === 'mountain') {
      if (won) { this.god.stage = 'done'; l.godHead = true; }
      else if (boss.over === 'leave') this.god.stage = 'done';
      else if (boss.god || boss.phase === 'absorb' || boss.phase === 'choice') this.god.stage = 'god';
    } else if (kind === 'knight') {
      this.knight.by = null;
      if (won) { this.knight.beaten = i; this.give(l, 'lance'); this.fight = this.rebuildCity(); }
    }
    const f = this.fight.f[i]; f.inside = back; f.keys = {}; f.fire = false;
    this.send(this.players[i], { t: 'bossend', won, lostOres, back, horn: boss.over === 'horn', kind, left: boss.over === 'leave', god: !!(kind === 'mountain' && boss.god) });
    this.sync();
  }
  // a prize weapon goes into your best free hand, or else the backpack (it never gets lost)
  give(l, type) {
    const side = ['R', 'L'].find(s => !l.weapons['arm' + s] && !this.unfit(l, type, s));
    const item = { type, dur: WEAPONS[type].durability, lv: 0 };
    if (side) l.weapons['arm' + side] = item; else l.backpack.push({ kind: 'weapon', ...item });
  }
  challenge(p, i) {
    const f = this.fight.f[i], k = this.knight;
    if (this.phase !== 'city' || this.paused() || f.inside || k.beaten !== null || k.by !== null || this.bosses[i] || Math.abs(f.root.getPosition().x * 50 - KNIGHT.x) > 170) return false;
    k.by = i; this.bosses[i] = new KnightFight(p.l); p.session = null; this.timer = Math.max(this.timer, 15); return true;
  }
  // one spin at the shrine
  roll() {
    let n = randomInt(1000) / 10;
    for (const [what, chance] of Object.entries(SHRINE.odds)) if ((n -= chance) < 0) return what;
    return 'nothing';
  }
  spin(p, i) {
    const f = this.fight.f[i], l = p.l;
    if (this.phase !== 'city' || this.paused() || f.inside || l.money < SHRINE.price || this.tick - (p.spunAt ?? -999) < 150 || Math.abs(f.root.getPosition().x * 50 - SHRINE.x) > 170) return false;
    p.spunAt = this.tick; l.money -= SHRINE.price;
    let result = this.roll();
    const owns = result === 'heart' ? l.heart : result === 'spear' && [...Object.values(l.weapons), ...l.backpack].some(w => w?.type === 'gold_spear' && w.dur > 0);
    if (owns) result = 'more'; // one of each is enough
    if (result === 'heart') l.heart = true;
    else if (result === 'spear') { this.give(l, 'gold_spear'); this.fight = this.rebuildCity(); }
    else if (result === 'more') l.money += SHRINE.more;
    else if (result === 'less') l.money += SHRINE.less;
    this.send(p, { t: 'spin', result });
    return true;
  }

  // which fight a player's battle keys go to
  battle(i) {
    if (this.paused()) return null;
    if (this.bosses[i]) return [this.bosses[i], 0];
    return this.phase === 'arena' ? [this.fight, i] : null;
  }

  // through the archway into the Old Street, or back
  walkStreet(i, to, alley) { // same for Tavern Lane
    const [arch, exit] = alley ? [ALLEY.arch, ALLEY_EXIT] : [STREET.arch, STREET_EXIT];
    const f = this.fight.f[i], at = f.root.getPosition(), from = to ? arch : exit;
    if (f.inside || f.job || Math.abs(at.x * 50 - from) > 170) return false;
    this.fight.moveTo(f, { x: (to ? exit : arch) / 50, y: at.y }); return true;
  }

  wild() {
    for (const { l } of this.players) {
      l.wild = { horse: !l.caught.horse && !isCentaur(l),
        rot: !l.caught.rot && !rootArm(l) ? { level: 1 + randomInt(3), x: 250 + randomInt(450) } : null };
    }
  }
  townTime() { return (Number(process.env.PREP_SECONDS) || RULES.prep) - this.timer; }

  catch(p, i, kind) {
    const f = this.fight.f[i];
    if (kind === 'horse') {
      if (!p.l.wild.horse || f.inside || Math.abs(f.root.getPosition().x * 50 - horseAt(this.townTime(), i)) > 230) return false;
      p.l.wild.horse = false;
    } else if (kind === 'rot') {
      if (!p.l.wild.rot || f.inside !== 'cave') return false;
      p.l.wild.rot = null;
    } else return false;
    p.l.caught[kind] = true; return true;
  }

  // The witch cuts the creature up and fits the part onto you.
  merge(p, i, kind, side) {
    const l = p.l, f = this.fight.f[i];
    if (f.inside !== 'witch' || !Object.hasOwn(l.caught, kind) || !l.caught[kind] || l.money < WITCH.price) return false;
    if (kind === 'horse') {
      for (const slot of ['greaves', 'boots']) { this.stash(l, 'armor', l.armor[slot], true); delete l.armor[slot]; }
      l.body.legL = l.body.legR = 'horse';
    } else {
      if (rootArm(l)) return false;
      const arm = 'arm' + side;
      this.stash(l, 'weapon', l.weapons[arm], true); l.weapons[arm] = null;
      l.body[arm] = 'rot';
    }
    l.caught[kind] = false; l.money -= WITCH.price; this.fight = this.rebuildCity(); return true;
  }

  // The wizard grows a lost limb back the way it was (a horse leg returns as a horse leg).
  mend(p, i, part) {
    const l = p.l;
    if (this.fight.f[i].inside !== 'alch' || !LIMBS.includes(part) || l.body[part] || l.money < MEND_PRICE) return false;
    let kind = l.lost[part] || 'flesh';
    if (kind === 'rot' && rootArm(l)) kind = 'flesh'; // only one root arm
    if (kind === 'horse') for (const slot of ['greaves', 'boots']) { this.stash(l, 'armor', l.armor[slot], true); delete l.armor[slot]; }
    if (kind === 'rot') { this.stash(l, 'weapon', l.weapons[part], true); l.weapons[part] = null; }
    l.body[part] = kind; delete l.lost[part]; l.money -= MEND_PRICE; this.fight = this.rebuildCity(); return true;
  }

  stash(l, kind, item, always) { // put something worn into the backpack; broken things are thrown away
    if (!item || item.dur <= 0) return true;
    if (l.backpack.length >= BACKPACK && !always) return false;
    l.backpack.push({ kind, type: item.type, dur: item.dur, lv: item.lv }); return true;
  }

  // Why a thing can't go on this body (null = it can).
  unfit(l, type, side) {
    if (ARMOR[type]) return isCentaur(l) && (ARMOR[type].slot === 'greaves' || ARMOR[type].slot === 'boots');
    return !l.body['arm' + side] || l.body['arm' + side] === 'rot';
  }

  equip(p, index, side) {
    const l = p.l, it = l.backpack[index];
    if (!it || this.unfit(l, it.type, side)) return false;
    l.backpack.splice(index, 1);
    if (it.kind === 'weapon') {
      this.stash(l, 'weapon', l.weapons['arm' + side], true);
      l.weapons['arm' + side] = { type: it.type, dur: it.dur, lv: it.lv };
    } else {
      const a = ARMOR[it.type], key = ARMOR_KEY(it.type, side);
      this.stash(l, 'armor', l.armor[key], true);
      l.armor[key] = { type: it.type, parts: a.sided ? ['arm' + side] : a.parts, dur: it.dur };
    }
    this.fight = this.rebuildCity(); return true;
  }

  unequip(p, slot) {
    const l = p.l;
    if (slot === 'armL' || slot === 'armR') { if (!l.weapons[slot] || !this.stash(l, 'weapon', l.weapons[slot])) return false; l.weapons[slot] = null; }
    else { if (!Object.hasOwn(l.armor, slot) || !this.stash(l, 'armor', l.armor[slot])) return false; delete l.armor[slot]; }
    this.fight = this.rebuildCity(); return true;
  }

  swapHands(p) {
    const l = p.l;
    for (const [from, to] of [['armL', 'armR'], ['armR', 'armL']]) if (l.weapons[from] && (!l.body[to] || l.body[to] === 'rot')) return false;
    [l.weapons.armL, l.weapons.armR] = [l.weapons.armR, l.weapons.armL];
    this.fight = this.rebuildCity(); return true;
  }

  // ---- the equipment screen: drag things between your body, the backpack and the free slot ----
  // from: bag:N, slot:armL, potion:heal, ore:blue, bow, heart, godHead, pocket   to: pocket, bag, armL, chest, legs...
  drag(p, from, to) {
    const l = p.l, before = structuredClone(l), fail = () => { p.l = before; return false; };
    const [where, key] = from.split(':');
    let it = null;
    if (where === 'bag') { it = l.backpack[+key]; if (!it) return false; l.backpack.splice(+key, 1); }
    else if (where === 'slot') {
      const weapon = key === 'armL' || key === 'armR', box = weapon ? l.weapons : l.armor;
      if (!Object.hasOwn(box, key) || !box[key] || box[key].dur <= 0) return false;
      const w = box[key]; it = { kind: weapon ? 'weapon' : 'armor', type: w.type, dur: w.dur, lv: w.lv };
      if (weapon) l.weapons[key] = null; else delete l.armor[key];
    } else if (where === 'potion') { if (!['heal', 'rage', 'speed'].includes(key) || !l.potions[key]) return false; l.potions[key]--; it = { kind: 'potion', type: key }; }
    else if (where === 'ore') { if (!Object.hasOwn(ORES, key) || !l.ores[key]) return false; l.ores[key]--; it = { kind: 'ore', type: key }; }
    else if (where === 'bow') { if (!l.bow) return false; l.bow = false; it = { kind: 'bow', type: 'bow', lv: l.bowLv }; }
    else if (where === 'heart' || where === 'godHead') { if (!l[where]) return false; l[where] = false; it = { kind: 'relic', type: where }; }
    else if (where === 'pocket') { it = l.pocket; if (!it) return false; l.pocket = null; }
    else return false;

    // put a thing back where things of its sort live
    const store = x => {
      if (x.kind === 'potion') l.potions[x.type]++;
      else if (x.kind === 'ore') l.ores[x.type]++;
      else if (x.kind === 'bow') l.bow = true;
      else if (x.kind === 'relic') l[x.type] = true;
      else { if (l.backpack.length >= BACKPACK) return false; l.backpack.push(x); }
      return true;
    };
    if (to === 'pocket') {
      if (where === 'pocket') return fail();
      const old = l.pocket; l.pocket = null;
      if (old && !store(old)) return fail();
      l.pocket = it;
    } else if (to === 'bag') { if (!store(it)) return fail(); }
    else { // wearing it
      const a = it.kind === 'armor' && ARMOR[it.type];
      const side = to.endsWith('L') ? 'L' : 'R';
      const right = it.kind === 'weapon' ? to === 'armL' || to === 'armR'
        : !!a && (a.sided ? to.startsWith('bracers') : to === a.slot || (to === 'legs' && (a.slot === 'greaves' || a.slot === 'boots')));
      if (!right || this.unfit(l, it.type, side)) return fail();
      const slot = it.kind === 'weapon' ? 'arm' + side : ARMOR_KEY(it.type, side);
      const box = it.kind === 'weapon' ? l.weapons : l.armor, old = box[slot];
      if (old && old.dur > 0) {
        if (where === 'slot' && it.kind === 'weapon') l.weapons[key] = old; // hand to hand: they swap
        else if (!this.stash(l, it.kind, old)) return fail();
      }
      box[slot] = it.kind === 'weapon' ? { type: it.type, dur: it.dur, lv: it.lv } : { type: it.type, parts: a.sided ? ['arm' + side] : a.parts, dur: it.dur };
    }
    this.fight = this.rebuildCity(); return true;
  }

  // ---- the upgrade shop ----
  upgrade(i, where) {
    const l = this.players[i].l, shop = SHOPS.find(s => s.id === 'upgrade'), x = this.fight.f[i].root.getPosition().x * 50;
    if (Math.abs(x - shop.x) > 110) return false;
    let type, lv, item = null;
    if (where === 'bow') { if (!l.bow) return false; type = 'bow'; lv = l.bowLv || 0; }
    else {
      item = where === 'armL' || where === 'armR' ? l.weapons[where] : /^bag:\d$/.test(where) && l.backpack[+where.slice(4)]?.kind === 'weapon' ? l.backpack[+where.slice(4)] : null;
      if (!item || item.dur <= 0 || item.type === 'ak47') return false;
      type = item.type; lv = item.lv || 0;
    }
    const price = upgradePrice(type, lv);
    if (lv >= UPGRADE.max || l.money < price) return false;
    l.money -= price;
    if (item) { item.lv = lv + 1; item.dur = maxDur(type, item.lv); } else l.bowLv = lv + 1; // an upgrade also repairs
    this.fight = this.rebuildCity(); return true;
  }

  // One piece at a time; shoulder guards are bought and sold as a pair.
  buyArmor(l, id) {
    const a = ARMOR[id], o = offer(id), sides = a.sided ? ['L', 'R'] : [''];
    // a guard for a missing (or root) arm waits in the backpack
    const fits = s => !a.sided || (l.body['arm' + s] && l.body['arm' + s] !== 'rot');
    if (!a.sided && this.unfit(l, id, 'L')) return false;
    const spare = sides.filter(s => !fits(s) || l.armor[ARMOR_KEY(id, s)]?.dur > 0).length;
    if (l.backpack.length + spare > BACKPACK || o.ore > l.ores.blue || l.money < o.price) return false;
    l.money -= o.price; l.ores.blue -= o.ore;
    for (const s of sides) {
      const key = ARMOR_KEY(id, s);
      if (!fits(s)) { l.backpack.push({ kind: 'armor', type: id, dur: a.durability }); continue; }
      this.stash(l, 'armor', l.armor[key]);
      l.armor[key] = { type: id, parts: a.sided ? ['arm' + s] : a.parts, dur: a.durability };
    }
    return true;
  }
  sellPair(l, id) {
    let got = 0, n = 0;
    for (const s of ['L', 'R']) {
      const key = ARMOR_KEY(id, s), a = l.armor[key]; if (a?.type !== id) continue;
      got += Math.floor(ARMOR[id].price / 2 * a.dur / ARMOR[id].durability); delete l.armor[key]; n++;
    }
    l.money += got; return n > 0;
  }

  // ---- town jobs ----
  work(p, i, id) {
    const f = this.fight.f[i];
    if (id === null) { if (!p.job) return false; this.stopWork(p, f); return true; }
    const job = Object.hasOwn(JOBS, id) && JOBS[id];
    if (!job || this.phase !== 'city' || this.paused() || p.job || f.inside || this.bosses[i] || !(p.l.body.armL || p.l.body.armR) || Math.abs(f.root.getPosition().x * 50 - job.x) > 110) return false;
    p.jobs = (p.jobs || 0) + 1; p.l.job = { id, n: p.jobs };
    p.job = { id, left: job.time };
    if (id === 'pigs') { p.job.pot = []; p.l.job.recipe = randomInt(RECIPES.length); p.l.job.pot = []; }
    if (id === 'toilet') { p.job.clean = new Set(); p.l.job.clean = []; }
    f.job = id; f.inside = job.inside || null; f.keys = {}; f.fire = false; return true;
  }
  stopWork(p, f) { p.job = null; p.l.job = null; f.job = null; f.inside = null; }
  payday(p, i) {
    const id = p.job.id; p.l.money += JOBS[id].pay; this.stopWork(p, this.fight.f[i]);
    this.send(p, { t: 'paid', id }); this.sync();
  }
  // the pigs' meal: things go into the pot one at a time; the wrong meal brings the mafia
  cook(p, i, m) {
    const job = p.job;
    if (job?.id !== 'pigs' || this.phase !== 'city' || this.paused()) return false;
    if (m.serve) {
      if (!job.pot.length) return false;
      if (job.pot.join() === RECIPES[p.l.job.recipe].steps.join()) { this.payday(p, i); return false; }
      this.stopWork(p, this.fight.f[i]); this.bosses[i] = new PigFight(p.l); this.timer = Math.max(this.timer, 15); return true;
    }
    if (m.empty) job.pot = [];
    else if (Object.hasOwn(INGREDIENTS, m.add) && job.pot.length < 8) job.pot.push(String(m.add));
    else return false;
    p.l.job.pot = [...job.pot]; return true;
  }
  // one dirty spot scrubbed off the toilet
  scrub(p, i, id) {
    const job = p.job;
    if (job?.id !== 'toilet' || this.phase !== 'city' || this.paused() || !Number.isInteger(id) || id < 0 || id >= SCRUB.spots || job.clean.has(id) || this.tick - (job.at ?? -99) < 5) return false;
    job.at = this.tick; job.clean.add(id); p.l.job.clean = [...job.clean];
    if (job.clean.size === SCRUB.spots) { this.payday(p, i); return false; }
    return true;
  }

  // ---- the old master ----
  master(p, i) {
    const f = this.fight.f[i];
    if (this.phase !== 'city' || this.paused() || f.inside || p.job || !maxedOut(p.l) || Math.abs(f.root.getPosition().x * 50 - MASTER.x) > 170) return false;
    f.inside = 'master'; f.keys = {}; return true;
  }
  breathe(p, i) {
    const l = p.l;
    if (this.fight.f[i].inside !== 'master' || this.phase !== 'city' || this.paused() || l.focus >= MASTER.levels || this.tick - (p.breathAt ?? -99) < 60) return false;
    p.breathAt = this.tick;
    if (++l.breath >= MASTER.breaths) { l.breath = 0; l.focus++; l.mana += MASTER.mana; }
    return true;
  }

  // ---- something jumps out of the dark ----
  ambush(p, i, chance, tier) {
    if (process.env.NO_AMBUSH || randomInt(1000) >= chance * 1000) return false;
    p.back = this.fight.f[i].inside; this.bosses[i] = new AmbushFight(p.l, tier); this.timer = Math.max(this.timer, 15); this.sync(); return true;
  }
  // the Infinity cave: the client says which cell it is hitting
  dig(p, i, x, y) {
    const d = p.deep, key = x + ',' + y;
    if (!d || this.fight.f[i].inside !== 'deep' || !Number.isInteger(x) || !Number.isInteger(y) || d.gone.has(key) || !(p.l.body.armL || p.l.body.armR)) return;
    const kind = oreKind(d.seed, x, y);
    if (!kind || this.tick - p.mineTick < MINE_TIME * 60 * 0.85) return;
    p.mineTick = this.tick;
    const left = (d.hits.get(key) ?? ORES[kind].hits) - 1;
    d.hits.set(key, left);
    if (left <= 0) { d.gone.add(key); p.l.ores[kind]++; this.sync(); }
    this.send(p, { t: 'rock', key, left: Math.max(0, left) });
    if (left <= 0) this.ambush(p, i, Math.min(AMBUSH.max, AMBUSH.deep + y * AMBUSH.perDepth), y < 9 ? 0 : y < 24 ? 1 : 2);
  }
  sendDeep(p) {
    p.deep ||= { seed: randomInt(2 ** 31), gone: new Set(), hits: new Map() };
    this.send(p, { t: 'deep', seed: p.deep.seed, gone: [...p.deep.gone], hits: [...p.deep.hits] });
  }

  // ---- the secret god panel ----
  cheat(p, i, m) {
    if (m.code !== GOD_CODE || (this.phase !== 'city' && this.phase !== 'arena')) return false;
    const boss = this.bosses[i];
    const loadouts = new Set([p.l, ...(boss ? [boss.me.l] : [])]);
    const num = v => Number.isFinite(v) && v > 0 ? Math.min(999999, Math.max(1, Math.round(v))) : null;
    for (const l of loadouts) {
      if (m.reset) { delete l.godHp; delete l.godStr; }
      if (num(m.hp)) l.godHp = num(m.hp);
      if (num(m.str)) l.godStr = num(m.str);
      if (m.give === 'ak47' && !Object.values(l.weapons).some(w => w?.type === 'ak47')) {
        const at = l.backpack.findIndex(w => w.type === 'ak47');
        if (at >= 0) l.backpack.splice(at, 1);
        const side = ['armR', 'armL'].find(s => l.body[s] && l.body[s] !== 'rot');
        const gun = { type: 'ak47', dur: WEAPONS.ak47.durability, lv: 0 };
        if (side) { this.stash(l, 'weapon', l.weapons[side], true); l.weapons[side] = gun; } else l.backpack.push({ kind: 'weapon', ...gun });
      }
    }
    if (this.phase === 'city') this.fight = this.rebuildCity(); // also for the town copy your rival sees during a boss fight
    if (boss || this.phase === 'arena') {
      const fight = boss || this.fight, f = boss ? boss.me : this.fight.f[i], side = ['armR', 'armL'].find(s => f.l.weapons[s]?.type === 'ak47');
      if (f.bow) fight.setBow(f, false);
      fight.refresh(f);
      if (m.give === 'ak47' && side && f.arms[side]) f.active = side;
      if (boss) boss.sent = null;
    }
    return true;
  }

  arena() {
    for (const p of this.players) { p.job = null; p.l.job = null; p.session = null; }
    this.phase = 'arena'; this.fight = new Fight(this.players.map(p => p.l), { combat: true });
    this.players.forEach((p, i) => { if (p.l.potions.rage) { p.l.potions.rage--; this.fight.f[i].rage = true; } if (p.l.potions.speed) { p.l.potions.speed--; this.fight.f[i].speedy = true; } });
    this.sync();
  }
  end(w) {
    this.players[w].l.score++; this.result = w; this.fight.done = true;
    for (const { l } of this.players) if (l.devil) { l.devil = false; l.cursed = (l.cursed || 0) + 1; } // the devil collects
    this.phase = 'result'; this.timer = 6;
    this.players.forEach((p, i) => {
      p.l.money += RULES.income + (i === w ? RULES.winBonus : 0);
    });
    if (this.players[w].l.score >= RULES.winsNeeded) { this.champion = w; this.phase = 'over'; }
    this.sync();
  }

  message(p, m) {
    const i = this.players.indexOf(p), boss = this.bosses[i];
    if (m.t === 'god') { if (this.fight && !this.paused() && this.cheat(p, i, m)) this.sync(); return; }
    if (m.t === 'ready') { // start the fight early: only when both say so
      if (this.phase !== 'city' || this.paused()) return;
      this.ready[i] = !this.ready[i];
      if (this.ready.every(Boolean) && !this.boss) return this.arena();
      return this.sync();
    }
    if (boss) { // while facing a boss, the town is on hold for you
      if (boss instanceof MountainFight) {
        if (m.t === 'climb') return boss.climbKey(String(m.k));
        if (m.t === 'throw') return boss.throwRune();
        if (m.t === 'choice') return boss.choose(!!m.fight);
        if (m.t === 'quest' && m.a === 'climb') return boss.startClimb();
      }
      if (m.t === 'input') { p.heard = m.hb ? this.tick : null; boss.input(0, m); }
      else if (m.t === 'swap') boss.swap(0);
      else if (m.t === 'bow') boss.toggleBow(0);
      else if (m.t === 'quest' && m.a === 'head') boss.takeHead();
      else if (m.t === 'quest' && m.a === 'leave') boss.leave();
      else this.battleMessage(i, m);
      return;
    }
    if (m.t === 'input') { p.heard = m.hb ? this.tick : null; this.fight?.input(i, m); }
    else if (m.t === 'swap') this.fight?.swap(i);
    else if (m.t === 'street') { if (this.phase === 'city' && !this.paused()) this.walkStreet(i, !!m.to, !!m.alley); }
    else if (m.t === 'quest') { if (this.fight && this.questStep(p, i, String(m.a), m.id | 0)) this.sync(); }
    else if (['dash', 'hotbar', 'summon', 'kick', 'getup', 'roots', 'drink'].includes(m.t)) this.battleMessage(i, m);
    else if (m.t === 'job') { if (this.fight && this.work(p, i, m.id === null ? null : String(m.id))) this.sync(); }
    else if (m.t === 'inside' && this.phase === 'city' && this.fight.f[i] && !p.job) {
      const f = this.fight.f[i], shop = SHOPS.find(s => s.id === m.shop);
      f.inside = shop ? m.shop : null;
      // With lag you may have run a bit past the door when you pressed E: put you back at it, or buying would fail.
      const at = f.root.getPosition();
      if (shop && Math.abs(at.x * 50 - shop.x) < 350) this.fight.moveTo(f, { x: shop.x / 50, y: at.y });
      if (m.shop === 'cave') this.send(p, { t: 'cave', levels: p.cave ||= spawnCave() }); // one batch of ores per town visit
      if (m.shop === 'deep') this.sendDeep(p);
    }
    else if (m.t === 'mine' && this.phase === 'city' && !this.paused()) this.mine(p, i, m.level, m.id);
    else if (m.t === 'dig' && this.phase === 'city' && !this.paused()) this.dig(p, i, m.x, m.y);
    else if (m.t === 'cook') { if (this.fight && this.cook(p, i, m)) this.sync(); }
    else if (m.t === 'scrub') { if (this.fight && this.scrub(p, i, m.id)) this.sync(); }
    else if (m.t === 'master') { if (this.fight && this.master(p, i)) this.sync(); }
    else if (m.t === 'breath') { if (this.fight && this.breathe(p, i)) this.sync(); }
    else if (m.t === 'sellore' && this.phase === 'city') { if (this.sellOre(i, String(m.kind), !!m.all)) this.sync(); }
    else if (m.t === 'rep' && this.phase === 'city' && !this.paused()) {
      // one click starts one repetition; clicks during a repetition do nothing
      const f = this.fight.f[i], kind = String(m.kind);
      if (f?.inside === 'train' && !p.session && Object.hasOwn(TRAIN, kind) && p.l.train[kind] < trainCap(p.l) && canTrain(p.l.body, kind))
        p.session = { kind, left: REP_TIME * 0.85 }; // a little slack for network jitter
    }
    else if (m.t === 'catch' && this.phase === 'city' && !this.paused()) { if (this.catch(p, i, m.kind)) this.sync(); }
    else if (m.t === 'mend' && this.phase === 'city' && !this.paused()) { if (this.mend(p, i, String(m.part))) this.sync(); }
    else if (m.t === 'merge' && this.phase === 'city' && !this.paused()) { if (this.merge(p, i, String(m.kind), m.side === 'armR' ? 'R' : 'L')) this.sync(); }
    else if (m.t === 'equip' && this.phase === 'city') { if (this.equip(p, m.index | 0, m.side === 'R' ? 'R' : 'L')) this.sync(); }
    else if (m.t === 'unequip' && this.phase === 'city') { if (this.unequip(p, String(m.slot))) this.sync(); }
    else if (m.t === 'handswap' && this.phase === 'city') { if (this.swapHands(p)) this.sync(); }
    else if (m.t === 'drag' && this.phase === 'city') { if (this.drag(p, String(m.from), String(m.to))) this.sync(); }
    else if (m.t === 'upgrade' && this.phase === 'city') { if (this.upgrade(i, String(m.where))) this.sync(); }
    else if (m.t === 'bow') this.fight?.toggleBow(i);
    else if (m.t === 'godquest') { if (this.fight && this.godStep(p, i, String(m.a))) this.sync(); }
    else if (m.t === 'knight') { if (this.fight && this.challenge(p, i)) this.sync(); }
    else if (m.t === 'spin') { if (this.fight && this.spin(p, i)) this.sync(); }
    else if (m.t === 'devil') { if (this.phase === 'arena' && !this.paused() && this.fight.deal(i, !!m.yes)) this.sync(); }
    else if (m.t === 'beam') { if (this.phase === 'arena' && !this.paused()) { this.fight.headBeam(i); this.sync(); } }
    else if (m.t === 'buy' && this.phase === 'city') { if (this.buy(i, String(m.shop), String(m.item), m.side === 'armL' || m.side === 'legL' ? 'L' : 'R')) this.sync(); }
    else if (m.t === 'sell' && this.phase === 'city') { if (this.sell(i, String(m.item), m.side === 'armL' || m.side === 'legL' ? 'L' : 'R')) this.sync(); }
    else if (m.t === 'rematch' && this.phase === 'over') { this.champion = null; this.bosses = [null, null]; this.quest = newQuest(); this.god = newGodQuest(); this.knight = newKnight(); for (const q of this.players) q.l = fresh(); this.city(); }
  }

  battleMessage(i, m) {
    const b = this.battle(i); if (!b) return;
    const [fight, k] = b;
    if (m.t === 'dash') fight.dash(k, m.dir);
    else if (m.t === 'hotbar') { fight.hotbar(k, m.n | 0); this.sync(); }
    else if (m.t === 'summon') fight.summon(k);
    else if (m.t === 'kick') fight.kick(k);
    else if (m.t === 'getup') fight.getUp(k);
    else if (m.t === 'roots') fight.castRoots(k);
    else if (m.t === 'drink') { fight.drink(k); this.sync(); }
  }

  // The server counts the swings: one per MINE_TIME, only inside the cave and only with an arm.
  mine(p, i, level, id) {
    if (!Number.isInteger(level) || !CAVE_LEVELS[level]) return;
    const rock = p.cave?.[level].find(o => o.id === id);
    if (this.fight.f[i].inside !== 'cave' || !rock || !(p.l.body.armL || p.l.body.armR)) return;
    if (this.tick - p.mineTick < MINE_TIME * 60 * 0.85) return;
    p.mineTick = this.tick;
    const broke = --rock.hp <= 0;
    if (broke) { p.cave[level].splice(p.cave[level].indexOf(rock), 1); p.l.ores[rock.kind]++; this.sync(); }
    this.send(p, { t: 'cave', levels: p.cave });
    if (broke) this.ambush(p, i, AMBUSH.cave, level < 2 ? 0 : level < 4 ? 1 : 2);
  }

  sellOre(i, kind, all) {
    const p = this.players[i].l, shop = SHOPS.find(s => s.id === 'sell');
    if (!Object.hasOwn(ORES, kind) || !p.ores[kind] || Math.abs(this.fight.f[i].root.getPosition().x * 50 - shop.x) > 125) return false;
    const n = all ? p.ores[kind] : 1;
    p.ores[kind] -= n; p.money += n * ORES[kind].price; return true;
  }

  buy(i, shop, item, side) {
    const p = this.players[i].l, def = SHOPS.find(s => s.id === shop), f = this.fight.f[i];
    if (!def || Math.abs(f.root.getPosition().x * 50 - def.x) > 110) return false; // must be standing at the shop
    const pay = price => p.money >= price && ((p.money -= price), true);
    const own = (o, k) => Object.hasOwn(o, k);
    const arm = 'arm' + side, leg = 'leg' + side;
    if (own(STOCK, shop)) {
      if (!Object.values(STOCK[shop]).flat().includes(item)) return false;
      if (item === 'bow') { if (p.bow || p.pocket?.kind === 'bow' || !pay(BOW.price)) return false; p.bowLv = 0; p.bow = true; p.arrows += BOW.arrows; }
      else if (item === 'arrows') { if (!pay(ARROWS.price)) return false; p.arrows += ARROWS.count; }
      else if (own(POTIONS, item)) { if (!pay(POTIONS[item].price)) return false; if (item === 'mana') p.mana += 10; else p.potions[item]++; }
      else if (own(ARMOR, item)) { if (!this.buyArmor(p, item)) return false; } else {
        const w = WEAPONS[item], old = p.weapons[arm];
        if (this.unfit(p, item, side) || (old?.dur > 0 && p.backpack.length >= BACKPACK) || !pay(w.price)) return false;
        this.stash(p, 'weapon', old);
        p.weapons[arm] = { type: item, dur: w.durability }; if (w.magic) p.mana += 12;
      }
    } else if (shop === 'train') {
      return false; // training is free and goes through the 'train' message
    } else {
      return false;
    }
    this.fight = this.rebuildCity(); return true;
  }
  // Sell back at half price, less for worn items.
  sell(i, item, side) {
    const p = this.players[i].l, f = this.fight.f[i], x = f.root.getPosition().x * 50;
    const near = SHOPS.find(s => Object.hasOwn(STOCK, s.id) && Math.abs(x - s.x) <= 125 && Object.values(STOCK[s.id]).flat().includes(item));
    if (!near) return false;
    if (ARMOR[item]?.sided) { if (!this.sellPair(p, item)) return false; }
    else if (item === 'bow') { if (!p.bow) return false; p.bow = false; p.money += Math.floor(BOW.price / 2); }
    else if (p.weapons['arm' + side]?.type === item) {
      const w = p.weapons['arm' + side]; p.money += Math.floor(WEAPONS[item].price / 2 * w.dur / maxDur(item, w.lv)); p.weapons['arm' + side] = null;
    } else {
      const key = Object.hasOwn(ARMOR, item) && ARMOR_KEY(item, side);
      const a = key && p.armor[key]; if (!a || a.type !== item) return false;
      p.money += Math.floor(ARMOR[item].price / 2 * a.dur / ARMOR[item].durability); delete p.armor[key];
    }
    this.fight = this.rebuildCity(); return true;
  }
  rebuildCity() { // apply new gear immediately, keeping positions
    const old = this.fight, next = new Fight(this.players.map(p => p.l), { combat: false });
    next.f.forEach((f, i) => { next.moveTo(f, old.f[i].root.getPosition()); f.keys = old.f[i].keys; f.aim = old.f[i].aim; f.inside = old.f[i].inside; f.job = old.f[i].job; if (f.arms[old.f[i].active]) f.active = old.f[i].active; if (old.f[i].bow && f.l.bow) next.setBow(f, true); });
    return next;
  }

  update() {
    if (this.players.length && this.players.every(p => !p.ws && Date.now() - p.gone > 30000)) { clearInterval(this.loop); return this.onEmpty(); }
    if (this.phase === 'lobby') return;
    // forfeit after 30 s without reconnecting
    const gone = this.players.findIndex(p => !p.ws && Date.now() - p.gone > 30000);
    if (gone >= 0 && this.phase !== 'over') { this.champion = 1 - gone; this.phase = 'over'; this.sync(); }
    if (this.paused() || this.phase === 'over') return;
    const dt = 1 / 60; this.tick++;
    this.players.forEach((p, i) => { // silent for 0.7 s: stop, don't walk into the wall until the connection comes back
      if (p.heard == null || this.tick - p.heard < 42) return;
      p.heard = null;
      const f = this.bosses[i] ? this.bosses[i].f[0] : this.fight.f[i];
      if (f) { f.keys = {}; f.fire = false; }
    });
    if (this.phase === 'result') { this.fight.step(); if ((this.timer -= dt) <= 0) this.city(); }
    else {
      this.players.forEach((p, i) => { if (p.job) { const f = this.fight.f[i]; f.keys = {}; f.fire = false; } });
      this.fight.step();
      if (this.phase === 'city') {
        this.players.forEach((p, i) => {
          if (p.job?.left !== undefined && (p.job.left -= dt) <= 0) this.payday(p, i);
        });
        this.players.forEach((p, i) => {
          if (!p.session) return;
          if (this.fight.f[i].inside !== 'train') p.session = null; // walked out mid-rep
          else if ((p.session.left -= dt) <= 0) {
            const k = p.session.kind; p.session = null; // only a finished rep counts
            if (++p.l.reps[k] >= repsFor(p.l.train[k])) {
              p.l.reps[k] = 0; p.l.train[k]++; p.l.vigor = p.l.train.abs * 20;
              this.fight = this.rebuildCity();
            }
            this.sync();
          }
        });
        const away = this.boss; // during boss fights the town clock runs at a quarter speed
        this.bosses.forEach((boss, i) => {
          if (!boss) return;
          boss.step();
          if (this.tick % 2 === 0 || boss.events.length || boss.over)
            this.stream(this.players[i], { t: 'boss', kind: fightKind(boss), ...boss.state() }, boss.events.splice(0));
          if (boss.over) this.endBoss(i);
        });
        this.timer -= away ? dt * 0.25 : dt;
        if (this.timer <= 0) { this.horn(); return this.arena(); } }
      else { const w = this.fight.winner(); if (w !== null) return this.end(w); }
    }
    const ev = this.fight.events.splice(0);
    if (this.tick % 2 === 0 || ev.length) { const snap = { t: 'snap', f: this.fight.snapshot(), sw: this.fight.shockList(), db: this.fight.debrisList(), sk: this.fight.minionList(), ar: this.fight.arrows.map(a => [Math.round(a.x * 50), Math.round(a.y * 50 + a.z), Math.atan2(a.vy, a.vx), a.magic ? 1 : a.leaf ? 2 : a.bullet ? 3 : 0]), rt: this.fight.roots.length ? this.fight.roots.map(r => [Math.round(r.x), Math.round(r.z), r.dir]) : undefined };
      for (const p of this.players) this.stream(p, snap, ev); }
    if (this.tick % 30 === 0 || ev.some(e => e.s !== 'drink')) this.sync();
  }
}
