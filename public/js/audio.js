// Synthesised impact sounds (no audio files needed). Swap in samples here later.
let ac;
export function unlock() { ac ||= new AudioContext(); ac.resume(); startMusic(); }
function tone(freq, dur, type, vol, slide = 0.5) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
}
function noise(dur, cutoff, vol) {
  const b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = cutoff; g.gain.value = vol;
  s.connect(f).connect(g).connect(ac.destination); s.start();
}
export function play(kind) {
  if (!ac) return;
  if (kind === 'metal') { tone(1250, .25, 'square', .08, .9); tone(1870, .18, 'triangle', .1, .95); }
  else if (kind === 'wood') { tone(230, .09, 'triangle', .35); noise(.06, 900, .3); }
  else if (kind === 'blade') { noise(.1, 3500, .3); tone(140, .1, 'sine', .3); }
  else if (kind === 'flesh') { noise(.12, 600, .6); tone(90, .12, 'sine', .4); }
  else if (kind === 'lost' || kind === 'break') { noise(.35, 1500, .5); tone(200, .4, 'sawtooth', .15, .25); }
  else if (kind === 'shoot') tone(500, .12, 'triangle', .2, .3);
  else if (kind === 'cast') tone(700, .25, 'triangle', .15, 2);
  else if (kind === 'splash') noise(.2, 5000, .2);
  else if (kind === 'click') { tone(1800, .03, 'square', .5); setTimeout(() => tone(900, .06, 'square', .4), 40); }
  else if (kind === 'fall') { noise(.25, 400, .7); tone(70, .25, 'sine', .5); }
  else if (kind === 'roar') { tone(150, 1.1, 'sawtooth', .35, .45); noise(1, 500, .5); }
  else if (kind === 'quake') { noise(.45, 260, 1); tone(55, .45, 'sine', .7); }
  else if (kind === 'drink') tone(400, .3, 'sine', .15, 2.5);
  else if (kind === 'gun') { noise(.07, 2400, .5); tone(160, .07, 'square', .12, .4); }
  else if (kind === 'coin') { tone(990, .08, 'square', .08, 1); setTimeout(() => tone(1320, .18, 'square', .08, 1), 80); }
}

// ---- music: a medieval tune played by the browser itself, so there is nothing to download ----
let bus, muted = false, mood = 'town', playing = false, next = 0, step = 0, quietUntil = 0;
try { muted = localStorage.getItem('muted') === '1'; } catch {}
export const isMuted = () => muted;
export function toggleMusic() {
  muted = !muted;
  try { localStorage.setItem('muted', muted ? '1' : '0'); } catch {}
  if (bus) bus.gain.value = muted ? 0 : 1;
}
export const setMood = m => { mood = m; };
const hz = n => 440 * 2 ** ((n - 69) / 12);
// one note: a plucked lute, a soft pipe, a drone or a horn
function note(n, at, len, vol, type, attack = .01, cutoff = 2600, out = bus) {
  const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = type; o.frequency.value = hz(n); f.type = 'lowpass'; f.frequency.value = cutoff;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(f).connect(g).connect(out); o.start(at); o.stop(at + len + .05);
}
function drum(at, vol, cutoff = 220) {
  const b = ac.createBuffer(1, ac.sampleRate * .14, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = cutoff; g.gain.value = vol; s.connect(f).connect(g).connect(bus); s.start(at);
}
// 16 bars of 6 eighths in D dorian (0 = rest, -1 = hold the note before)
const TUNE = [
  74,-1,76,77,-1,76,  74,-1,72,74,-1,69,  72,-1,74,76,-1,72,  74,-1,-1,-1,-1,0,
  74,-1,76,77,-1,79,  81,-1,79,77,-1,76,  77,-1,76,74,-1,72,  74,-1,-1,-1,-1,0,
  81,-1,81,79,-1,77,  79,-1,79,77,-1,76,  77,-1,77,76,-1,74,  76,-1,-1,69,-1,0,
  74,-1,76,77,-1,79,  81,-1,83,81,-1,79,  77,-1,76,72,-1,76,  74,-1,-1,-1,-1,0,
];
const ROOTS = [50,50,48,50, 50,53,48,50, 53,48,50,45, 50,53,48,50]; // one for every bar
function beat(i, at, len) {
  const bar = Math.floor(i / 6) % ROOTS.length, k = i % 6, root = ROOTS[bar], battle = mood === 'battle';
  const n = TUNE[i % TUNE.length];
  if (n > 0) { let l = 1; while (TUNE[(i + l) % TUNE.length] === -1 && l < 6) l++; note(n, at, len * l * .95, .05, 'triangle', .04, 3200); }
  const chord = [root, root + 7, root + 12, root + 7, root + 12, root + 7];
  note(chord[k], at, len * 1.8, .035, 'sawtooth', .008, 900); // lute
  if (k === 0) { note(root - 12, at, len * 6, .045, 'sine', .15); note(root - 5, at, len * 6, .018, 'sine', .2); }
  if (k === 0) drum(at, .35);
  if (k === 3) drum(at, .18);
  if (battle && (k === 2 || k === 5)) drum(at, .16, 900);
}
function startMusic() {
  if (playing || !ac) return;
  playing = true; bus = ac.createGain(); bus.gain.value = muted ? 0 : 1; bus.connect(ac.destination);
  next = ac.currentTime + .1;
  setInterval(() => { // plan the next half second of notes
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .5) {
      const len = mood === 'battle' ? .17 : .23;
      if (next >= quietUntil) { beat(step, next, len); step++; } else step = 0;
      next += len;
    }
  }, 100);
}
// the horns after a fight: proud for the winner, low and slow for the loser. The tune waits for them.
export function fanfare(won) {
  if (!ac) return;
  const t = ac.currentTime + .05;
  quietUntil = t + 5;
  if (muted) return;
  const out = ac.createGain(); out.connect(ac.destination);
  const horn = (n, at, len) => { note(n, t + at, len, .09, 'sawtooth', .03, 1800, out); note(n - 12, t + at, len, .06, 'square', .03, 900, out); };
  if (won) {
    [[62, 0, .2], [62, .22, .2], [62, .44, .2], [69, .66, .6], [67, 1.3, .2], [69, 1.52, .2], [74, 1.76, 2.2]].forEach(a => horn(...a));
    [[78, 1.76, 2.2], [81, 1.76, 2.2], [86, 2.2, 1.8]].forEach(([n, at, len]) => note(n, t + at, len, .05, 'triangle', .05, 4000, out));
  } else [[62, 0, .6], [60, .65, .6], [58, 1.3, .6], [57, 1.95, 2]].forEach(a => horn(...a));
}
