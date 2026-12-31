// All tunable game content. Add weapons, armor or body parts here.
export const WORLD = { w: 960, h: 540, ground: 470, scale: 50 }; // scale = pixels per physics metre

export const WEAPONS = {
  staff1: { name: 'Frost staff',   weight: 1.6, damage: 7,  durability: 90,  speed: 12, strength: 9, length: 0.8, width: 0.12, price: 110, material: 'wood', magic: 11, grip: 1.0 },
  staff2: { name: 'Ice staff',     weight: 1.7, damage: 8,  durability: 100, speed: 12, strength: 10, length: 0.8, width: 0.12, price: 160, material: 'wood', magic: 16, grip: 1.0 },
  staff3: { name: 'Blizzard staff', weight: 1.8, damage: 9, durability: 120, speed: 12, strength: 10, length: 0.85, width: 0.12, price: 220, material: 'wood', magic: 22, grip: 1.0 },
  fist:   { name: 'Fist',   weight: 0.6, damage: 8,  durability: 9999, speed: 15, strength: 0,  length: 0,    width: 0,    price: 0,   material: 'flesh' },
  sword:  { name: 'Sword',  weight: 1.5, damage: 16, durability: 120,  speed: 14, strength: 10,  length: 1.1,  width: 0.14, price: 70,  grip: 1.0, material: 'metal' },
  axe:    { name: 'Axe',    weight: 2.6, damage: 22, durability: 110,  speed: 11, strength: 13, length: 0.95, width: 0.16, price: 90,  grip: 1.0, material: 'metal' },
  axe_blue:  { name: 'Blue axe',  weight: 2.2, damage: 25, durability: 130, speed: 12, strength: 13, length: 0.95, width: 0.16, price: 140, grip: 1.0, material: 'metal' },
  axe_skull: { name: 'Skull axe', weight: 3.4, damage: 31, durability: 140, speed: 10, strength: 16, length: 0.95, width: 0.16, price: 190, grip: 1.0, material: 'metal' },
  hammer: { name: 'Hammer', weight: 4.0, damage: 29, durability: 150,  speed: 9,  strength: 17, length: 1.0,  width: 0.16, price: 120, grip: 1.0, material: 'metal' },
  spear:  { name: 'Spear',  weight: 1.8, damage: 15, durability: 80,   speed: 12, strength: 10,  length: 1.7,  width: 0.10, price: 80,  grip: 0.25, material: 'wood' },
  goblin_blade: { name: 'Goblin blade', weight: 1.2, damage: 19, durability: 300, speed: 15, strength: 10, length: 1.0, width: 0.14, price: 0, grip: 1.0, material: 'metal' }, // quest reward, not sold
  lance:  { name: "Knight's lance", weight: 3.0, damage: 24, durability: 260, speed: 11, strength: 12, length: 2.0, width: 0.12, price: 0, grip: 0.25, material: 'metal' }, // beat the knight
  gold_spear: { name: 'Golden spear', weight: 2.0, damage: 34, durability: 90, speed: 12, strength: 10, length: 1.7, width: 0.10, price: 0, grip: 0.25, material: 'metal' }, // from the shrine
  ak47:   { name: 'AK-47',  weight: 2.0, damage: 10, durability: 9999, speed: 16, strength: 0, length: 0.75, width: 0.14, price: 0, grip: 0, material: 'metal', auto: { every: 0.1, damage: 11 } }, // god panel only
  shield: { name: 'Shield', weight: 2.5, damage: 6,  durability: 160,  speed: 10, strength: 10, length: 0.2,  width: 1.0,  price: 60,  grip: 0, material: 'wood' },
};

// Bow is two-handed and has its own slot (F switches to it).
export const BOW = { name: 'Bow (two hands)', price: 90, arrows: 10, minDamage: 8, maxDamage: 26, drawTime: 0.9 };
export const ARROWS = { name: '10 arrows', price: 25, count: 10 };

