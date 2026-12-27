// Synthesised impact sounds (no audio files needed). Swap in samples here later.
let ac;
export function unlock() { ac ||= new AudioContext(); ac.resume(); }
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
}
