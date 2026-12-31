import { WORLD, CITY, REP_TIME, REPS, canTrain, BOW, ARROWS, STOCK, offer, trainCap, repsFor, maxedOut, ALLEY, ALLEY_EXIT, MASTER, BOUNDS, streetOf, ARMOR_KEY, SHOPS, WEAPONS, ARMOR, BODY, PARTS, PART_NAMES, POTIONS, TRAIN, ORES, MINE_TIME, weightOf, itemWeight, LANE, WITCH, ROT, BACKPACK, MEND_PRICE, LIMBS, isCentaur, rootArm, horseAt, horseSpeed, CAVE, CAVE_LEVELS, GOBLINS, DOOR, CRYSTAL_CLOUDS, STREET, STREET_EXIT, OLD_GOD, MOUNTAIN_PATH, armStrength, lifting, liftSpeed, dragged, KNIGHT, SHRINE, cursed, UPGRADE, upBoost, maxDur, upgradePrice, lvName, JOBS, GOD_CODE, partMax, maxHealth } from '/shared/data.js';
import * as J from './jobs.js';
import * as M from './mountain.js';
import * as K from './knight.js';
import * as Q from './quest.js';
import { load, drawScene, drawFighter, drawDebris, drawShot, drawInterior, drawExercise, drawOre, drawCave, CAVE_H, drawButton, art, horse, rot, roots, ritualScene, itemIcon, spriteUrl } from './render.js';
import { url } from './sprites.js';
import { play, unlock, setMood, fanfare, toggleMusic, isMuted } from './audio.js';
import { RITUAL } from './creatures.js';
import * as F from './foes.js';
import * as G from './minigames.js';
import * as D from './deepcave.js';

const $ = id => document.getElementById(id);
const canvas = $('c'), ctx = canvas.getContext('2d');
let ws, you = 0, code = '', state = null, snaps = [], fx = [], shop = null, retry;
let fire = false, cam = 0;
const keys = {}, mouse = { x: 600, y: 300 };
const send = m => ws?.readyState === 1 && ws.send(JSON.stringify(m));
const DELAY = 80; // interpolation delay in ms
// Pictures are placed by the server's clock, so ones that arrive in a bunch still play back evenly.
let offset = null;
function stamp(k) {
  const d = performance.now() - k * 1000 / 60;
  if (offset === null || Math.abs(d - offset) > 400) offset = d; else offset += (d - offset) * (d < offset ? 0.5 : 0.02);
  return k * 1000 / 60 + offset;
}

function connect(join) {
  unlock(); clearTimeout(retry);
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = () => send({ t: 'join', code: join, token: sessionStorage.getItem('token-' + join) });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'joined') { you = m.you; code = m.code; sessionStorage.setItem('token-' + code, m.token); sessionStorage.setItem('room', code);
      $('menu').innerHTML = `<h2>Room ${code}</h2><p>Send this code (or this page's link) to your rival.</p><p>Waiting for player 2…</p>`;
      history.replaceState(null, '', '?room=' + code); }
    else if (m.t === 'error') { $('msg').textContent = m.msg; code = ''; ws.onclose = null; ws.close(); }
    else if (m.t === 'state') { announce(m); if (state?.phase !== m.phase) { snaps = []; shop = null; door = null; training = null; ritual = null; bag = false; boss = null; dialog = null; if (m.phase !== 'city') searched.clear(); drops = []; stains.getContext('2d').clearRect(0, 0, WORLD.w, WORLD.h); } const job = m.players[you]?.job; if (job && job.n !== state?.players[you]?.job?.n) { jobStart = performance.now(); shop = null; bag = false; mini = {}; }
      state = m; setMood(m.phase === 'city' || m.phase === 'lobby' ? 'town' : 'battle'); if (m.phase === 'city') townStart = performance.now() - m.age * 1000; ui(); }
    else if (m.t === 'cave') cave = m.levels;
    else if (m.t === 'deep') deep = D.newDeep(m);
    else if (m.t === 'rock') { if (deep) D.hitRock(deep, m); }
    else if (m.t === 'paid') { toast = { text: `${JOBS[m.id].name}: done! +${JOBS[m.id].pay} gold`, at: performance.now() }; play('coin'); }
    else if (m.t === 'spin') { spin = { result: m.result, at: performance.now() }; play('cast'); setTimeout(() => play(m.result === 'nothing' ? 'wood' : 'metal'), K.SPIN.roll); }
    else if (m.t === 'boss') {
      const first = !boss;
      if (first) { boss = { snaps: [], l: m.l, kind: m.kind }; dialog = null; flying = null; told = false; for (const k in keys) keys[k] = false; shop = null; bag = false; drops = []; stains.getContext('2d').clearRect(0, 0, WORLD.w, WORLD.h); }
      if (m.l) boss.l = m.l;
      boss.snaps.push({ ...m, at: stamp(m.k) }); if (boss.snaps.length > 20) boss.snaps.shift();
      if (first) { boss.since = performance.now(); ui(); if (m.kind === 'pig') { mini = {}; toast = { text: 'The pigs hate it! Here comes the mafia.', at: performance.now() }; } }
      for (const e of m.ev) { play(e.s); if (e.s === 'quake') quake = performance.now(); if (e.d) fx.push({ ...e, at: performance.now() }); if (e.blood) bleed(e.x, e.y, 4 + e.d / 3, 4, 0); }
    }
    else if (m.t === 'bossend') {
      boss = null; shop = null; for (const k in keys) keys[k] = false;
      if (!m.back) { door = null; leaving = performance.now(); } // after an ambush you stand where you were mining
      dialog = null;
      const text = m.horn ? 'The arena horn! Your fight is broken off. Nothing is lost.' : m.kind === 'pig' ? (m.won ? 'The mafia is beaten: +15 gold from their wallets.' : 'The pig mafia threw you out. Cook it right next time!')
        : m.kind === 'ambush' ? (m.won ? 'They are gone. Back to work.' : `They knocked you out and took ${m.lostOres} of your ores.`) : m.kind === 'knight' ? (m.won ? "The knight's lance is yours! Press I to see it." : 'The knight threw you down. Challenge him again any time.')
        : m.kind === 'troll' ? (m.won ? 'You have the troll head! Take it to the goblins.' : 'The troll threw you out. The door stays open: try again.')
        : m.won ? "You have the god's head! Press T in the arena. Once." : m.left ? 'You walked away with nothing.' : m.god ? 'The god threw you down. He waits in the mountains: take the path.' : 'You were beaten. The path stays open: try again.';
      toast = { text, at: performance.now() };
    }
    else if (m.t === 'snap') {
      snaps.push({ at: stamp(m.k), sw: m.sw, f: m.f, ar: m.ar, db: m.db, rt: m.rt, sk: m.sk }); if (snaps.length > 20) snaps.shift();
      for (const e of m.ev) { play(e.s); fx.push({ ...e, at: performance.now() }); if (e.blood) bleed(e.x, e.y, 4 + e.d / 2, 4, e.z); if (e.s === 'lost') bleed(e.x, e.y, 40, 4, e.z); }
    }
  };
  ws.onclose = () => { if (code) retry = setTimeout(() => connect(code), 1000); };
}
$('create').onclick = () => connect('');
$('join').onclick = () => $('code').value.trim() && connect($('code').value.trim().toUpperCase());
const invited = new URLSearchParams(location.search).get('room');
if (invited) { $('code').value = invited; if (sessionStorage.getItem('token-' + invited)) connect(invited); }