// slot = what it replaces. parts = body parts it protects.
const LEGS = ['legL', 'legR'];
export const ARMOR = {
  helm_knight:    { name: 'Knight helmet',  slot: 'helmet', parts: ['head'], absorb: 0.55, durability: 70,  price: 80, icon: 'helm_knight' },
  helm_horned:    { name: 'Horned helmet',  slot: 'helmet', parts: ['head'], absorb: 0.7,  durability: 110, price: 140, icon: 'helm_horned' },
  helm_wizard:    { name: 'Wizard hat',     slot: 'helmet', parts: ['head'], absorb: 0.2,  durability: 40,  price: 80, icon: 'helm_wizard', magicBoost: 1.3 },
  leather_chest:  { name: 'Leather tunic',  slot: 'chest',  parts: ['torso'], absorb: 0.3,  durability: 70,  price: 60,  icon: 'leather_vest' },
  gem_chest:      { name: 'Gem armor',      slot: 'chest',  parts: ['torso'], absorb: 0.5,  durability: 110, price: 120, icon: 'gem_chest' },
  diamond_chest:  { name: 'Diamond armor',  slot: 'chest',  parts: ['torso'], absorb: 0.65, durability: 160, price: 200, icon: 'diamond_chest', ore: 3 },
  leather_greaves:{ name: 'Leather greaves',  slot: 'greaves', parts: LEGS, absorb: 0.2,  durability: 60,  price: 40,  icon: 'leather_shinL' },
  gem_greaves:    { name: 'Gem greaves',    slot: 'greaves', parts: LEGS, absorb: 0.35, durability: 90,  price: 80,  icon: 'gem_legL' },
  diamond_greaves:{ name: 'Diamond legs',   slot: 'greaves', parts: LEGS, absorb: 0.45, durability: 130, price: 130, icon: 'diamond_legL', ore: 2 },
  leather_boots:  { name: 'Leather boots',  slot: 'boots', parts: LEGS, absorb: 0.1,  durability: 50,  price: 25, icon: 'leather_bootL' },
  gem_boots:      { name: 'Gem boots',      slot: 'boots', parts: LEGS, absorb: 0.15, durability: 80,  price: 50, icon: 'gem_bootL' },
  diamond_boots:  { name: 'Diamond boots',  slot: 'boots', parts: LEGS, absorb: 0.2,  durability: 110, price: 80, icon: 'diamond_bootL', ore: 1 },
  leather_shoulders: { name: 'Leather shoulder', slot: 'bracers', parts: ['armL', 'armR'], absorb: 0.2,  durability: 50, price: 25, icon: 'leather_sleeveL', sided: true },
  gem_shoulders:     { name: 'Gem shoulder',     slot: 'bracers', parts: ['armL', 'armR'], absorb: 0.35, durability: 70, price: 45, icon: 'gem_shoulderL', sided: true },
  diamond_shoulders: { name: 'Diamond shoulder', slot: 'bracers', parts: ['armL', 'armR'], absorb: 0.45, durability: 90, price: 70, icon: 'diamond_shoulderL', sided: true, ore: 1 },
};
export const ARMOR_KEY = (id, side) => ARMOR[id].slot + (ARMOR[id].sided ? side : '');

export const PARTS = ['head', 'torso', 'armL', 'armR', 'legL', 'legR'];
export const PART_NAMES = { head: 'Head', torso: 'Torso', armL: 'Left arm', armR: 'Right arm', legL: 'Left leg', legR: 'Right leg' };

