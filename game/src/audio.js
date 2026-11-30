// EMBERVALE — sound: every effect is synthesised live with WebAudio, no audio
// files at all. The synth starts only after the player's first gesture, so
// the game stays silent (and error-free) on the title screen and in shots.
let audioCtx = null;
let masterGain = null;

export function ensureAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return true;
  }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    audioCtx = new Ctor();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.35;
    masterGain.connect(audioCtx.destination);
    return true;
  } catch {
    return false;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!audioCtx || !masterGain) return;
  const t0 = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol || 0.5, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, lowFreq) {
  if (!audioCtx || !masterGain) return;
  const t0 = audioCtx.currentTime;
  const len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq || 900;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol || 0.4, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  src.start(t0);
}

export const sfx = {
  chop() { noiseBurst(0.09, 0.5, 700); tone(140, 0.08, 'triangle', 0.4, 70); },
  mine() { tone(220, 0.07, 'square', 0.25, 110); noiseBurst(0.06, 0.35, 1600); },
  pickup() { tone(660, 0.09, 'sine', 0.4, 990); },
  eat() { tone(320, 0.1, 'sine', 0.35, 520); tone(420, 0.08, 'sine', 0.25, 640); },
  build() { tone(180, 0.12, 'triangle', 0.5, 260); tone(360, 0.16, 'sine', 0.35, 540); },
  swing() { noiseBurst(0.12, 0.22, 2400); },
  hitWolf() { tone(200, 0.12, 'sawtooth', 0.35, 90); noiseBurst(0.1, 0.3, 1200); },
  hurt() { tone(160, 0.22, 'sawtooth', 0.45, 60); },
  wolfDie() { tone(300, 0.3, 'sawtooth', 0.3, 70); },
  growl() { tone(85, 0.5, 'sawtooth', 0.22, 55); },
  dawn() { tone(523, 0.25, 'sine', 0.3); setTimeout(() => tone(659, 0.3, 'sine', 0.3), 140); setTimeout(() => tone(784, 0.4, 'sine', 0.3), 300); },
  dusk() { tone(392, 0.3, 'sine', 0.3, 300); setTimeout(() => tone(311, 0.4, 'sine', 0.28, 220), 160); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.35), i * 160)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.3), i * 200)); },
  error() { tone(140, 0.12, 'square', 0.25, 110); },
};