// ---- input ----
const MAP = { KeyA: 'a', KeyD: 'd', KeyS: 's', KeyW: 'up', KeyC: 'c', Space: 'w', ShiftLeft: 'run', ShiftRight: 'run' };
// Unchanged input is only repeated a few times a second; the repeats tell the server we are still there.
let lastInput = '', inputAt = 0;
function sendInput(beat) {
  const msg = { t: 'input', hb: 1, keys: free() ? keys : {}, fire, x: Math.round(mouse.x + (state?.phase === 'city' && !boss ? cam : 0)), y: Math.round(mouse.y) };
  const text = JSON.stringify(msg);
  if (beat === true && text === lastInput && performance.now() - inputAt < 200) return;
  lastInput = text; inputAt = performance.now(); send(msg);
}
let boss = null, dialog = null, unlockAt = -1e9, quake = -1e9; const tapped = { KeyA: -1e9, KeyD: -1e9 };
const free = () => !!boss || (!door && !working());
const working = () => state?.phase === 'city' && !boss ? state.players[you]?.job : null;
let jobStart = 0, mini = {}, deep = null, mouseMoved = false, lastFrame = 0;
const inDeep = () => inRoom() && door.shop.id === 'deep' && !!deep;
const inLesson = () => inRoom() && door.shop.id === 'master';
function breath() {
  const l = state.players[you], now = performance.now();
  if (l.focus >= MASTER.levels || now - (mini.breath?.at ?? -1e9) < 1100) return;
  mini.breath = { at: now, ok: G.breathGood(now) };
  if (mini.breath.ok) { send({ t: 'breath' }); play('cast'); } else play('wood');
}
function deepSwing(useMouse) {
  const now = performance.now(), me = snaps.at(-1)?.f[you];
  if (now - deep.swing < MINE_TIME * 1000 || !me || !toolArm(me.arms)) return;
  const rock = D.reach(deep, useMouse ? mouse : null);
  deep.swing = now; deep.aim = rock;
  if (rock) { if (Math.abs(rock.px - deep.x) > 8) deep.face = Math.sign(rock.px - deep.x); send({ t: 'dig', x: rock.x, y: rock.y }); play('metal'); }
}
const nearJob = () => { const me = townAt(); return !!me && !working() ? Object.keys(JOBS).find(id => Math.abs(me.x - JOBS[id].x) < 85) || null : null; }; // your keys move your fighter
const battling = () => !!boss || state?.phase === 'arena';
const mine = () => boss ? boss.snaps.at(-1).f[0] : snaps.at(-1)?.f[you];
const dash = dir => send({ t: 'dash', dir: dir || (keys.a ? -1 : keys.d ? 1 : mine()?.f || 1) });
let typed = '';
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (/^Key[A-Z]$/.test(e.code) && !e.repeat) { typed = (typed + e.code[3].toLowerCase()).slice(-GOD_CODE.length); if (typed === GOD_CODE) { typed = ''; return openGod(); } }
  if (e.code === 'Escape' && !$('god').hidden) { $('god').hidden = true; return; }
  if (e.code === 'Space' && (state?.phase === 'city' || state?.phase === 'arena')) e.preventDefault(); // Space jumps, it must not press buttons
  if (dialog) { if (!e.repeat) { if (e.code === 'KeyE' || e.code === 'Space') nextLine(); else if (e.code === 'Escape') dialog = null; } return; }
  if (dealing()) { if (e.code === 'KeyE' || e.code === 'KeyQ') send({ t: 'devil', yes: e.code === 'KeyE' }); return; }
  const mt = boss?.kind === 'mountain' && boss.snaps.at(-1).mt;
  if (mt && mt.phase === 'climb') { const k = { KeyA: 'a', KeyD: 'd', KeyQ: 'q', KeyE: 'e' }[e.code]; if (k && !e.repeat) send({ t: 'climb', k }); e.preventDefault(); return; }
  if (mt && mt.phase === 'throw') { if (e.code === 'KeyE' && !e.repeat) throwAt(...M.LINK_A.map((v, i) => (v + M.LINK_B[i]) / 2)); return; }
  if (mt && mt.phase === 'choice') { if (e.code === 'Digit1') send({ t: 'choice', fight: true }); if (e.code === 'Digit2') send({ t: 'choice', fight: false }); return; }
  if (MAP[e.code]) { keys[MAP[e.code]] = true; if (free()) sendInput(); }
  if (e.repeat) return;
  if (e.code === 'KeyT' && state?.phase === 'arena') send({ t: 'beam' });
  if (battling()) {
    if (e.code === 'KeyQ') dash();
    if (e.code === 'KeyG') send({ t: 'summon' });
    if (/^Digit[1-5]$/.test(e.code)) send({ t: 'hotbar', n: +e.code.slice(-1) });
    if (e.code in tapped) { const now = performance.now(); if (now - tapped[e.code] < 260) { dash(e.code === 'KeyA' ? -1 : 1); tapped[e.code] = -1e9; } else tapped[e.code] = now; }
  }
  if (e.code === 'Space' && battling() && mine()?.down) send({ t: 'getup' });
  if (e.code === 'KeyX') send({ t: 'swap' });
  if (e.code === 'KeyF') send({ t: 'bow' });
  if (e.code === 'KeyH') send({ t: 'drink' });
  if (e.code === 'KeyR') send({ t: 'roots' });
  if (e.code === 'KeyI' && state?.phase === 'city' && !ritual && !training && !boss && !working()) { bag = !bag; shop = null; ui(); }
  if (e.code === 'Escape' && bag) { bag = false; return ui(); }
  if (e.code === 'Space' && training) { e.preventDefault(); doRep(); }
  else if (e.code === 'Space' && !boss && inCave()) { e.preventDefault(); mineSwing(false); }
  else if (e.code === 'Space' && !boss && inDeep()) { e.preventDefault(); deepSwing(false); }
  else if (e.code === 'Space' && !boss && inLesson()) { e.preventDefault(); breath(); }
  if (e.code === 'KeyY' && state?.phase === 'city') send({ t: 'ready' });
  if (e.code === 'KeyM') { toggleMusic(); abilities(); }
  if (e.code === 'Digit6' && battling()) send({ t: 'hotbar', n: 6 });
  if (e.code === 'KeyE') interact();
  if (e.code === 'Escape' && shop?.panel) { shop = null; ui(); }
  if (e.code === 'Escape' && working()) send({ t: 'job', id: null });
  if (e.code === 'Escape' && door && !boss) { if (training) stopTraining(); else if (shop) { shop = null; ui(); } else leave(); }
});
// E, or a click on the E button
let pressed = -1e9, prompt = null;
function interact() {
  pressed = performance.now();
  if (ritual || performance.now() - unlockAt < Q.UNLOCK.end * 1000 || ['knight', 'pig', 'ambush'].includes(boss?.kind)) return;
  if (boss?.kind === 'mountain') {
    const { mt, f: [me] } = boss.snaps.at(-1);
    if (mt.phase === 'link' && mt.has) send({ t: 'quest', a: 'climb' });
    else if (mt.phase === 'loot' && mt.head && Math.abs(me.x - mt.head.x) < 100) { send({ t: 'quest', a: 'head' }); play('lost'); }
    return;
  }
  if (boss) {
    const b = boss.snaps.at(-1), me = b.f[0];
    if (b.tr.st === 'dead') { if (!b.took && Math.abs(me.x - b.tr.head) < 100) { send({ t: 'quest', a: 'head' }); play('lost'); } else if (b.took && me.x < 130) send({ t: 'quest', a: 'leave' }); }
    return;
  }
  if (bag) { bag = false; ui(); }
  else if (working()) { if (mini.book) mini.book = false; else send({ t: 'job', id: null }); }
  else if (shop?.panel) { shop = null; ui(); }
  else if (training) stopTraining();
  else if (!door && nearShop()) { const s = nearShop(); if (s.panel) { shop = s; ui(); } else enter(s); }
  else if (!door) { if (nearJob()) { if (state.players[you].body.armL || state.players[you].body.armR) send({ t: 'job', id: nearJob() }); else toast = { text: 'You need an arm to work.', at: performance.now() }; }
    else if (nearGoblins()) talk(); else if (nearKnight()) { send({ t: 'knight' }); leaving = performance.now(); } else if (nearShrine()) { if (!spin || performance.now() - spin.at > 2600) { if (state.players[you].money >= SHRINE.price) send({ t: 'spin' }); else toast = { text: `A spin costs ${SHRINE.price} gold.`, at: performance.now() }; } } else if (nearOld()) talkOld(); else if (nearPath()) { send({ t: 'godquest', a: 'go' }); leaving = performance.now(); } else if (searchSpot()) return; else if (nearMaster()) visitMaster(); else if (nearArch()) { send({ t: 'street', ...nearArch() }); leaving = performance.now(); } else if (nearHorse() !== null) catchIt('horse'); }
  else if (door.shop.id === 'deep') { if (deep && D.atExit(deep)) leave(); }
  else if (door.shop.id === 'master') leave();
  else if (door.shop.id === 'cave') { if (useQuest()) return; if (nearRot()) catchIt('rot'); else if (caveLevel === 0 && !climb && room.x < 150) leave(); }
  else if (shop) { shop = null; ui(); }
  else if (nearGuy()) { shop = door.shop; page = 0; tab = 0; ui(); }
  else if (room.x > EXIT) leave();
}
const isDown = () => performance.now() - pressed < 220;
// ---- creatures ----
let townStart = 0, ritual = null, bag = false;
const townTime = () => (performance.now() - townStart) / 1000;
const wildHorse = () => state?.phase === 'city' && state.players[you]?.wild.horse ? horseAt(townTime(), you) : null;
function nearHorse() { const x = wildHorse(), me = snaps.at(-1)?.f[you]; return x !== null && me && Math.abs(me.x - x) < 120 ? x : null; }
const rotHere = () => { const w = state?.players[you]?.wild.rot; return w && w.level === caveLevel ? w : null; };
const nearRot = () => !climb && rotHere() && Math.abs(room.x - rotHere().x) < 90;
function catchIt(kind) { send({ t: 'catch', kind }); play('drink'); toast = { text: kind === 'horse' ? 'You caught a horse! Take it to the Witch.' : 'You caught a rot! Take it to the Witch.', at: performance.now() }; }
let toast = null;
// creatures you caught trot along behind you until the witch takes them
const trail = [null, null];
function drawPets(f, t) {
  for (const i of [1 - you, you]) {
    const c = state.players[i]?.caught, s = f[i];
    if (!c || s.inside || (i === you && door) || !(c.horse || c.rot)) { trail[i] = null; continue; }
    const want = s.x - s.f * 110, now = trail[i] ||= { x: want, an: 0, t };
    const dt = Math.min(0.05, (t - now.t) / 1000), dx = want - now.x, v = Math.max(-420, Math.min(420, dx * 4));
    now.t = t; now.x += v * dt; now.an += Math.abs(v) * dt / 14;
    const dir = Math.abs(v) > 8 ? Math.sign(v) : s.f;
    if (c.horse) { ctx.save(); ctx.translate(now.x, WORLD.ground); horse(ctx, { an: now.an, gait: Math.abs(v) < 12 ? 'stand' : Math.abs(v) > 200 ? 'run' : 'walk', dir }); ctx.restore(); }
    if (c.rot) rot(ctx, now.x - (c.horse ? s.f * 110 : 0), WORLD.ground + 2, t);
  }
}
function button(x, y, size) { prompt = drawButton(ctx, x, y, isDown(), size); }
addEventListener('keyup', e => { if (MAP[e.code]) { keys[MAP[e.code]] = false; sendInput(); } });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; fire = false; sendInput(); });
function point(e) { const r = canvas.getBoundingClientRect(); mouse.x = (e.clientX - r.left) * WORLD.w / r.width; mouse.y = (e.clientY - r.top) * WORLD.h / r.height; }
addEventListener('mousemove', () => mouseMoved = true);
let lastSent = 0;
addEventListener('mousemove', e => { point(e); const now = performance.now(); if (free() && now - lastSent > 33 && (state?.phase === 'city' || state?.phase === 'arena')) { lastSent = now; sendInput(); } });
addEventListener('contextmenu', e => { if (e.target === canvas) e.preventDefault(); }); // right button kicks
addEventListener('mousedown', e => { if (e.button === 2 && e.target === canvas && battling()) { e.preventDefault(); send({ t: 'kick' }); } });
addEventListener('pointerdown', e => { unlock(); if (e.target === canvas) point(e); if (e.button !== 0 || e.target !== canvas) return; if (dialog) return nextLine();
  if (!boss && working()) { const job = state.players[you].job; if (job.id === 'pigs' && G.cookClick(mouse, job, mini, send)) play('wood'); if (job.id !== 'dishes') return; }
  if (!boss && inLesson() && !(prompt && Math.hypot(mouse.x - prompt.x, mouse.y - prompt.y) < prompt.r)) return breath();
  if (!boss && inDeep() && !(prompt && Math.hypot(mouse.x - prompt.x, mouse.y - prompt.y) < prompt.r)) return deepSwing(true);
  const mt = boss?.kind === 'mountain' && boss.snaps.at(-1).mt;
  if (mt?.phase === 'throw') return throwAt(mouse.x, mouse.y);
  if (mt?.phase === 'choice') { if (mouse.y > 250 && mouse.y < 320) send({ t: 'choice', fight: mouse.x < 480 }); return; } if (prompt && Math.hypot(mouse.x - prompt.x, mouse.y - prompt.y) < prompt.r) return interact(); if (training) doRep(); else if (!boss && inCave()) mineSwing(true); else if (free()) { fire = true; sendInput(); } });
addEventListener('pointerup', () => { if (fire) { fire = false; sendInput(); } });
setInterval(() => (state?.phase === 'city' || state?.phase === 'arena') && sendInput(true), 33);

// ---- the goblins' quest ----
const quest = () => state?.quest || {};
const questMine = () => quest().owner === you;
const nearGoblins = () => { const me = snaps.at(-1)?.f[you]; return state?.phase === 'city' && !door && me && Math.abs(me.x - GOBLINS.x) < 110; };
function talk() {
  const q = quest(), key = q.owner === null ? 'offer' : !questMine() ? 'busy' : q.stage === 'head' ? 'reward' : q.stage === 'done' ? 'done' : 'wait';
  dialog = { key, lines: Q.TALK[key], i: 0, at: performance.now() };
  for (const k in keys) keys[k] = false; fire = false; sendInput(); play('drink');
}
const godQuest = () => state?.god || {};
const godMine = () => godQuest().owner === you;
const townAt = () => state?.phase === 'city' && !door ? snaps.at(-1)?.f[you] : null;
const nearOld = () => { const me = townAt(); return !!me && !['god', 'done'].includes(godQuest().stage) && Math.abs(me.x - OLD_GOD.x) < 75; };
const nearPath = () => { const me = townAt(); return !!me && godMine() && ['mountain', 'god'].includes(godQuest().stage) && Math.abs(me.x - MOUNTAIN_PATH.x) < 75; };
function say(key) {
  dialog = { key, lines: Q.TALK[key], i: 0, at: performance.now() };
  for (const k in keys) keys[k] = false; fire = false; sendInput(); play('drink');
}
const knightOpen = () => !!state?.knight && state.knight.beaten === null && state.knight.by === null;
const nearKnight = () => { const me = townAt(); return !!me && knightOpen() && Math.abs(me.x - KNIGHT.x) < 65; };
const nearShrine = () => { const me = townAt(); return !!me && Math.abs(me.x - SHRINE.x) < 55; };
let spin = null;
// you have just died and your devil's heart is waiting for an answer
const dealing = () => state?.phase === 'arena' && snaps.at(-1)?.f[you]?.offer !== undefined;
const talkOld = () => say(godQuest().owner === null ? 'god_offer' : !godMine() ? 'god_busy' : 'god_wait');
function throwAt(x, y) {
  if (flying) return;
  if (M.offLine(x, y) > 40) { toast = { text: 'Missed! Aim at the glowing line.', at: performance.now() }; return; }
  flying = { x, y, at: performance.now(), p: 0 }; play('shoot'); setTimeout(() => send({ t: 'throw' }), 750);
}
function nextLine() {
  if (Q.typed(dialog) < dialog.lines[dialog.i][1].length) { dialog.at = -1e9; return; }
  if (dialog.i < dialog.lines.length - 1) { dialog.i++; dialog.at = performance.now(); return; }
  if (dialog.key === 'offer') send({ t: 'quest', a: 'accept' });
  if (dialog.key === 'god_offer') send({ t: 'godquest', a: 'accept' });
  if (dialog.key === 'reward') { send({ t: 'quest', a: 'turnin' }); toast = { text: 'You got the two goblin blades! Press G in battle.', at: performance.now() }; }
  dialog = null;
}
const atDoor = () => !climb && questMine() && caveLevel === DOOR.level && room.x > Q.DOOR_STAND - 180 && ['crystal', 'door', 'open'].includes(quest().stage);
// which way the archway next to you leads (to: 1 into a side street, 0 back), null = none
function nearArch() {
  const me = snaps.at(-1)?.f[you];
  if (state?.phase !== 'city' || door || !me) return null;
  const at = x => Math.abs(me.x - x) < 80;
  return at(STREET.arch) ? { to: 1, x: STREET.arch } : at(STREET_EXIT) ? { to: 0, x: STREET_EXIT }
    : at(ALLEY.arch) ? { to: 1, alley: true, x: ALLEY.arch } : at(ALLEY_EXIT) ? { to: 0, alley: true, x: ALLEY_EXIT } : null;
}
const nearMaster = () => { const me = townAt(); return !!me && Math.abs(me.x - MASTER.x) < 85; };
function visitMaster() {
  const l = state.players[you];
  if (!maxedOut(l)) return say('master_locked');
  if (!l.focus && !l.breath && !mini.met) { mini.met = true; return say('master_hello'); }
  enter({ id: 'master', x: MASTER.x });
}
// the hiding places you have already looked into
let searched = new Set();
const nearSpot = () => { const me = snaps.at(-1)?.f[you]; return state?.phase === 'city' && !door && me && questMine() && quest().stage === 'crystal' ? STREET.spots.find(x => Math.abs(me.x - x) < 70) ?? null : null; };
function searchSpot() {
  const x = nearSpot();
  if (x === null) return false;
  const c = quest().crystals.find(c => c.x === x), say = text => { toast = { text, at: performance.now() }; };
  if (!searched.has(x)) { searched.add(x); say(c ? 'A crystal was hidden here! Press E to take it.' : 'Nothing here. Keep looking.'); play(c ? 'cast' : 'wood'); }
  else if (!c) say('Still nothing here.');
  else if (c.clouds === Math.max(...CRYSTAL_CLOUDS)) { send({ t: 'quest', a: 'crystal', id: c.id }); say('This one! It hangs on your hand now.'); play('cast'); }
  else { say('Too weak. Find the crystal with more magic clouds.'); play('wood'); }
  return true;
}
// E in the cave: true if it was used by the quest
function useQuest() {
  if (!atDoor()) return false;
  if (quest().stage === 'door') { send({ t: 'quest', a: 'unlock' }); unlockAt = performance.now(); room.x = Q.DOOR_STAND; room.dir = 1; play('cast'); setTimeout(() => play('quake'), Q.UNLOCK.fade * 1000); }
  else if (quest().stage === 'open') send({ t: 'quest', a: 'enter' });
  else toast = { text: 'Locked by magic. You need the right crystal.', at: performance.now() };
  return true;
}
// what you carry because of the quest
function carrying(s, i) {
  const q = quest(), own = q.owner === i;
  return { ...s, crystal: own && ['door', 'open', 'fight'].includes(q.stage), head: own && (q.stage === 'head' || (i === you && !!boss && boss.snaps.at(-1).took)) };
}