// Body part variants. "sprite" points at public/assets/<sprite>.png
export const BODY = {
  arm:   { flesh: { name: 'Arm', hp: 60, str: 10, price: 60, sprite: null },
           muscle: { name: 'Muscle arm', hp: 75, str: 15, price: 130, sprite: 'arm_muscle' },
           iron: { name: 'Iron arm', hp: 110, str: 13, price: 160, sprite: 'arm_toned', tint: '#8b93a8' },
           rot: { name: 'Root arm', hp: 60, str: 10, price: 0, sprite: 'rot_arm' } },  // made by the witch
  leg:   { flesh: { name: 'Leg', hp: 60, str: 10, price: 60, sprite: null },
           muscle: { name: 'Muscle leg', hp: 80, str: 14, price: 120, sprite: 'leg_muscle' },
           iron: { name: 'Iron leg', hp: 115, str: 11, price: 140, sprite: null, tint: '#8b93a8' },
           horse: { name: 'Horse legs', hp: 100, str: 12, price: 0, sprite: null } },
  torso: { flesh: { name: 'Torso', hp: 120, str: 10, price: 0, sprite: 'torso' },
           muscle: { name: 'Muscle torso', hp: 160, str: 14, price: 150, sprite: 'torso_muscle' } },
  head:  { flesh: { name: 'Head', hp: 60, str: 10, price: 0, sprite: 'head' } },
};
export const kindOf = p => p.startsWith('arm') ? 'arm' : p.startsWith('leg') ? 'leg' : p;

// The town is wider than the screen; the camera follows you.
export const CITY = { w: 4200, start: 1550 };
// bx = building centre, x = its door, scale = screen pixels per art pixel
export const SHOPS = [
  { id: 'smith', name: 'Blacksmith', bx: 480,  x: 604,  scale: 4.5, sprite: 'forge', inside: { sprite: 'smith_in', frames: 21, ms: 300, y: 0, wall: '#272736' },     talk: 300 },
  { id: 'alch',  name: 'Alchemist',  bx: 1180, x: 1092, scale: 4,   sprite: 'wizard', inside: { sprite: 'wizard_in', frames: 33, ms: 300, y: 0, wall: '#43434f', ownDoor: true }, talk: 390 },
  { id: 'witch', name: 'Witch',      bx: 1580, x: 1580, scale: 3.6, sprite: 'witch_house', inside: { sprite: 'witch_in', frames: 1, ms: 1000, y: 0, wall: '#43434f' }, talk: 390 },
  { id: 'train', name: 'Training',   bx: 2020, x: 2081, scale: 5.5, sprite: 'house', inside: { sprite: 'gym_in', frames: 20, ms: 200, y: -20, wall: '#322947' },     talk: 420 },
  { id: 'upgrade', name: 'Upgrades', bx: 2450, x: 2450, scale: 3.1, sprite: 'upgrade_store', panel: true, talk: 0 }, // E opens it at the door
  { id: 'sell',  name: 'Sell Shop',  bx: 3320, x: 3325, scale: 3.6, sprite: 'sellshop',                  talk: 300 },
  { id: 'cave',  name: 'Cave',       bx: 4003, x: 4105, scale: 3.75, sprite: 'cave',                      talk: 0 },
  { id: 'deep',  name: 'Infinity cave', bx: 9700, x: 9771, scale: 2.6, sprite: 'cave', talk: 0, alley: true },
];
// Mining. "hits" = pickaxe swings needed to break the ore, "price" = what the Sell Shop pays.
export const ORES = {
  green:  { name: 'Green ore', price: 5,  hits: 3 },
  yellow: { name: 'Gold ore',  price: 9,  hits: 3 },
  red:    { name: 'Red ore',   price: 14, hits: 4 },
  pink:   { name: 'Pink ore',  price: 20, hits: 5 },
  blue:   { name: 'Blue ore',  price: 22, hits: 5 },
};
export const noOres = () => Object.fromEntries(Object.keys(ORES).map(k => [k, 0]));
export const MINE_TIME = 0.4; // seconds per swing
// The cave goes straight down: level 0 is by the entrance, the deeper the level the better the ores.
export const CAVE_LEVELS = [
  { name: 'Upper cave',   count: 11, sure: [],               chance: { green: 75, yellow: 25 } },
  { name: 'Old tunnels',  count: 11, sure: [],               chance: { green: 35, yellow: 45, red: 20 } },
  { name: 'Red depths',   count: 11, sure: ['blue'],         chance: { yellow: 30, red: 55, pink: 10, blue: 5 } },
  { name: 'Crystal hall', count: 11, sure: ['blue', 'blue'], chance: { yellow: 10, red: 40, pink: 35, blue: 15 } },
  { name: 'The abyss',    count: 12, sure: ['blue', 'blue', 'blue'], chance: { red: 25, pink: 50, blue: 25 } },
];
// Cave layout in pixels. Floor of level i is at top + i * gap; ladders swap sides on every level.
export const CAVE = { top: 300, gap: 250, open: 200, ladderX: i => (i === 2 ? 640 : i % 2 ? 70 : 890) };
// Free training. You click out every repetition; enough reps = a new level and a new body shape.
export const REP_TIME = 0.6;        // seconds one repetition takes
export const REPS = [8, 12];        // reps needed for level 1, then level 2
// The old master lifts the limit: after his first lesson you can go on for ever.
export const trainCap = l => l.focus ? Infinity : REPS.length;
export const repsFor = lv => REPS[lv] ?? REPS.at(-1) + 4 * (lv - REPS.length + 1);
export const maxedOut = l => Object.keys(TRAIN).every(k => l.train[k] >= REPS.length);
export const TRAIN = {
  abs:   { name: 'Sit-ups',            gain: 'abs, +20 health' },
  chest: { name: 'Push-ups',           gain: 'chest, +1 strength in both arms' },
  armL:  { name: 'Dumbbell, left arm', gain: '+2 left arm strength, +15 health' },
  armR:  { name: 'Dumbbell, right arm', gain: '+2 right arm strength, +15 health' },
  legs:  { name: 'Deadlift',           gain: 'legs, +2 leg strength, +15 health' },
};
export const untrained = () => Object.fromEntries(Object.keys(TRAIN).map(k => [k, 0]));
// You need the limbs for the exercise (body = which body parts the player still has).
export const canTrain = (body, kind) => kind === 'abs' ? true : kind === 'chest' ? !!(body.armL || body.armR)
  : kind === 'legs' ? !!(body.legL || body.legR) : !!body[kind];
