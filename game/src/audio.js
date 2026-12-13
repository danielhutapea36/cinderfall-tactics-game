// Cinderfall Tactics — all sound is synthesized with WebAudio: no audio
// files, no network. A short blip per event, pitched by what happened.

let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** One short tone: frequency, seconds, shape and loudness. */
function blip(freq, seconds, type = 'sine', gain = 0.08, when = 0) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t = ac.currentTime + when;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export const sfx = {
  select() { blip(660, 0.07, 'triangle', 0.06); },
  move() { blip(440, 0.08, 'sine', 0.07); blip(554, 0.08, 'sine', 0.05, 0.06); },
  hit() { blip(180, 0.14, 'square', 0.09); blip(120, 0.18, 'sawtooth', 0.06, 0.02); },
  heal() { blip(523, 0.12, 'sine', 0.07); blip(784, 0.16, 'sine', 0.06, 0.09); },
  splash() { blip(880, 0.1, 'triangle', 0.06); blip(1174, 0.14, 'triangle', 0.05, 0.07); },
  fall() { blip(320, 0.3, 'sawtooth', 0.07); blip(160, 0.35, 'sawtooth', 0.06, 0.12); },
  turn() { blip(392, 0.09, 'triangle', 0.06); blip(523, 0.12, 'triangle', 0.06, 0.08); },
  clear() { [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.16, 'triangle', 0.07, i * 0.1)); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => blip(f, 0.22, 'triangle', 0.08, i * 0.12)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => blip(f, 0.25, 'sawtooth', 0.06, i * 0.14)); },
  error() { blip(140, 0.12, 'square', 0.06); },
};