// ---- walking into a house: walk to the door, fade, interior ----
let door = null, leaving = 0;
function enter(s) {
  training = null;
  if (!s) return;
  const me = snaps.at(-1).f[you];
  door = { shop: s, at: performance.now(), from: me.x };
  room = { x: 790, dir: -1, t: 0 }; training = null;
  if (s.id === 'cave') { room = { x: 130, dir: 1, t: 0 }; caveLevel = 0; climb = null; camY = 0; cave = null; }
  if (s.id === 'deep') deep = null;
  for (const k in keys) keys[k] = false; sendInput();
  send(s.id === 'master' ? { t: 'master' } : { t: 'inside', shop: s.id });
}
// ---- training: every click is one repetition ----
function doRep() {
  const l = state.players[you], now = performance.now(), k = training.kind;
  if (now - training.rep < REP_TIME * 1000 || l.train[k] >= trainCap(l)) return;
  training.rep = now; send({ t: 'rep', kind: k });
}
function stopTraining() { training = null; shop = door.shop; ui(); } // back to the list of exercises
const bar = (l, k) => l.train[k] >= trainCap(l) ? { pct: 100, text: 'MAX' } : { pct: 100 * l.reps[k] / repsFor(l.train[k]), text: `${l.reps[k]} / ${repsFor(l.train[k])} reps` };
$('rep').addEventListener('pointerdown', e => { e.preventDefault(); unlock(); if (training) doRep(); });
$('stop').onclick = () => stopTraining();
// The big button shows how many repetitions you have actually finished.
function repHud() {
  $('workout').hidden = !training;
  if (!training) return;
  const l = state.players[you], k = training.kind, b = bar(l, k);
  if (l.train[k] > training.level) { training.level = l.train[k]; training.up = performance.now(); play('drink'); }
  $('rep').querySelector('i').style.width = b.pct + '%';
  $('rep').querySelector('span').textContent = l.train[k] >= trainCap(l) ? 'MAX LEVEL' : `CLICK!  ${b.text}`;
}
function leave() { door = null; shop = null; training = null; for (const k in keys) keys[k] = false; leaving = performance.now(); send({ t: 'inside', shop: null }); ui(); }
// inside a house you appear across the room from the keeper and walk over to talk
let room = { x: 790, dir: -1, t: 0 }, training = null;
const EXIT = 830;
const nearGuy = () => inRoom() && !training && !['cave', 'deep', 'master'].includes(door.shop.id) && Math.abs(room.x - door.shop.talk) < 90;
const inRoom = () => door && performance.now() - door.at > 1100;

// ---- cave: climb down the ladders and swing the pickaxe at any ore within reach ----
let cave = null, caveLevel = 0, climb = null, camY = 0, swing = -1e9, aimed = null;
const inCave = () => inRoom() && door.shop.id === 'cave';
const toolArm = arms => arms.armR ? 'armR' : arms.armL ? 'armL' : null;
const floorOf = level => CAVE.top + level * CAVE.gap;
const REACH = 120, CLIMB_TIME = 650, CAVE_SCALE = 1.35;
const oreY = o => floorOf(caveLevel) - o.y;
// The ore under the mouse wins; otherwise the closest one in front of you.
function target(useMouse) {
  const ores = cave?.[caveLevel] || [];
  const hover = useMouse && ores.find(o => Math.hypot(o.x - mouse.x, oreY(o) - (mouse.y + camY)) < 30);
  if (hover) return Math.abs(hover.x - room.x) <= REACH ? hover : null;
  const dist = o => Math.hypot(o.x - (room.x + room.dir * 55), o.y - 60);
  return ores.filter(o => Math.abs(o.x - room.x) <= REACH).sort((a, b) => dist(a) - dist(b))[0] || null;
}
function mineSwing(useMouse) {
  const now = performance.now(), me = snaps.at(-1)?.f[you];
  if (climb || now - swing < MINE_TIME * 1000 || !me || !toolArm(me.arms)) return;
  const rock = target(useMouse);
  swing = now; aimed = rock;
  if (rock) { if (Math.abs(rock.x - room.x) > 8) room.dir = Math.sign(rock.x - room.x); send({ t: 'mine', level: caveLevel, id: rock.id }); play('metal'); }
}
function startClimb() {
  if (climb || shop) return;
  const at = x => Math.abs(room.x - x) < 45;
  const to = keys.s && caveLevel < CAVE_LEVELS.length - 1 && at(CAVE.ladderX(caveLevel)) ? caveLevel + 1
    : keys.up && caveLevel > 0 && at(CAVE.ladderX(caveLevel - 1)) ? caveLevel - 1 : null;
  if (to !== null) climb = { to, at: performance.now(), x: CAVE.ladderX(Math.min(to, caveLevel)) };
}
function caveFrame(t, me, dir, dt) {
  const l = state.players[you];
  startClimb();
  let feet = floorOf(caveLevel), p = 0;
  if (climb) {
    p = Math.min(1, (t - climb.at) / CLIMB_TIME); room.x = climb.x;
    feet = lerp(floorOf(caveLevel), floorOf(climb.to), p);
    if (p === 1) { caveLevel = climb.to; climb = null; }
  }
  const want = Math.max(0, Math.min(CAVE_H - WORLD.h, feet - 390));
  camY = Math.round(camY + (want - camY) * Math.min(1, dt * 10));
  drawCave(ctx, camY);
  const q = quest(), unlocking = (t - unlockAt) / 1000, busy = unlocking < Q.UNLOCK.end, doorFloor = floorOf(DOOR.level) - camY;
  if (!busy) Q.drawDoor(ctx, doorFloor, questMine() && ['open', 'fight', 'head', 'done'].includes(q.stage), null);
  const rock = !climb && target(true);
  for (let i = 0; i < CAVE_LEVELS.length; i++) {
    const y = floorOf(i) - camY;
    if (y > -20 && y - CAVE.open < WORLD.h) for (const o of cave?.[i] || []) drawOre(ctx, o, y, i === caveLevel && rock && o.id === rock.id);
  }
  const tool = toolArm(me.arms), sp = Math.min(1, (t - swing) / (MINE_TIME * 1000));
  // the pickaxe swings towards the ore, high or low
  const up = aimed && sp < 1 ? Math.atan2(floorOf(caveLevel) - aimed.y - (feet - 80 * CAVE_SCALE), Math.max(20, Math.abs(aimed.x - room.x))) : 0;
  const a = sp < 1 ? up - 1.5 + sp * 2 : -0.5, mirror = v => room.dir > 0 ? v : Math.PI - v;
  const arms = Object.fromEntries(Object.keys(me.arms).map(k => [k, climb ? [k === 'armL' ? -1.9 + Math.sin(p * 20) * 0.4 : -1.25 - Math.sin(p * 20) * 0.4, 'fist']
    : busy ? (k === 'armR' || !me.arms.armR ? [-0.15, 'fist'] : [1.4, 'fist']) : k === tool ? [mirror(a), 'pickaxe'] : [mirror(1.3), 'fist']]));
  const tall = isCentaur(l) ? 65 : 45, s = { ...me, x: 0, y: -tall, h: tall, rooted: 0, f: room.dir, g: true, vx: climb ? 3 : dir * 3, an: climb ? p * 20 : room.x / 26, dead: false, bow: false, act: null, arms };
  if (busy) Q.drawDoor(ctx, doorFloor, true, unlocking, { x: room.x + 74, y: feet - camY - 55 });
  ctx.save(); ctx.translate(room.x, feet - camY); ctx.scale(CAVE_SCALE, CAVE_SCALE); drawFighter(ctx, carrying(s, you), l, you, true); ctx.restore();
  if (atDoor() && !busy) { button(DOOR.x - 60, doorFloor - 185); ctx.textAlign = 'center'; ctx.fillStyle = '#66ffe3'; ctx.fillText(q.stage === 'door' ? 'Point the crystal at the door' : q.stage === 'open' ? 'Go in and face the troll' : 'Sealed by magic', DOOR.x - 90, doorFloor - 222); }

  ctx.fillStyle = 'rgba(21,21,31,0.75)'; ctx.fillRect(250, 6, 460, 72);
  ctx.textAlign = 'center'; ctx.font = 'bold 14px monospace'; ctx.fillStyle = '#f4e3c1';
  ctx.fillText(tool ? 'Click an ore (or Space) to mine · S / W on ladders' : 'You need an arm to mine', 480, 25);
  Object.entries(ORES).forEach(([k], i) => {
    const x = 285 + i * 84, icon = art('ore_' + k);
    ctx.drawImage(icon, x, 36, icon.width / icon.u, icon.height / icon.u); ctx.textAlign = 'left'; ctx.fillStyle = '#f4e3c1'; ctx.fillText('x' + l.ores[k], x + 30, 58);
  });
  const wild = rotHere();
  if (wild) { rot(ctx, wild.x, floorOf(caveLevel) - camY + 2, t); if (nearRot()) button(wild.x, floorOf(caveLevel) - camY - 160); }
  if (toast && t - toast.at < 3000) { ctx.textAlign = 'center'; ctx.fillStyle = '#8fde5d'; ctx.fillText(toast.text, 480, 100); }
  if (rock) { ctx.textAlign = 'center'; ctx.fillStyle = '#ffe03a'; ctx.fillText(ORES[rock.kind].name, rock.x, oreY(rock) - camY - 28); }
  if (caveLevel === 0 && !climb && room.x < 150) button(60, CAVE.top - 175 - camY);
}

// ---- blood ----
let drops = [];
const stains = document.createElement('canvas'); stains.width = WORLD.w; stains.height = WORLD.h;
function bleed(x, y, n, spread = 4, z = 0) {
  for (let i = 0; i < n; i++) drops.push({ x, y, vx: (Math.random() - 0.5) * spread, vy: -Math.random() * spread, size: 2 + (Math.random() * 3 | 0), floor: WORLD.ground + z, img: Math.random() < 0.15 ? 'blood1' : null });
}
function blood(f, db) {
  // stumps and severed limbs keep bleeding
  if (state.phase === 'arena' || state.phase === 'result') {
    for (const s of f) for (const part of ['armL', 'armR', 'legL', 'legR'])
      if (!(s.parts[part] > 0) && Math.random() < 0.3) bleed(s.x + (part.endsWith('L') ? -18 : 18), s.y + s.z + (part.startsWith('arm') ? -34 : 4), 1, 2.5, s.z);
    for (const d of db) if (Math.random() < 0.08) bleed(d.x, d.y, 1, 1, Math.max(0, d.y - WORLD.ground));
  }
  ctx.drawImage(stains, 0, 0);
  const paint = stains.getContext('2d'); paint.fillStyle = '#9c2f45';
  drops = drops.filter(p => {
    p.vy += 0.25; p.x += p.vx; p.y += p.vy;
    if (p.y >= p.floor + (p.size * 3) % 8 - 4) { paint.fillRect(p.x - p.size, p.y - 1, p.size * 3, 3); return false; }
    if (p.img) ctx.drawImage(art(p.img), p.x, p.y, 8, 12); else { ctx.fillStyle = '#c53a4c'; ctx.fillRect(p.x, p.y, p.size, p.size); }
    return true;
  });
}

const nearShop = () => { const me = snaps.at(-1)?.f[you]; return state?.phase === 'city' && me ? SHOPS.find(s => Math.abs(me.x - s.x) < 90) || null : null; };