export const MEND_PRICE = 60; // the wizard grows back one lost arm or leg
export const LIMBS = ['armL', 'armR', 'legL', 'legR'];
export const POTIONS = {
  heal:  { name: 'Healing potion', price: 45, icon: 'pot_heal',  info: 'press Q in arena' },
  rage:  { name: 'Strength potion', price: 40, icon: 'pot_rage', info: 'next fight: stronger' },
  speed: { name: 'Speed potion',   price: 35, icon: 'pot_speed', info: 'next fight: faster' },
  mana:  { name: 'Mana potion',    price: 30, icon: 'pot_mana',  info: '+10 staff charges' },
};
// What each shop sells (training has its own list; the alchemist can also heal lost limbs).
export const STOCK = {
  smith: { Weapons: ['sword', 'axe', 'axe_blue', 'axe_skull', 'hammer', 'spear', 'shield', 'bow', 'arrows'],
           Armor: ['leather_chest', 'leather_shoulders', 'leather_greaves', 'leather_boots', 'gem_chest', 'gem_shoulders', 'gem_greaves', 'gem_boots',
             'diamond_chest', 'diamond_shoulders', 'diamond_greaves', 'diamond_boots', 'helm_knight', 'helm_horned'] }, // every piece on its own
  alch:  { Potions: ['heal', 'rage', 'speed', 'mana'], Magic: ['staff1', 'staff2', 'staff3', 'helm_wizard'] },
};
// What the shop charges. Shoulder guards come as a pair (like boots and leg guards, which cover both legs).
export const offer = id => { const a = ARMOR[id], n = a.sided ? 2 : 1; return { price: a.price * n, ore: a.ore || 0, n }; };
// ---- weapon upgrades (the upgrade shop). Each level: more damage and more durability. ----
export const UPGRADE = { max: 3, damage: 0.15, durability: 0.2 };
export const upBoost = lv => 1 + UPGRADE.damage * (lv || 0);
export const maxDur = (type, lv) => Math.round(WEAPONS[type].durability * (1 + UPGRADE.durability * (lv || 0)));
export const upgradePrice = (type, lv) => 30 + 30 * (lv || 0) + Math.round((type === 'bow' ? BOW.price : WEAPONS[type].price) / 5);
export const lvName = (name, lv) => lv ? `${name} +${lv}` : name;
// ---- jobs in Tavern Lane. Dishes: wait. Pigs: cook their meal from the book. Toilet: scrub it by hand. ----
export const JOBS = {
  dishes: { name: 'Wash dishes',   x: 8010, time: 15, pay: 25, inside: 'tavern' },
  pigs:   { name: 'Feed the pigs', x: 8480, pay: 30 },
  toilet: { name: 'Clean the toilet', x: 8880, pay: 35, inside: 'toilet' },
};
export const INGREDIENTS = { potato: 'Potato', carrot: 'Carrot', corn: 'Corn', apple: 'Apple', bread: 'Old bread', water: 'Water' };
export const RECIPES = [ // drop the things in the pot in exactly this order
  { name: 'Swine stew',      steps: ['water', 'potato', 'potato', 'carrot', 'corn'] },
  { name: 'Orchard mash',    steps: ['apple', 'apple', 'bread', 'water', 'carrot'] },
  { name: "Farmer's slop",   steps: ['bread', 'corn', 'corn', 'water', 'potato', 'apple'] },
  { name: 'Golden porridge', steps: ['water', 'corn', 'bread', 'corn', 'apple', 'carrot'] },
];
export const SCRUB = { spots: 14, perSoap: 5 }; // dirty spots on the toilet; one bit of soap cleans this many
export const GOD_CODE = 'kirolo';
export const RULES = { prep: 180, winsNeeded: 3, maxFights: 5, startMoney: 160, income: 120, winBonus: 60, baseHp: 200, suddenDeath: 90 };

// ---- weight (kg). Heavier = slower, lower jump, and harder pushes. All numbers are easy to change here. ----
export const WEIGHT = {
  body: 70,
  muscle: { abs: 2, chest: 3, armL: 2, armR: 2, legs: 4 },   // per training level
  part: { arm: { muscle: 5, iron: 9 }, leg: { muscle: 5, iron: 9, horse: 15 } }, // bought limbs are heavier
  lost: { arm: 6, leg: 10 },
  weaponPerUnit: 3,  // weapon 'weight' x this = kg
  bow: 5,
  armor: { helm_knight: 5, helm_horned: 6, helm_wizard: 1, leather_chest: 5, gem_chest: 10, diamond_chest: 14,
    leather_greaves: 4, gem_greaves: 7, diamond_greaves: 10, leather_boots: 2, gem_boots: 3, diamond_boots: 4,
    leather_shoulders: 1.5, gem_shoulders: 2.5, diamond_shoulders: 3 },
};
export const itemWeight = id => WEIGHT.armor[id] ?? (id === 'bow' ? WEIGHT.bow : WEAPONS[id] && id !== 'fist' ? WEAPONS[id].weight * WEIGHT.weaponPerUnit : 0);
// Total weight right now: lost limbs, broken armor and dropped weapons no longer count.
export function weightOf(l) {
  let kg = WEIGHT.body;
  for (const [k, per] of Object.entries(WEIGHT.muscle)) {
    const part = k === 'armL' || k === 'armR' ? k : k === 'legs' ? null : 'torso';
    const flesh = part ? l.body[part] === 'flesh' : l.body.legL === 'flesh' || l.body.legR === 'flesh';
    if (flesh) kg += per * Math.min(REPS.length, l.train[k] || 0); // the master's muscle weighs nothing more
  }
  for (const p of ['armL', 'armR', 'legL', 'legR']) {
    const kind = p.slice(0, 3);
    if (!l.body[p]) kg -= WEIGHT.lost[kind]; else kg += WEIGHT.part[kind][l.body[p]] || 0;
  }
  // whatever was on a lost limb weighs nothing any more
  for (const side of ['armL', 'armR']) { const w = l.weapons[side]; if (w && w.dur > 0 && l.body[side]) kg += itemWeight(w.type); }
  if (l.bow && l.body.armL && l.body.armR) kg += WEIGHT.bow;
  const legs = (l.body.legL ? 1 : 0) + (l.body.legR ? 1 : 0);
  for (const [slot, a] of Object.entries(l.armor)) {
    if (!a || a.dur <= 0) continue;
    if (slot.startsWith('bracers') && !l.body['arm' + slot.slice(-1)]) continue;
    kg += itemWeight(a.type) * (slot === 'greaves' || slot === 'boots' ? legs / 2 : 1);
  }
  const p = l.pocket; // the free slot
  if (p) kg += p.kind === 'potion' ? 0.5 : p.kind === 'ore' ? 1 : p.kind === 'bow' ? WEIGHT.bow : p.type && p.kind !== 'relic' ? itemWeight(p.type) : 0;
  return Math.round(kg);
}
export const speedFactor = kg => Math.max(0.65, Math.min(1.08, 1 - (kg - WEIGHT.body) * 0.005));
export const KICK = { time: 0.35, hitAt: 0.14, cooldown: 0.9, reach: 1.6, damage: 7 };
export const GETUP = { minTime: 1, presses: 8, decay: 0.12 }; // knocked down: mash Space
// Arena depth: W/S walk towards the back wall or the front. z is in pixels; attacks only land within "reach".
export const LANE = { min: -30, max: 60, reach: 28, speed: 0.55 };