// ---- shop ----
const coin = n => `<span class="price"><img src="${url('ui_coin')}" alt="gold">${n}</span>`;
let page = 0, tab = 0, hand = 'R', shopKey = '';
function ware(id) {
  if (id === 'bow') return { id, name: 'Bow', price: BOW.price, pic: itemIcon('bow'), info: `two hands (F) · ${itemWeight('bow')} kg<br>${BOW.arrows} arrows` };
  if (id === 'arrows') return { id, name: ARROWS.name, price: ARROWS.price, pic: itemIcon('arrow'), info: 'ammo for the bow', nosell: true };
  if (POTIONS[id]) return { id, ...POTIONS[id], pic: url(POTIONS[id].icon), nosell: true };
  if (ARMOR[id]) { const a = ARMOR[id], o = offer(id); return { id, ...a, ...o, name: a.sided ? a.name + 's' : a.name, armor: true, pic: itemIcon(id), info: `${a.sided ? 'pair, L + R<br>' : ''}blocks ${Math.round(a.absorb * 100)}% · ${itemWeight(id) * o.n} kg<br>dur ${a.durability}${a.magicBoost ? '<br>magic +30%' : ''}` }; }
  const w = WEAPONS[id];
  return { id, name: w.name, price: w.price, pic: itemIcon(id),
    info: w.magic ? `magic ${w.magic}<br>12 charges · str ${w.strength}` : `dmg ${w.damage} · ${Math.round(itemWeight(id))} kg<br>needs str ${w.strength} · dur ${w.durability}` };
}
function owned(it, l) {
  if (it.id === 'bow') return l.bow;
  if (it.sided) return ['L', 'R'].some(x => l.armor[ARMOR_KEY(it.id, x)]?.type === it.id);
  if (it.armor) return l.armor[ARMOR_KEY(it.id, hand)]?.type === it.id;
  return l.weapons['arm' + hand]?.type === it.id;
}
function whyNot(it, l) {
  if (it.id === 'bow' && (l.bow || l.pocket?.kind === 'bow')) return 'you have it';
  if (it.sided && l.backpack.length + ['L', 'R'].filter(x => l.armor[ARMOR_KEY(it.id, x)]?.dur > 0 || !l.body['arm' + x] || l.body['arm' + x] === 'rot').length > BACKPACK) return 'backpack full';
  if (WEAPONS[it.id] && !l.body['arm' + hand]) return `no ${hand === 'L' ? 'left' : 'right'} arm`;
  if (WEAPONS[it.id] && l.body['arm' + hand] === 'rot') return "a root arm can't hold it";
  if (it.armor && isCentaur(l) && ['greaves', 'boots'].includes(it.slot)) return "centaurs can't wear it";
  if (!it.sided && (it.armor ? l.armor[ARMOR_KEY(it.id, hand)] : WEAPONS[it.id] && l.weapons['arm' + hand])?.dur > 0 && l.backpack.length >= BACKPACK) return 'backpack full';
  if ((it.ore || 0) > l.ores.blue) return 'need blue ore';
  return l.money < it.price ? `need ${it.price - l.money} more gold` : '';
}
function itemShop(s, l) {
  const tabs = Object.keys(STOCK[s.id]), all = STOCK[s.id][tabs[tab]].map(ware), pages = Math.ceil(all.length / 3);
  return `<div class="nav">${shopTabs(s.id)}${coin(l.money)}</div>
    <div class="magma">` + all.slice(page * 3, page * 3 + 3).map((it, n) => `<div class="slot s${n}">` +
      `<img class="icon" src="${it.pic}" alt="${it.name}">` + `</div>
      <div class="card s${n}"><b>${it.name}</b><small>${it.info}</small>${coin(it.price)}${it.ore ? `<span class="ore"><img src="${url('ore_blue')}" alt="blue ore">${l.ores.blue}/${it.ore}</span>` : ''}
      <button class="img" data-id="${it.id}" data-side="arm${hand}" ${whyNot(it, l) ? 'disabled' : ''}><img src="${url('ui_buy')}" alt="Buy"></button>${whyNot(it, l) ? `<small class="why">${whyNot(it, l)}</small>` : ''}
      ${!it.nosell && owned(it, l) ? `<button class="img" data-sell="${it.id}" data-side="arm${hand}"><img src="${url('ui_sell')}" alt="Sell"></button>` : ''}</div>`).join('') +
    `</div><div class="nav"><button data-page="${(page + pages - 1) % pages}">&lt;</button><button data-hand>Hand: ${hand === 'L' ? 'Left' : 'Right'}</button><small>${page + 1}/${pages}</small><button data-close>Close (E)</button><button data-page="${(page + 1) % pages}">&gt;</button></div>`;
}
function upgradeHtml(l) {
  const mine = [['armL', l.weapons.armL, 'left hand'], ['armR', l.weapons.armR, 'right hand'], ...l.backpack.map((w, i) => [`bag:${i}`, w.kind === 'weapon' ? w : null, 'backpack'])]
    .filter(([, w]) => w && w.dur > 0 && w.type !== 'ak47').map(([where, w, place]) => ({ where, type: w.type, lv: w.lv || 0, place }));
  if (l.bow) mine.push({ where: 'bow', type: 'bow', lv: l.bowLv || 0, place: 'bow' });
  const row = w => {
    const def = WEAPONS[w.type], name = w.type === 'bow' ? 'Bow' : def.name, max = w.lv >= UPGRADE.max, price = upgradePrice(w.type, w.lv);
    const dmg = lv => Math.round((w.type === 'bow' ? BOW.maxDamage : def.magic || def.damage) * upBoost(lv));
    const what = `${def?.magic ? 'magic' : 'dmg'} ${dmg(w.lv)}${max ? '' : ` → <b class="up">${dmg(w.lv + 1)}</b>`}` + (w.type === 'bow' ? '' : ` · dur ${maxDur(w.type, w.lv)}${max ? '' : ` → <b class="up">${maxDur(w.type, w.lv + 1)}</b>`}`);
    return `<div class="row"><span><img class="mini" src="${itemIcon(w.type)}" alt=""><b>${lvName(name, w.lv)}</b> <small>(${w.place}) level ${w.lv}/${UPGRADE.max}<br>${what}</small></span><span>` +
      (max ? '<b class="up">MAX</b>' : `${coin(price)}<button class="go" data-upgrade="${w.where}" ${l.money < price ? 'disabled' : ''}>Upgrade</button>`) + '</span></div>';
  };
  return `<h2>Stronger weapon? ${coin(l.money)}</h2>` + (mine.map(row).join('') || '<p>Bring a weapon: buy one at the Blacksmith.</p>') +
    '<p><small>An upgrade also repairs the weapon.</small></p><button data-close>Close (E)</button>';
}
function trainHtml(l) {
  return `<h2>Training (free)</h2>` + Object.entries(TRAIN).map(([k, x]) => {
    const b = bar(l, k), ok = canTrain(l.body, k) && l.train[k] < trainCap(l);
    return `<button class="ex" data-train="${k}" ${ok ? '' : 'disabled'}><i style="width:${b.pct}%"></i>` +
      `<span><b>${x.name}</b> · level ${l.train[k]}${l.focus ? ' · no limit' : '/' + REPS.length}<br><small>${x.gain} · ${canTrain(l.body, k) ? b.text : 'limb missing'}</small></span></button>`;
  }).join('') + '<button data-close>Close (E)</button>';
}
function sellHtml(l) {
  return `<h2>Sell ores ${coin(l.money)}</h2>` + Object.entries(ORES).map(([k, o]) =>
    `<div class="row"><span class="ore"><img src="${url('ore_' + k)}" alt="">${o.name} x${l.ores[k]} · ${o.price} each</span><span>` +
    `<button class="go" data-ore="${k}" ${l.ores[k] ? '' : 'disabled'}>Sell 1</button><button class="go" data-ore="${k}" data-all="1" ${l.ores[k] ? '' : 'disabled'}>All</button></span></div>`).join('') +
    '<p><small>Keep blue ore if you want diamond armor.</small></p><button data-close>Close (E)</button>';
}
// the wizard's third tab
const HEAL_TAB = 2;
const shopTabs = id => [...Object.keys(STOCK[id]), ...(id === 'alch' ? ['Heal'] : [])].map((t, i) => `<button data-tab="${i}" ${i === tab ? 'class="on"' : ''}>${t}</button>`).join('');
function healHtml(l) {
  const lost = LIMBS.filter(p => !l.body[p]);
  return `<div class="nav">${shopTabs('alch')}${coin(l.money)}</div><h2>Heal lost parts</h2>` +
    (lost.map(p => `<div class="row"><span><b>${PART_NAMES[p]}</b> ${coin(MEND_PRICE)}${l.money < MEND_PRICE ? ` <span class="why">need ${MEND_PRICE - l.money} more gold</span>` : ''}</span><span>` +
      `<button class="go" data-mend="${p}" ${l.money < MEND_PRICE ? 'disabled' : ''}>Heal</button></span></div>`).join('') || '<p>You have all your arms and legs.</p>') +
    '<button data-close>Close (E)</button>';
}
function witchHtml(l) {
  const card = (kind, title, info, buttons) => `<div class="row"><span><b>${title}</b><br><small>${info}</small></span><span>${buttons}</span></div>`;
  const why = (kind, extra) => !l.caught[kind] ? (kind === 'horse' ? 'catch a horse in town first' : 'catch a rot in the cave first') : extra || (l.money < WITCH.price ? `need ${WITCH.price - l.money} more gold` : '');
  const h = why('horse'), r = why('rot', rootArm(l) ? 'you already have a root arm' : '');
  return `<h2>Witch ${coin(l.money)}</h2>` +
    card('horse', `Horse legs ${coin(WITCH.price)}`, `faster, +health, no leg armor${h ? `<br><span class="why">${h}</span>` : ''}`, `<button class="go" data-merge="horse" ${h ? 'disabled' : ''}>Cut</button>`) +
    card('rot', `Root arm ${coin(WITCH.price)}`, `shoots leaves, R holds rival, 10% weaker${r ? `<br><span class="why">${r}</span>` : ''}`,
      ['L', 'R'].map(x => `<button class="go" data-merge="rot" data-side="arm${x}" ${r ? 'disabled' : ''}>${x === 'L' ? 'Left' : 'Right'}</button>`).join('')) +
    '<button data-close>Close (E)</button>';
}
const itemName = type => (ARMOR[type] || WEAPONS[type]).name;
// Equipment: you on the left, nine squares on the right, mirrored like a body. Click to take off; drag anything anywhere.
const thing = (src, pic, title, note, lv, off) => `<button draggable="true" data-drag="${src}" ${off ? `data-off="${off}"` : ''} title="${title}"><img draggable="false" src="${pic}" alt="${title}">${note !== undefined && note !== '' ? `<i>${note}</i>` : ''}${lv ? `<em>+${lv}</em>` : ''}</button>`;
function square(label, drop, items, cls = '') {
  return `<div class="sq${items.length ? ' full' : ''} ${cls}" data-drop="${drop}"><small>${label}</small><div>` + items.map(it => it.html).join('') +
    `</div><span>${items.map(it => it.name).join('<br>') || 'empty'}</span></div>`;
}
// tells you when your muscles are not up to what is in that hand
function liftNote(l, side, type) {
  const state = lifting(armStrength(l, side), type);
  return state === 'ok' ? '' : ` <b class="${state}">${state === 'cant' ? 'TOO HEAVY' : 'struggling'} (${Math.round(armStrength(l, side))}/${WEAPONS[type].strength} str)</b>`;
}
const relicName = { heart: 'Devil heart', godHead: "God's head (T)" };
// what is in the free square, or in a backpack place
function describe(it) {
  if (it.kind === 'potion') return { pic: itemIcon(POTIONS[it.type].icon), name: POTIONS[it.type].name };
  if (it.kind === 'ore') return { pic: itemIcon('ore_' + it.type), name: ORES[it.type].name };
  if (it.kind === 'bow') return { pic: itemIcon('bow'), name: lvName('Bow', it.lv) };
  if (it.kind === 'relic') return { pic: itemIcon(it.type), name: relicName[it.type] };
  return { pic: itemIcon(it.type), name: lvName(itemName(it.type), it.lv) + ' ' + Math.ceil(it.dur) };
}
function bagHtml(l) {
  const full = l.backpack.length >= BACKPACK;
  const worn = slot => {
    const hand = slot.startsWith('arm'), it = hand ? l.weapons[slot] : l.armor[slot];
    if (!it || it.dur <= 0) return [];
    const name = lvName(itemName(it.type), it.lv) + (hand ? liftNote(l, slot, it.type) : '');
    return [{ name, html: thing('slot:' + slot, itemIcon(it.type, slot.slice(-1) === 'R' ? 'R' : 'L'), itemName(it.type) + ' - click to take off, or drag', Math.ceil(it.dur), it.lv, full ? '' : slot) }];
  };
  const second = [...(l.heart ? [['heart', 'devil_heart', 'Devil heart']] : []), ...(l.bow ? [['bow', 'bow', lvName('Bow (F)', l.bowLv), l.arrows, l.bowLv]] : []), ...(l.godHead ? [['godHead', 'god_head', "God's head (T)"]] : [])]
    .map(([src, pic, name, note, lv]) => ({ name, html: thing(src, itemIcon(pic), name + ' - drag to the free square', note, lv) }));
  const pocket = l.pocket ? [{ name: describe(l.pocket).name, html: thing('pocket', describe(l.pocket).pic, 'Click to put it back, or drag', '', l.pocket.lv) }] : [];
  const fits = (type, side) => ARMOR[type] ? !(isCentaur(l) && ['greaves', 'boots'].includes(ARMOR[type].slot)) : l.body['arm' + side] && l.body['arm' + side] !== 'rot';
  const use = (it, i, side, label) => `<button class="go" data-use="${i}" data-side="${side}" ${fits(it.type, side) ? '' : 'disabled'}>${label}</button>`;
  const hands = it => !ARMOR[it.type] || ARMOR[it.type].sided;
  const chips = [...['heal', 'rage', 'speed'].filter(k => l.potions[k]).map(k => [`potion:${k}`, POTIONS[k].icon, l.potions[k], POTIONS[k].name]),
    ...Object.keys(ORES).filter(k => l.ores[k]).map(k => [`ore:${k}`, 'ore_' + k, l.ores[k], ORES[k].name])];
  return `<h2>Equipment · ${weightOf(l)} kg · ${maxHealth(l)} health</h2><div class="gear"><canvas id="doll" width="180" height="300"></canvas><div class="squares">` +
    square('Left shoulder', 'bracersL', worn('bracersL')) + square('Head', 'helmet', worn('helmet')) + square('Right shoulder', 'bracersR', worn('bracersR')) +
    square('Left weapon', 'armL', worn('armL')) + square('Torso', 'chest', worn('chest')) + square('Right weapon', 'armR', worn('armR')) +
    square('Second gear', 'second', second) + square('Legs', 'legs', [...worn('greaves'), ...worn('boots')]) + square('Any item (6)', 'pocket', pocket, 'any') +
    `</div></div><button data-swaphands>Swap hands</button>` +
    (chips.length ? `<div class="chips">${chips.map(([src, pic, n, title]) => thing(src, itemIcon(pic), title + ' - drag to the free square', n)).join('')}</div>` : '') +
    `<h3>Backpack ${l.backpack.length}/${BACKPACK}</h3><div class="pack" data-drop="bag">` + (l.backpack.map((it, i) =>
      `<div class="sq full">${thing('bag:' + i, itemIcon(it.type), 'Drag onto a square', '', it.lv)}<span>${lvName(itemName(it.type), it.lv)} ${Math.ceil(it.dur)}</span>` +
      (hands(it) ? use(it, i, 'L', 'L') + use(it, i, 'R', 'R') : use(it, i, 'R', 'Wear')) + '</div>').join('') || '<small>empty: things you replace end up here</small>') +
    `</div>${l.cursed ? `<p class="why">Devil's price: -${Math.round(100 - 100 * cursed(l))}% of every stat</p>` : ''}<p><small>Drag to move things. Any item: press 6 in a fight.</small> <button data-close>Close (I)</button></p>`;
}
// yourself, wearing what is in the squares
function drawDoll(l) {
  const c = $('doll'), x = c.getContext('2d'), h = isCentaur(l) ? 65 : 45;
  x.imageSmoothingEnabled = false;
  const arms = Object.fromEntries(['armL', 'armR'].filter(a => l.body[a]).map(a => [a, [a === 'armL' ? 2.1 : 1.05, l.weapons[a]?.dur > 0 ? l.weapons[a].type : 'fist']]));
  x.save(); x.translate(90, 285); x.scale(2.3, 2.3);
  drawFighter(x, { x: 0, y: -h, h, z: 0, f: 1, g: true, vx: 0, an: 0, frame: 0, dead: false, bow: false, noLabel: true, act: null, rooted: 0, parts: Object.fromEntries(PARTS.map(p => [p, l.body[p] ? 1 : 0])), arms }, l, you, false);
  x.restore();
}
function drawShop() {
  const el = $('shop'), me = state?.players[you];
  if (state?.phase !== 'city') { shop = null; door = null; bag = false; }
  el.hidden = !shop && !bag; if (el.hidden) { shopKey = ''; return; }
  const key = JSON.stringify([bag, shop?.id, me.pocket, me.bowLv, me.godHp, me.godStr, me.backpack, me.caught, me.potions, me.money, me.weapons, me.armor, me.bow, me.arrows, me.godHead, me.heart, me.cursed, me.train, me.reps, me.body, me.ores, page, tab, hand]);
  if (key === shopKey) return; shopKey = key;
  if (bag) { el.className = 'panel bag'; el.innerHTML = bagHtml(me); drawDoll(me); return; }
  if (shop.id === 'upgrade') { el.className = 'panel'; el.innerHTML = upgradeHtml(me); return; }
  if (shop.id === 'alch' && tab === HEAL_TAB) { el.className = 'panel'; el.innerHTML = healHtml(me); return; }
  const stock = !!STOCK[shop.id];
  el.className = 'panel' + (stock ? ' smith' : '');
  el.innerHTML = stock ? itemShop(shop, me) : shop.id === 'witch' ? witchHtml(me) : shop.id === 'train' ? trainHtml(me) : sellHtml(me);
}
$('shop').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('close' in b.dataset) { shop = null; bag = false; return ui(); }
  if (b.dataset.mend) { send({ t: 'mend', part: b.dataset.mend }); return; }
  if (b.dataset.merge) return startRitual(b.dataset.merge, b.dataset.side || 'armL');
  if (b.dataset.drag === 'pocket') { send({ t: 'drag', from: 'pocket', to: 'bag' }); return; }
  if (b.dataset.upgrade) { send({ t: 'upgrade', where: b.dataset.upgrade }); play('metal'); return; }
  if (b.dataset.off) { send({ t: 'unequip', slot: b.dataset.off }); return; }
  if (b.dataset.use) { send({ t: 'equip', index: +b.dataset.use, side: b.dataset.side }); return; }
  if ('swaphands' in b.dataset) { send({ t: 'handswap' }); return; }
  if (b.dataset.train) { const k = b.dataset.train; training = { kind: k, rep: -1e9, level: state.players[you].train[k], up: -1e9 }; shop = null; b.blur(); return ui(); }
  if (b.dataset.ore) send({ t: 'sellore', kind: b.dataset.ore, all: !!b.dataset.all });
  else if ('page' in b.dataset) page = +b.dataset.page;
  else if ('tab' in b.dataset) { tab = +b.dataset.tab; page = 0; }
  else if ('hand' in b.dataset) hand = hand === 'L' ? 'R' : 'L';
  else if (b.dataset.sell) send({ t: 'sell', item: b.dataset.sell, side: b.dataset.side });
  else send({ t: 'buy', shop: shop.id, item: b.dataset.id, side: b.dataset.side });
  b.blur(); ui();
};

// drag and drop on the equipment screen
$('shop').addEventListener('dragstart', e => { const b = e.target.closest?.('[data-drag]'); if (b) { e.dataTransfer.setData('text/plain', b.dataset.drag); e.dataTransfer.effectAllowed = 'move'; } });
const dropAt = e => e.target.closest?.('[data-drop]');
$('shop').addEventListener('dragover', e => { const d = dropAt(e); if (d && d.dataset.drop !== 'second') { e.preventDefault(); d.classList.add('over'); } });
$('shop').addEventListener('dragleave', e => dropAt(e)?.classList.remove('over'));
$('shop').addEventListener('drop', e => {
  const d = dropAt(e), from = e.dataTransfer.getData('text/plain');
  e.preventDefault(); if (!d || !from) return;
  d.classList.remove('over');
  if (!(from.startsWith('bag:') && d.dataset.drop === 'bag')) { send({ t: 'drag', from, to: d.dataset.drop }); play('wood'); }
});

function startRitual(kind, side) {
  const l = state.players[you], after = structuredClone(l);
  if (kind === 'horse') { after.body.legL = after.body.legR = 'horse'; delete after.armor.greaves; delete after.armor.boots; }
  else { after.body[side] = 'rot'; after.weapons[side] = null; }
  ritual = { kind, side, at: performance.now(), before: structuredClone(l), after, done: new Set() };
  shop = null; for (const k in keys) keys[k] = false; send({ t: 'merge', kind, side: side === 'armR' ? 'armR' : 'armL' }); ui();
}
// your character as the operation scene draws it
function ritualPlayer(look) {
  const centaur = isCentaur(look), h = centaur ? 65 : 45;
  const arms = { armL: [1.9, 'fist'], armR: [1.2, 'fist'] };
  for (const side of ['armL', 'armR']) if (!look.body[side] || look.without === side) delete arms[side];
  drawFighter(ctx, { x: 0, y: -h, h, f: -1, g: true, vx: 0, an: 0, frame: 0, dead: false, bow: false, noLabel: true, z: 0, act: null, upper: look.upper, without: look.without,
    parts: Object.fromEntries(PARTS.map(p => [p, look.body[p] ? 1 : 0])), arms }, look, you, false);
}
// ---- HUD ----
function ui() {
  if (!state) return;
  const over = state.phase === 'over', menu = $('menu');
  menu.hidden = !(state.phase === 'lobby' || over);
  if (over && !menu.dataset.over) { menu.dataset.over = 1; menu.innerHTML = `<h1>${state.champion === you ? 'Victory!' : 'Defeat'}</h1><p>Final score ${state.players[you].score} : ${state.players[1 - you]?.score}</p><button id="again">Rematch</button>`; $('again').onclick = () => send({ t: 'rematch' }); }
  if (!over) delete menu.dataset.over;
  drawShop(); hud();
}
function healthArt() {
  const css = document.createElement('style'), pic = (sel, name) => `${sel}{background-image:url(${spriteUrl(name)})}`;
  css.textContent = pic('.hbar .empty', 'hp_empty') + pic('.hbar .full', 'hp_full') + ['head', 'torso', 'arm', 'leg'].map(n => pic('.ico.' + n, 'hp_' + n)).join('');
  document.head.append(css);
}
function hud() {
  if (!state || state.players.length < 2) return;
  const snap = snaps.at(-1)?.f;
  const card = i => {
    const inBoss = boss && i === you, l = inBoss ? boss.l : state.players[i], s = inBoss ? boss.snaps.at(-1).f[0] : snap?.[i];
    const limbs = ['head', 'armL', 'legL', 'torso', 'armR', 'legR'].map(p => {
      const d = l.body[p] && BODY[p.replace(/[LR]$/, '')][l.body[p]];
      const max = d ? partMax(l, p) : 0, hp = s ? s.parts[p] : max;
      const pct = max && hp > 0 ? Math.max(1, Math.round(100 * hp / max)) : 0;
      const tone = pct > 60 ? 'good' : pct > 25 ? 'hurt' : pct ? 'low' : 'lost';
      return `<div class="limb ${p} ${tone}" title="${PART_NAMES[p]}"><i class="ico ${p.replace(/[LR]$/, '')}${p.endsWith('R') ? ' flip' : ''}"></i><b>${pct}%</b><small>${PART_NAMES[p].replace('Left', 'L').replace('Right', 'R')}</small></div>`;
    }).join('');
    const hp = s ? Math.max(0, s.hp) : null, max = s ? s.max : 0, ratio = s ? hp / max : 1;
    const health = `<div class="health"><div class="hbar"><i class="empty"></i><i class="full" style="clip-path:inset(0 ${ratio >= 1 ? 0 : ratio <= 0 ? 100 : (100 - (11 + 55 * ratio) / .8).toFixed(1)}% 0 0)"></i><span>${s ? `${hp} / ${max}` : ''}</span></div><div class="limbs">${limbs}</div></div>`;
    const hand = side => { const w = l.weapons[side]; const t = w && w.dur > 0 ? `${lvName(WEAPONS[w.type].name, w.lv)}${w.type === 'ak47' ? '' : ' ' + Math.ceil(w.dur)}${liftNote(l, side, w.type)}` : 'Fist'; return (s?.act === side ? '▶' : '') + (side === 'armL' ? 'L: ' : 'R: ') + t; };
    const armor = Object.entries(l.armor).map(([k, a]) => `${ARMOR[a.type].name}${k.startsWith('bracers') ? ' ' + k.slice(-1) : ''} ${Math.ceil(a.dur)}`).join(', ') || 'none';
    return `<div class="p">${i === you ? 'YOU' : 'RIVAL'} <span class="money">${l.money}</span> potions ${l.potions.heal}${l.mana ? ' · magic ' + l.mana : ''}${l.focus ? ' · control ' + l.focus : ''}${l.bow ? ' · arrows ' + l.arrows : ''}${l.godHead ? " · god's head" : ''}${l.heart ? ' · devil heart' : ''}${l.cursed ? ` · cursed -${Math.round(100 - 100 * cursed(l))}%` : ''}
      ${health}<div>${hand('armL')} | ${hand('armR')}<br>Weight ${weightOf(l)} kg · ${s?.bow ? '▶BOW · ' : ''}Armor: ${armor}${Object.values(l.ores).some(n => n) ? '<br>Ores: ' + Object.entries(l.ores).filter(([, n]) => n).map(([k, n]) => `${n} ${ORES[k].name.replace(' ore', '')}`).join(', ') : ''}</div></div>`;
  };
  const slow = who => `${who}<br>${state.time}s (slow ×¼)`;
  const rivals = state.away === 1 - you && { pig: 'Rival fights the pig mafia', ambush: 'Rival was ambushed' }[state.awayKind];
  const mid = state.paused ? 'Rival disconnected…' : boss ? slow({ pig: 'PIG MAFIA', ambush: 'AMBUSH' }[boss.kind] || 'BOSS FIGHT') : rivals ? slow(rivals) : state.knight?.by === 1 - you ? slow('Rival fights the knight') : state.away === 1 - you && state.god.owner === 1 - you && quest().stage !== 'fight' ? slow('Rival is in the mountains') : quest().stage === 'fight' ? slow('Rival fights the troll') : state.phase === 'city' ? `City<br>${state.time}s` : state.phase === 'result' ? (state.winner === you ? 'You win the fight!' : 'You lost the fight') : state.phase === 'arena' ? 'FIGHT!' : 'Finished';
  $('hud').innerHTML = card(0) + `<div class="mid">${state.players[0].score} : ${state.players[1].score}<br>${mid}<br><small>Room ${code}</small></div>` + card(1);
}
setInterval(() => { hud(); readyButton(); abilities(); if (shop?.panel && nearShop()?.id !== shop.id) { shop = null; ui(); } }, 200);