// ---- the witch and her creatures ----
export const WITCH = { price: 90 };
export const HORSE = { speed: 1.6, health: 60, height: 1.3 };          // centaur: faster, tougher, taller, no leg armor
export const ROT = { strength: 0.9, leafDamage: 8, leafEvery: 0.7,     // root arm: a bit weaker, but shoots leaves
  hold: 2, wait: 10, speed: 520, range: 620 };                          // R: roots crawl over and hold the rival
export const isCentaur = l => l.body.legL === 'horse' || l.body.legR === 'horse';
export const rootArm = l => l.body.armL === 'rot' ? 'armL' : l.body.armR === 'rot' ? 'armR' : null;
export const BACKPACK = 8; // spare weapons and armor you can carry
// The wild horse trots up and down the street; server and client work out the same spot from the time in town.
export const horseAt = (t, i) => 3000 + 550 * Math.sin(t * 0.22 + i * Math.PI);
export const horseSpeed = (t, i) => 550 * 0.22 * Math.cos(t * 0.22 + i * Math.PI); // px per second

// ---- dash (V or double-tap A / D) ----
export const DASH = { speed: 13, time: 0.18, cooldown: 1.1 };

// ---- the goblins' quest: find the right crystal, open the door on the third floor of the cave, kill the troll ----
export const GOBLINS = { x: 2720 };                       // where they stand in town
// The Old Street: a second street behind the archway between Training and the Sell Shop.
// It sits further along the same world, so walking, jumping and seeing your rival work as in town.
export const STREET = { arch: 2980, x0: 5200, w: 1920, spots: [5520, 5740, 5960, 6200, 6440, 6660, 6900] };
export const STREET_EXIT = STREET.x0 + 110;
export const DOOR = { level: 2, x: 895 };                 // third floor, on the right
export const CRYSTAL_CLOUDS = [2, 3, 6];                  // only the one with most magic clouds opens the door
export const TROLL = { hp: 420, timeLimit: 180, smash: 45, rock: 14, wave: 35, leap: 50, tell: 1.1, stun: 2.4 };
export const SKELETON = { count: 2, hp: 45, damage: 7, every: 1.1, speed: 2.8 };