// ---- start the fight early ----
$('ready').onclick = e => { e.currentTarget.blur(); send({ t: 'ready' }); };
function readyButton() {
  const el = $('ready');
  el.hidden = !(state?.phase === 'city' && state.players.length === 2 && !boss && !bag && !shop && !door && !working());
  if (el.hidden) return;
  const mine = state.ready?.[you], theirs = state.ready?.[1 - you], waiting = state.away >= 0 || quest().stage === 'fight';
  const text = waiting ? 'Fight early: wait for the boss fight to end' : mine ? (theirs ? 'Starting…' : 'Waiting for your rival (Y: cancel)') : theirs ? 'Rival wants to fight now! Agree (Y)' : 'Start the fight early (Y)';
  if (el.textContent !== text) el.textContent = text;
  el.className = mine ? 'on' : theirs ? 'asked' : '';
}

// ---- the huge announcement after a fight ----
let bannerTimer;
function announce(m) {
  const done = m.phase === 'result' || m.phase === 'over', was = state?.phase === 'result' || state?.phase === 'over';
  if (!done) { if (was) $('banner').hidden = true; return; }
  if (was || !state) return;
  const w = m.phase === 'over' ? m.champion : m.winner; if (w === null) return;
  const won = w === you, el = $('banner'), score = `${m.players[0].score} : ${m.players[1]?.score ?? 0}`;
  el.innerHTML = `<h1>${won ? 'VICTORY!' : 'DEFEAT'}</h1><p>${m.phase === 'over' ? (won ? 'You are the champion of the arena' : 'Your rival is the champion') : won ? 'You won the fight' : 'Your rival won the fight'} · ${score}</p>`;
  el.className = won ? 'won' : 'lost'; el.hidden = false; fanfare(won);
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => el.hidden = true, 6000);
}

// ---- round ability buttons on the side of the screen ----
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="#f4e3c1" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const GLYPH = {
  kick: svg('<path d="M9 3v8l8 5h4M9 11l-5 8"/><path d="M17 10l3-2M18 13h3"/>'),
  dash: svg('<path d="M11 5l7 7-7 7M17 12H8M5 8H2M6 16H2"/>'),
  swap: svg('<path d="M4 9h14l-4-4M20 15H6l4 4"/>'),
  bag: svg('<path d="M6 9h12l1 11H5zM9 9V6a3 3 0 016 0v3"/>'),
  use: svg('<path d="M9 12V4.5a1.5 1.5 0 013 0V11m0-2a1.5 1.5 0 013 0v3m0-2a1.5 1.5 0 013 0v5a6 6 0 01-6 6h-1a5 5 0 01-4-2l-3-4c-1-2 1-3 2-2l3 2"/>'),
  music: svg('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
  mute: svg('<path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6"/>'),
};
const icon = src => `<img src="${src}" alt="">`;
let abilityKey = '';
function abilities() {
  const el = $('abilities'), l = boss ? boss.l : state?.players[you], fighting = battling();
  if (!l || !(fighting || state.phase === 'city') || !art('arrow')) { el.hidden = true; abilityKey = ''; return; }
  el.hidden = false;
  const list = []; // [key code, picture, key shown, name, count]
  if (fighting) {
    if (l.body.legL || l.body.legR) list.push(['kick', GLYPH.kick, 'RMB', 'Kick'], ['KeyQ', GLYPH.dash, 'Q', 'Dash']);
    list.push(['KeyX', GLYPH.swap, 'X', 'Switch hand']);
    if (l.bow) list.push(['KeyF', icon(itemIcon('bow')), 'F', 'Bow', l.arrows]);
    if (Object.values(l.weapons).some(w => w?.type === 'goblin_blade' && w.dur > 0)) list.push(['KeyG', icon(itemIcon('goblin_blade')), 'G', 'Summon skeletons']);
    if (rootArm(l)) list.push(['KeyR', icon(url('rot')), 'R', 'Roots']);
    if (l.godHead) list.push(['KeyT', icon(url('god_head')), 'T', "God's head"]);
    if (l.potions.heal) list.push(['KeyH', icon(url('pot_heal')), 'H', 'Heal', l.potions.heal]);
    if (l.pocket && ['weapon', 'potion'].includes(l.pocket.kind)) list.push(['Digit6', icon(describe(l.pocket).pic), '6', 'Free square']);
  } else {
    list.push(['KeyE', GLYPH.use, 'E', 'Use / talk'], ['KeyI', GLYPH.bag, 'I', 'Equipment']);
  }
  list.push(['KeyM', isMuted() ? GLYPH.mute : GLYPH.music, 'M', 'Music on / off']);
  const key = JSON.stringify(list.map(a => [a[0], a[2], a[4], a[1].length]));
  if (key === abilityKey) return; abilityKey = key;
  el.innerHTML = list.map(([code, pic, k, name, n]) => `<button data-code="${code}" title="${name} (${k})">${pic}<b>${k}</b>${n !== undefined ? `<i>${n}</i>` : ''}</button>`).join('');
}
$('abilities').addEventListener('pointerdown', e => {
  const b = e.target.closest('button'); if (!b) return;
  e.preventDefault(); unlock();
  if (b.dataset.code === 'kick') return send({ t: 'kick' });
  dispatchEvent(new KeyboardEvent('keydown', { code: b.dataset.code })); dispatchEvent(new KeyboardEvent('keyup', { code: b.dataset.code }));
});

// ---- the secret god panel ----
function openGod() {
  if (!state || !(state.phase === 'city' || state.phase === 'arena')) return;
  bag = false; shop = shop?.panel ? null : shop; for (const k in keys) keys[k] = false; fire = false; sendInput(); ui();
  $('god').hidden = false;
}
$('god').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const god = extra => send({ t: 'god', code: GOD_CODE, ...extra });
  if (b.dataset.god === 'ak') god({ give: 'ak47' });
  if (b.dataset.god === 'set') god({ hp: +$('godHp').value || undefined, str: +$('godStr').value || undefined });
  if (b.dataset.god === 'reset') god({ reset: true });
  if (b.dataset.god === 'close') $('god').hidden = true;
  b.blur();
};