// ---- the fallen god: an old man in the Old Street, two golems up in the mountains, and what comes after ----
export const OLD_GOD = { x: 6790 };            // where he sits in the Old Street
export const MOUNTAIN_PATH = { x: 7045 };      // the way up, at the far end of the Old Street
export const GOLEMS = { hp: 260, box: 50, smash: 40, stomp: 30, laser: 18, speed: 34, tell: 1.15, rest: 1.3, punch: 35, fall: 22, step: 5 };
export const GOD = { hp: 620, thunder: 45, dash: 30, wave: 28, stun: 2.2, timeLimit: 300, promised: 2000 };
export const BEAM = { charge: 1.6, fire: 1.2 }; // the god's head: once per head, in the arena

// ---- lifting. A weapon's "strength" is what your arm needs. Muscles come from the gym or from a bought arm. ----
export const LIFT = { margin: 3, struggle: 0.55, cant: 0.3 }; // short by up to "margin" = you struggle, more = you can't lift it
export const armStrength = (l, side) => {
  const b = l.body[side];
  return b ? (l.godStr ?? BODY.arm[b].str + ((l.train[side] || 0) + (l.train.chest || 0) / 2) * 2) * (b === 'rot' ? ROT.strength : 1) * cursed(l) : 0;
};
// ---- health. Training any limb (or abs) raises your maximum. ----
export const LIMB_HEALTH = 15; // per training level of an arm or the legs
export const limbHealth = l => LIMB_HEALTH * ((l.body.armL ? l.train.armL || 0 : 0) + (l.body.armR ? l.train.armR || 0 : 0) + (l.body.legL || l.body.legR ? l.train.legs || 0 : 0));
export const maxHealth = l => l.godHp ?? Math.round((RULES.baseHp + l.vigor + limbHealth(l) + (isCentaur(l) ? HORSE.health : 0)) * cursed(l));
// health of one body part; a huge health from the god panel toughens the parts too
export const partMax = (l, p) => l.body[p] ? Math.round((BODY[kindOf(p)][l.body[p]].hp + (p === 'torso' ? l.vigor : 0)) * Math.max(1, (l.godHp || 0) / RULES.baseHp)) : 0;
export function lifting(strength, type) {
  const need = WEAPONS[type]?.strength || 0;
  return strength >= need ? 'ok' : need - strength <= LIFT.margin ? 'struggle' : 'cant';
}
export const liftSpeed = state => state === 'ok' ? 1 : LIFT[state];
// too heavy to raise: the tip stays pointed down, whatever the mouse says
export const dragged = (angle, facing) => Math.sin(angle) >= 0.5 ? angle : facing > 0 ? Math.PI / 6 : Math.PI * 5 / 6;

// ---- the knight in the Old Street. Win and his lance is yours. ----
export const KNIGHT = { x: 6320, hp: 500, horseHp: 300, timeLimit: 240, change: 2.4, tell: 1.0, stun: 1.8,
  charge: 40, chargeSpeed: 640, stomp: 38, arms: 40, mud: 18, mudTime: 1.15, fire: 34, fireReach: 440, lance: 32, lanceSpeed: 720, fetchSpeed: 150 };
// ---- the god of luck's shrine. Chances are in percent and add up to 100. ----
export const SHRINE = { x: 5630, price: 30, more: 60, less: 10, odds: { heart: 12.5, spear: 12.5, nothing: 25, more: 30, less: 20 } };
// ---- the heart of the devil: stand up again after dying in the arena, then pay for it ----
export const DEVIL = { window: 5, loss: 0.1 };
export const cursed = l => (1 - DEVIL.loss) ** (l.cursed || 0);
export const RAGE = { bonus: 1.3, time: 5 }; // whoever the golden spear hits

// ---- the old master: muscle is not power ----
export const MASTER = { x: 9260, levels: 5, breaths: 5, mana: 6 };   // breaths per lesson, staff charges each lesson gives
export const castTime = l => 0.7 * (1 - 0.12 * (l.focus || 0));       // staff: shorter pause between orbs
export const REGEN = { every: l => 7 - (l.focus || 0), cap: 30 };     // in a fight your mana comes back by itself
export const SHOCK = { level: 4, cooldown: 1.4, damage: 12, range: 380, speed: 620, power: 0.6 }; // arm training level that sends waves
export const shockReady = (l, side) => l.focus > 0 && l.body[side] && l.train[side] >= SHOCK.level;
// ---- the second new street: tavern, pigs, toilet, the old master and the Infinity cave ----
export const ALLEY = { arch: 120, x0: 7600, w: 2300 };
export const ALLEY_EXIT = ALLEY.x0 + 100;
export const WORLD_END = ALLEY.x0 + ALLEY.w;
export const streetOf = x => x >= ALLEY.x0 ? 'alley' : x >= STREET.x0 ? 'old' : 'town';
export const BOUNDS = { town: [0, CITY.w], old: [STREET.x0, STREET.w], alley: [ALLEY.x0, ALLEY.w] };
// ---- monsters that jump out while you mine. Lose and you drop half your ores. ----
export const AMBUSH = { cave: 0.09, deep: 0.1, perDepth: 0.004, max: 0.25 };
// ---- the pig mafia and the things that jump out of the dark. reach and speed are in screen pixels. ----
export const FOE = {
  pig:      { name: 'Pig',          hp: 30,  hw: 26, h: 40,  speed: 120, attack: 'jump',   dmg: 9,  reach: 170, tell: 0.45, rest: 1.2 },
  mafia:    { name: 'Mafia boss',   hp: 220, hw: 46, h: 92,  speed: 70,  attack: 'shoot',  dmg: 8,  tell: 0.8, shoot: 3.4, every: 0.34, sleep: 2.4 },
  goblin:   { name: 'Goblin',       hp: 35,  hw: 20, h: 90,  speed: 135, attack: 'melee',  dmg: 9,  reach: 60,  tell: 0.45, rest: 0.9 },
  orc:      { name: 'Orc',          hp: 85,  hw: 30, h: 112, speed: 70,  attack: 'melee',  dmg: 20, reach: 100, tell: 0.8, rest: 1.2 },
  troll:    { name: 'Cave troll',   hp: 170, hw: 55, h: 165, speed: 55,  attack: 'melee',  dmg: 30, reach: 135, tell: 1.0, rest: 1.5 },
  gobrider: { name: 'Goblin rider', hp: 60,  hw: 42, h: 100, speed: 90,  attack: 'charge', dmg: 15, reach: 340, tell: 0.6, rest: 1.3 },
  orcrider: { name: 'Orc rider',    hp: 115, hw: 46, h: 122, speed: 75,  attack: 'charge', dmg: 22, reach: 340, tell: 0.75, rest: 1.5 },
};
export const PACKS = { // who jumps out, by how deep you are
  mafia: [['mafia', 'pig', 'pig', 'pig']],
  0: [['goblin', 'goblin'], ['gobrider'], ['orc']],
  1: [['orc', 'goblin'], ['gobrider', 'goblin'], ['troll'], ['orc', 'orc']],
  2: [['troll', 'goblin'], ['orcrider', 'goblin'], ['orc', 'orc', 'goblin'], ['orcrider', 'orc']],
};
export const MAFIA_PRIZE = 15;