// ---- render with snapshot interpolation ----
const lerp = (a, b, t) => a + (b - a) * t;
function between(list) { // the two pictures around the moment being shown, and how far from one to the other
  const t = performance.now() - DELAY;
  let i = list.length - 1; while (i > 0 && list[i - 1].at >= t) i--;
  const b = list[i], a = list[i - 1] || b;
  return [a, b, !b || b.at === a.at ? 1 : Math.max(0, Math.min(1, (t - a.at) / (b.at - a.at)))];
}
function sample(snaps) {
  const [a, b, k] = between(snaps);
  if (!b) return null;
  return b.f.map((n, j) => {
    const o = a.f[j];
    const arms = Object.fromEntries(Object.entries(n.arms).map(([s, [ang, w]]) => [s, [o.arms[s] ? lerp(o.arms[s][0], ang, k) : ang, w]]));
    return { ...n, x: lerp(o.x, n.x, k), z: lerp(o.z, n.z, k), y: lerp(o.y, n.y, k), an: lerp(o.an, n.an, k), arms };
  });
}
// Your own arm follows the mouse immediately; the server still decides what it hits.
let own = null;
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
function predictArm(s, t) {
  const side = s.act, server = mine().arms[side];
  if (!server || s.dead || s.down || s.bow || state.phase === 'result') { own = null; return s; }
  const l = state.players[you], def = WEAPONS[server[1]] || WEAPONS.fist, kind = l.body[side] || 'flesh';
  const lift = lifting(armStrength(l, side), server[1]), max = def.speed * liftSpeed(lift);
  let target = Math.atan2(mouse.y - (s.y + s.z - 35), mouse.x + (state.phase === 'city' && !boss ? cam : 0) - (s.x + (side === 'armL' ? -18 : 18)));
  if (lift === 'cant') target = dragged(target, s.f);
  if (!own || own.side !== side) own = { side, a: server[0], t };
  const dt = Math.min(0.05, (t - own.t) / 1000); own.t = t;
  own.a += Math.max(-max, Math.min(max, wrapAngle(target - own.a) * 30)) * dt;
  const off = wrapAngle(own.a - server[0]); // never stray far from the real arm (it may be blocked)
  if (Math.abs(off) > 1.6) own.a = server[0] + Math.sign(off) * 1.6;
  return { ...s, arms: { ...s.arms, [side]: [own.a, server[1]] } };
}
// faded copies trail behind a dashing fighter
function fighter(s, l, i, me) {
  if (s.dash) for (let k = 3; k; k--) { ctx.save(); ctx.globalAlpha *= 0.12 * (4 - k); drawFighter(ctx, { ...s, x: s.x - s.dash * k * 30, noLabel: true }, l, i, false); ctx.restore(); }
  if ((s.fury || s.devil) && !s.dead) { // golden: fed by the golden spear; red: back from the dead
    ctx.save(); ctx.globalAlpha *= 0.35 + Math.sin(performance.now() / 90) * 0.12; ctx.fillStyle = s.fury ? '#ffe03a' : '#ff2a2a';
    ctx.beginPath(); ctx.ellipse(s.x, s.y + s.z - 20, 34, 62, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  drawFighter(ctx, s, l, i, me);
}
const TOP_BACK = WORLD.ground + LANE.min - 16;
let flying = null, told = false;
// you, seen while hanging on the golem or standing on his shoulder
function climber(x, y, hand, scale = 1.7) {
  const l = boss.l, up = k => !hand ? -1.57 : (k === 'armL') === (hand === 'a') ? -1.7 : -0.5;
  const arms = Object.fromEntries(Object.keys(boss.snaps.at(-1).f[0].arms).map(k => [k, [up(k) - (k === 'armL' ? 0.25 : -0.25), 'fist']]));
  const h = isCentaur(l) ? 65 : 45, me = boss.snaps.at(-1).f[0];
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  drawFighter(ctx, { ...me, x: 0, y: -h, z: 0, h, f: 1, g: true, vx: 0, an: 0, down: 0, dead: false, bow: false, noLabel: true, rooted: 0, kick: 0, dash: 0, arms }, l, you, true);
  ctx.restore();
}
function mountainFrame(t) {
  const list = boss.snaps, b = list.at(-1), prev = list.at(-2) || b, mt = b.mt, was = prev.mt, l = boss.l;
  const [pa, pb, k] = between(list);
  const me = sample(list)[0];
  if (mt.phase === 'climb') { M.drawClimb(ctx, mt.climb, t, climber); return; }
  if (mt.phase === 'throw') {
    if (flying) flying.p = Math.min(1, (t - flying.at) / 700);
    M.drawThrow(ctx, t, flying, (x, y) => climber(x, y, flying ? 'a' : null));
    if (toast && t - toast.at < 1500) { ctx.fillStyle = '#ea5648'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText(toast.text, 480, 440); }
    return;
  }
  const shake = Math.max(0, 1 - (t - quake) / 350) * 9;
  ctx.save(); ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  M.drawPlace(ctx); M.drawThrone(ctx);
  blood([], []);
  const golems = mt.golems.map((g, i) => ({ ...g, x: pa.mt.golems[i] && pb.mt.golems[i] ? lerp(pa.mt.golems[i].x, pb.mt.golems[i].x, k) : g.x, z: pa.mt.golems[i] && pb.mt.golems[i] ? lerp(pa.mt.golems[i].z, pb.mt.golems[i].z, k) : g.z }));
  const god = mt.god && { ...mt.god, x: pa.mt.god && pb.mt.god ? lerp(pa.mt.god.x, pb.mt.god.x, k) : mt.god.x, z: pa.mt.god && pb.mt.god ? lerp(pa.mt.god.z, pb.mt.god.z, k) : mt.god.z };
  const attack = mt.atk && golems[mt.atk.g] ? mt.atk : null;
  if (attack) M.golemWarning(ctx, golems[attack.g], attack, t);
  const fighterNow = () => {
    ctx.fillStyle = 'rgba(10,5,15,0.3)'; ctx.beginPath(); ctx.ellipse(me.x, WORLD.ground + me.z, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
    fighter(predictArm(me, t), l, you, true);
    if (mt.has) M.drawRune(ctx, me.x, me.y + me.z - 100, 0.6, t);
  };
  const things = [[me.z, fighterNow], ...(b.sk || []).map(s => [s[1], () => Q.drawSkeleton(ctx, s, t)])];
  if (mt.phase === 'link' || mt.phase === 'fight') golems.forEach((g, i) => things.push([g.z, () => M.drawGolem(ctx, g, attack?.g === i ? attack : null, t, Math.abs(g.x - (was.golems[i]?.x ?? g.x)) > 0.1)]));
  if (mt.box) things.push([mt.box.z, () => M.drawBox(ctx, mt.box, t)]);
  if (mt.rune) things.push([mt.rune.z, () => M.drawRune(ctx, mt.rune.x, WORLD.ground + mt.rune.z, 1.1, t)]);
  if (god) things.push([god.z, () => M.drawGod(ctx, god, t)]);
  if (mt.phase === 'absorb' || mt.phase === 'choice') { // the old man walks in, takes the throne and takes it all back
    const p = mt.phase === 'choice' ? 9 : mt.pt, y = TOP_BACK + 14, throne = { x: 480, y: 26, z: y - WORLD.ground, face: 1, st: 'idle', t: 0 };
    golems.forEach(g => things.push([g.z, () => M.drawGolem(ctx, g, null, t, false)]));
    things.push([-99, () => {
      if (p < 2.4) {
        const x = lerp(-40, 480, Math.min(1, p / 1.4)), s = art('oldman'), w = s.width / s.u * 2.2, h = s.height / s.u * 2.2;
        ctx.drawImage(s, x - w / 2, y - h - 36 + (p < 1.4 ? Math.sin(t / 90) * 3 : 0), w, h);
        if (p > 1.4) for (const g of golems) M.drawLink(ctx, g.x, WORLD.ground + g.z - 40, x, y - 80, t);
      } else M.drawGod(ctx, throne, t);
      if (p > 2.2 && p < 2.8) { ctx.fillStyle = `rgba(255,255,255,${1 - Math.abs(p - 2.4) * 2.5})`; ctx.fillRect(0, 0, WORLD.w, WORLD.h); }
    }]);
  }
  if (mt.head) things.push([mt.head.z, () => {
    M.drawGodHead(ctx, mt.head.x, WORLD.ground + mt.head.z, 2.2);
    if (Math.abs(me.x - mt.head.x) < 100) button(mt.head.x, WORLD.ground + mt.head.z - 140);
  }]);
  for (const [x, z, dir] of b.rt) roots(ctx, x, WORLD.ground + z, dir);
  for (const [, paint] of things.sort((a, c) => a[0] - c[0])) paint();
  if (mt.phase === 'link' && golems.length === 2) M.drawLink(ctx, golems[0].x, WORLD.ground + golems[0].z - 150, golems[1].x, WORLD.ground + golems[1].z - 150, t);
  for (const [x, y, a, kind] of b.ar) drawShot(ctx, x, y, a, kind);
  if (mt.phase === 'god') { M.godWarningAndThunder(ctx, god, t); M.drawEnergyWaves(ctx, b.wv); }
  else Q.drawRocks(ctx, [], b.wv, t);
  M.drawBolts(ctx, b.bl);
  ctx.restore();
  M.drawBars(ctx, mt, mt.left);
  ctx.textAlign = 'center'; ctx.font = 'bold 17px monospace';
  const tip = text => { ctx.fillStyle = '#15151f'; ctx.fillText(text, 482, 522); ctx.fillStyle = '#ffe03a'; ctx.fillText(text, 480, 520); };
  if (mt.phase === 'link') {
    const near = golems.some(g => Math.abs(me.x - g.x) < 130 && Math.abs(me.z - g.z) <= 45);
    tip(mt.box ? 'The golems are linked: nothing hurts them. Smash the box!' : !mt.has ? 'Take the red rune' : near ? 'E: climb the golem' : 'Get close to a golem and climb it');
    if (mt.has && near) button(me.x, WORLD.ground + me.z - 190);
  }
  if (mt.phase === 'fight' && b.mt.pt < 3) tip('The line is cut! Now they can be hurt.');
  if ((god?.st === 'stun')) { ctx.fillStyle = '#ffe03a'; ctx.fillText('NOW HIT HIM!', 480, 154); }
  if (mt.phase === 'loot') tip(mt.took ? 'His head is yours.' : "Take the god's head (E)");
  if (mt.phase === 'choice') {
    if (!told) { told = true; say('god_lie'); }
    if (!dialog) {
      for (const [x, label, help, color] of [[140, '1: Fight the god', 'win his head', '#8b3f5c'], [500, '2: Go home', 'with nothing', '#43434f']]) {
        ctx.fillStyle = '#15151f'; ctx.fillRect(x, 250, 320, 70); ctx.fillStyle = color; ctx.fillRect(x + 4, 254, 312, 62);
        ctx.fillStyle = '#f4e3c1'; ctx.font = 'bold 22px monospace'; ctx.fillText(label, x + 160, 282); ctx.font = 'bold 13px monospace'; ctx.fillText(help, x + 160, 303);
      }
    }
  }
  if (me.dead) { ctx.fillStyle = '#ea5648'; ctx.font = 'bold 44px monospace'; ctx.fillText('KNOCKED OUT', 480, 230); }
}
function knightFrame(t) {
  const list = boss.snaps, b = list.at(-1), l = boss.l, me = sample(list)[0];
  const shake = Math.max(0, 1 - (t - quake) / 350) * 9;
  ctx.save(); ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  K.drawKnightFight(ctx, b, between(list), t, me, () => {
    ctx.fillStyle = 'rgba(10,5,15,0.4)'; ctx.beginPath(); ctx.ellipse(me.x, WORLD.ground + me.z, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
    fighter(predictArm(me, t), l, you, true);
  }, (b.sk || []).map(s => [s[1], () => Q.drawSkeleton(ctx, s, t)]));
  blood([], []);
  for (const [x, z, dir] of b.rt) roots(ctx, x, WORLD.ground + z, dir);
  for (const [x, y, a, kind] of b.ar) drawShot(ctx, x, y, a, kind);
  ctx.restore();
  K.drawKnightBars(ctx, b.kn, b.left);
  if (me.dead) { ctx.textAlign = 'center'; ctx.fillStyle = '#ea5648'; ctx.font = 'bold 44px monospace'; ctx.fillText('KNOCKED OUT', 480, 230); }
}
function packFrame(t) {
  const list = boss.snaps, b = list.at(-1), l = boss.l, me = sample(list)[0], [pa, pb, k] = between(list);
  const was = new Map(pa.fo.map(f => [f[0], f])), is = new Map(pb.fo.map(f => [f[0], f]));
  const foes = b.fo.map(f => {
    const [id, kind, x, y, z, face, st, ft, hp] = f, a = was.get(id) || f, c = is.get(id) || f;
    return { id, kind, x: lerp(a[2], c[2], k), y: lerp(a[3], c[3], k), z: lerp(a[4], c[4], k), face, st, t: ft, hp, x0: x, y0: y, z0: z };
  }).filter(f => f.st !== 'dead' || f.t < 2);
  const shake = Math.max(0, 1 - (t - quake) / 350) * 9;
  ctx.save(); ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  F.drawPackPlace(ctx, boss.kind);
  blood([], []);
  const things = [...foes.map(f => [f.z, () => F.drawFoe(ctx, f, t)]), [me.z, () => {
    ctx.fillStyle = 'rgba(10,5,15,0.4)'; ctx.beginPath(); ctx.ellipse(me.x, WORLD.ground + me.z, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
    fighter(predictArm(me, t), l, you, true); }],
    ...(b.sk || []).map(s => [s[1], () => Q.drawSkeleton(ctx, s, t)])];
  for (const [x, z, dir] of b.rt) roots(ctx, x, WORLD.ground + z, dir);
  for (const [, paint] of things.sort((a, c) => a[0] - c[0])) paint();
  for (const [x, y, a, kind] of b.ar) drawShot(ctx, x, y, a, kind);
  F.drawBullets(ctx, b.bl); F.drawShocks(ctx, b.sw, t);
  ctx.restore();
  F.drawPackBars(ctx, boss.kind, foes, b.left, t);
  ctx.textAlign = 'center';
  if (boss.kind === 'ambush' && t - boss.since < 1300) { ctx.fillStyle = '#ffe03a'; ctx.font = 'bold 54px monospace'; ctx.fillText('AMBUSH!', 480, 170); }
  if (me.dead) { ctx.fillStyle = '#ea5648'; ctx.font = 'bold 44px monospace'; ctx.fillText('KNOCKED OUT', 480, 230); }
}
function bossFrame(t) {
  const list = boss.snaps, b = list.at(-1), prev = list.at(-2) || b, l = boss.l;
  const me = sample(list)[0], [pa, pb, k] = between(list);
  const tr = { ...b.tr, x: lerp(pa.tr.x, pb.tr.x, k), y: lerp(pa.tr.y, pb.tr.y, k), z: lerp(pa.tr.z, pb.tr.z, k), headGone: true };
  const shake = Math.max(0, 1 - (t - quake) / 350) * 9;
  ctx.save(); ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  Q.drawHall(ctx);
  Q.drawExitDoor(ctx, b.took);
  Q.drawWarning(ctx, tr, t);
  blood([], []);
  const troll = () => {
    Q.drawTroll(ctx, tr, t, Math.abs(b.tr.x - prev.tr.x) > 0.5 && (tr.st === 'idle' || tr.st === 'go'));
    if (tr.st === 'dead' && !b.took) { // the head rolls off
      const roll = Math.min(1, tr.t / 0.9), x = lerp(tr.x, tr.head, roll), y = WORLD.ground + tr.z - 58 - (1 - roll) * 190;
      for (const part of ['troll_head', 'troll_jaw']) ctx.drawImage(art(part), x - 39, y, 78, 59);
      if (roll === 1 && Math.abs(me.x - tr.head) < 100) button(tr.head, y - 40);
      else if (roll === 1) { ctx.fillStyle = '#ffe03a'; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center'; ctx.fillText('▼', tr.head, y - 8 + Math.sin(t / 150) * 5); }
    }
  };
  // whoever stands further down the screen covers whoever is behind
  const things = [[tr.z, troll], [me.z, () => {
    ctx.fillStyle = 'rgba(10,5,15,0.4)'; ctx.beginPath(); ctx.ellipse(me.x, WORLD.ground + me.z, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
    fighter(carrying(predictArm(me, t), you), l, you, true); }],
    ...(b.sk || []).map(s => [s[1], () => Q.drawSkeleton(ctx, s, t)])];
  for (const [x, z, dir] of b.rt) roots(ctx, x, WORLD.ground + z, dir);
  for (const [, paint] of things.sort((a, c) => a[0] - c[0])) paint();
  for (const [x, y, a, kind] of b.ar) drawShot(ctx, x, y, a, kind);
  Q.drawRocks(ctx, b.rk, b.wv, t);
  F.drawShocks(ctx, b.sw, t);
  ctx.restore();
  if (tr.st !== 'dead') Q.drawBossBar(ctx, tr, b.left);
  ctx.textAlign = 'center'; ctx.font = 'bold 18px monospace';
  if (tr.st === 'stun') { ctx.fillStyle = '#ffe03a'; ctx.fillText('NOW HIT HIM!', 480, 110); }
  if (tr.st === 'dead') { ctx.fillStyle = '#ffe03a'; ctx.fillText(b.took ? 'Take the head out through the door on the left (E)' : 'The troll is dead. Take his head! (E)', 480, 100); if (b.took && me.x < 130) button(60, WORLD.ground - 210); }
  if (me.dead) { ctx.fillStyle = '#ea5648'; ctx.font = 'bold 44px monospace'; ctx.fillText('KNOCKED OUT', 480, 230); }
}
// people standing around breathe too
function breathe(x, phase, t, paint) {
  ctx.save(); ctx.translate(x, WORLD.ground); ctx.scale(1, 1 + 0.012 * Math.sin(t / 460 + phase)); ctx.translate(-x, -WORLD.ground); paint(); ctx.restore();
}
function frame() {
  prompt = null;
  if (state) repHud();
  const f = state && sample(snaps), t = performance.now();
  const step = Math.min(0.05, (t - (lastFrame || t)) / 1000); lastFrame = t;
  if (boss) boss.kind === 'mountain' ? mountainFrame(t) : boss.kind === 'knight' ? knightFrame(t) : boss.kind === 'troll' ? bossFrame(t) : packFrame(t);
  else if (inRoom()) {
    if (!['cave', 'deep', 'master'].includes(door.shop.id)) drawInterior(ctx, door.shop);
    const dt = Math.min(0.05, (t - (room.t || t)) / 1000); room.t = t;
    const dir = shop || training || ritual || bag || performance.now() - unlockAt < Q.UNLOCK.end * 1000 || (door.shop.id === 'cave' && climb) ? 0 : (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
    const [lo, hi] = door.shop.id !== 'cave' ? [door.shop.talk - 60, 900] : [40, 920];
    room.x = Math.max(lo, Math.min(hi, room.x + dir * (keys.run ? 420 : 280) * dt));
    if (dir) room.dir = dir;
    if (ritual) {
      const age = (t - ritual.at) / 1000;
      ritualScene(ctx, ritual, age, ritualPlayer, play);
      if (age > RITUAL.end) { ritual = null; ui(); }
    } else if (f) {
      const l = state.players[you];
      if (door.shop.id === 'cave') caveFrame(t, f[you], dir, dt);
      else if (door.shop.id === 'master') G.drawLesson(ctx, t, l, mini);
      else if (door.shop.id === 'deep') {
        ctx.fillStyle = '#15111f'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
        if (deep) {
          if (!bag) D.walkDeep(deep, keys, step);
          D.drawDeep(ctx, t, deep, f[you], l, you, mouse, MINE_TIME * 1000);
          if (D.atExit(deep)) button(480, 90);
        }
        if (toast && t - toast.at < 3000) { ctx.fillStyle = '#272736'; ctx.fillRect(230, 46, 500, 30); ctx.fillStyle = '#8fde5d'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center'; ctx.fillText(toast.text, 480, 66); }
      }
      else if (training) {
        const p = Math.min(1, (t - training.rep) / (REP_TIME * 1000));
        drawExercise(ctx, training.kind, p < 1 ? p : 0, l, f[you], 560, 478);
        ctx.textAlign = 'center'; ctx.fillStyle = '#f4e3c1'; ctx.font = 'bold 20px monospace'; ctx.fillText(TRAIN[training.kind].name, 480, 60);
        if (t - training.up < 1500) { ctx.fillStyle = '#ffe03a'; ctx.font = 'bold 40px monospace'; ctx.fillText('LEVEL UP!', 480, 130); }
      } else {
        const tall = isCentaur(l) ? 65 : 45, me = { ...f[you], x: 0, y: -tall, h: tall, run: keys.run, rooted: 0, f: room.dir, g: true, vx: dir * 3, an: room.x / 26, dead: false, bow: false, noLabel: true, z: 0,
          arms: Object.fromEntries(Object.entries(f[you].arms).map(([k, v]) => [k, [room.dir > 0 ? 1.2 : 1.9, v[1]]])) };
        ctx.save(); ctx.translate(room.x, 478); ctx.scale(door.shop.size || 2.8, door.shop.size || 2.8); drawFighter(ctx, carrying(me, you), l, you, true); ctx.restore();
        if (!shop && (nearGuy() || room.x > EXIT)) button(Math.min(800, room.x), 70);
        if (!shop && !nearGuy() && room.x <= EXIT) { ctx.fillStyle = '#f4e3c1'; ctx.textAlign = 'center'; ctx.font = 'bold 15px monospace';
          ctx.fillText(door.shop.id === 'train' ? 'Walk to the equipment' : door.shop.id === 'sell' ? 'Walk to the counter' : 'Walk to the keeper', 480, 40); }
      }
    }
  } else {
    const city = !state || state.phase === 'lobby' || state.phase === 'city';
    if (city && f) { const at = door ? door.shop.x : f[you].x, [lo, len] = BOUNDS[streetOf(at)]; cam = Math.max(lo, Math.min(lo + len - WORLD.w, at - WORLD.w / 2)); }
    else if (!city) cam = 0;
    const zone = city ? streetOf(cam) : 'town';
    if (zone === 'old') Q.drawStreet(ctx, cam); else if (zone === 'alley') Q.drawAlley(ctx, cam); else drawScene(ctx, city ? 'city' : 'arena', city ? cam : 0);
    if (f) {
      const snap = snaps.at(-1);
      ctx.save(); ctx.translate(city ? -cam : 0, 0);
      if (!city) { blood(f, snap.db || []); for (const d of snap.db || []) drawDebris(ctx, d); }
      if (!city) for (const s of f) { ctx.fillStyle = 'rgba(60,35,20,0.3)'; ctx.beginPath(); ctx.ellipse(s.x, WORLD.ground + s.z, 26, 6, 0, 0, Math.PI * 2); ctx.fill(); }
      if (city && state?.phase === 'city') {
        Q.drawArch(ctx);
        J.drawSpots(ctx, t, state.players.some(p => p.job?.id === 'pigs'));
        if (questMine() && quest().stage === 'crystal') for (const c of quest().crystals) if (searched.has(c.x)) Q.drawCrystal(ctx, c, WORLD.ground, t);
        breathe(GOBLINS.x, 0, t, () => Q.drawGoblins(ctx, t, quest().owner === null || (questMine() && quest().stage === 'head')));
        breathe(OLD_GOD.x, 2, t, () => Q.drawOldGod(ctx, t, godQuest().owner === null, ['god', 'done'].includes(godQuest().stage)));
        breathe(MASTER.x, 5, t, () => Q.drawMaster(ctx, t, maxedOut(state.players[you]) && !state.players[you].focus));
        K.drawShrine(ctx, t); breathe(KNIGHT.x, 4, t, () => K.drawStreetKnight(ctx, t, knightOpen()));
        const x = wildHorse();
        if (x !== null) { const v = horseSpeed(townTime(), you); ctx.save(); ctx.translate(x, WORLD.ground); horse(ctx, { an: x / 14, gait: Math.abs(v) < 20 ? 'stand' : Math.abs(v) > 80 ? 'run' : 'walk', dir: Math.sign(v) }); ctx.restore(); }
        drawPets(f, t);
      }
      for (const [x, z, dir] of snap.rt || []) roots(ctx, x, WORLD.ground + z, dir);
      for (const i of [1 - you, you].sort((a, b) => f[a].z - f[b].z)) { // the one in front covers the one behind
        let s = f[i];
        if (i === you && door) { // walking to the door
          const k = Math.min(1, (t - door.at) / 700);
          s = { ...s, x: lerp(door.from, door.shop.x, k), vx: k < 1 ? Math.sign(door.shop.x - door.from) * 3 : 0, an: t / 110 };
          ctx.globalAlpha = 1 - Math.max(0, (t - door.at - 600) / 400);
        } else if (s.inside) continue;
        else if (i === you) s = predictArm(s, t);
        if (city && s.job === 'pigs') J.drawFeeding(ctx, t, s, state.players[i], i, i === you);
        else fighter(city ? carrying(s, i) : s, state.players[i], i, i === you);
        ctx.globalAlpha = 1;
      }
      if (!city) { f.forEach(s => { if (s.beam !== undefined) M.drawBeam(ctx, s, s.beam, t); }); F.drawShocks(ctx, snap.sw, t); }
      const other = f[1 - you];
      const at = other.inside && (other.inside === 'master' ? MASTER.x : SHOPS.find(s => s.id === other.inside)?.x ?? Object.values(JOBS).find(j => j.inside === other.inside)?.x);
      if (at) { ctx.fillStyle = '#f4e3c1'; ctx.textAlign = 'center'; ctx.font = 'bold 13px monospace'; ctx.fillText(SHOPS.some(s => s.id === other.inside) ? 'Rival is inside' : 'Rival is working', at, 295); }
      for (const s of snap.sk || []) Q.drawSkeleton(ctx, s, t);
      const near = !door && nearShop();
      
      for (const [x, y, a, kind] of snap.ar || []) drawShot(ctx, x, y, a, kind);
      ctx.restore();
      if (nearJob() && !near) button(JOBS[nearJob()].x - cam, 210);
      else if (nearGoblins() && !dialog) button(GOBLINS.x - cam, 260);
      else if (nearOld() && !dialog) button(OLD_GOD.x - cam, 280);
      else if (nearPath()) button(MOUNTAIN_PATH.x - cam, 290);
      else if (nearKnight()) button(KNIGHT.x - cam, 250);
      else if (nearShrine()) button(SHRINE.x - cam, 260);
      else if (city && nearSpot() !== null) button(nearSpot() - cam, 250);
      else if (nearMaster() && !dialog) button(MASTER.x - cam, 230);
      else if (city && nearArch()) button(nearArch().x - cam, 190);
      if (!door && !near && nearHorse() !== null) button(nearHorse() - cam, 300);
      const job = city && working();
      if (job) {
        const work = state.players[you].job;
        if (job.id === 'pigs') G.drawCooking(ctx, t, work, mini, mouse);
        else if (job.id === 'toilet') { G.cleanUpdate(step, work, mini, mouse, keys, mouseMoved, send); G.drawToilet(ctx, t, work, mini); }
        else { J.drawWorkRoom(ctx, t, f[you], state.players[you], you); J.drawProgress(ctx, job.id, (t - jobStart) / 1000 / JOBS[job.id].time); }
        mouseMoved = false;
      }
      if (city && toast && t - toast.at < 3000) { ctx.fillStyle = '#272736'; ctx.fillRect(230, 60, 500, 30); ctx.fillStyle = '#8fde5d'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center'; ctx.fillText(toast.text, 480, 80); }
      if (city && spin && t - spin.at < K.SPIN.show) K.drawSpin(ctx, spin.result, t - spin.at);
      if (!city && f[you].offer !== undefined) {
        ctx.fillStyle = 'rgba(40,0,10,0.85)'; ctx.fillRect(120, 110, 720, 130); ctx.textAlign = 'center';
        ctx.fillStyle = '#ff5a4a'; ctx.font = 'bold 26px monospace'; ctx.fillText(`THE DEVIL'S HEART BEATS... ${Math.ceil(f[you].offer)}`, 480, 148);
        ctx.fillStyle = '#f4e3c1'; ctx.font = 'bold 14px monospace'; ctx.fillText('Now: stand up, fully healed and stronger. After this fight: -10% of every stat.', 480, 180);
        ctx.fillStyle = '#ffe03a'; ctx.font = 'bold 20px monospace'; ctx.fillText('E: sign the contract      Q: stay dead', 480, 218);
      } else if (!city && f[1 - you].offer !== undefined) { ctx.fillStyle = '#ff5a4a'; ctx.font = 'bold 20px monospace'; ctx.textAlign = 'center'; ctx.fillText('Your rival is bargaining with the devil...', 480, 130); }
      if (near) button(near.x - cam, near.panel ? 340 : 215);
      else if (door && city && isDown()) button(door.shop.x - cam, 215);
      if (city && streetOf(other.x) === streetOf(cam) && (other.x - cam < 0 || other.x - cam > WORLD.w)) { ctx.fillStyle = '#4b5bab'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText(other.x < cam ? '◀ RIVAL' : 'RIVAL ▶', other.x < cam ? 60 : 900, 40); }
    }
  }
  if (dialog) { prompt = null; Q.drawDialog(ctx, dialog); }
  // fade to black while going through the door
  const dt = door ? t - door.at : Infinity, out = t - leaving;
  const dark = dt < 1100 ? Math.max(0, (dt - 700) / 400) : dt < 1500 ? 1 - (dt - 1100) / 400 : out < 400 ? 1 - out / 400 : 0;
  if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark})`; ctx.fillRect(0, 0, WORLD.w, WORLD.h); }
  const now = performance.now();
  fx = fx.filter(e => now - e.at < 700);
  for (const e of fx) {
    const age = (now - e.at) / 700;
    ctx.globalAlpha = 1 - age; ctx.fillStyle = '#fff';
    if (e.s === 'splash') ctx.drawImage(art('splash'), e.x - 30, e.y - 24, 60, 48);
    else if (!e.blood) for (let i = 0; i < 6; i++) ctx.fillRect(e.x + Math.cos(i) * age * 40, e.y + Math.sin(i * 2) * age * 40, 4, 4);
    if (e.d || e.part) { ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#b9413f'; ctx.fillText(e.part ? `${PART_NAMES[e.part]} LOST!` : '-' + e.d, e.x, e.y - 20 - age * 30); }
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}
load().then(x => { healthArt(); frame(x); });
