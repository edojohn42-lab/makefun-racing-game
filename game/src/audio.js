// COASTDOWN — audio.js
// One job: sound from code. WebAudio oscillators only — no audio files,
// no network. Wind rises with speed, brakes squeal with heat, the shadow
// final carries a low drone.

let ctx = null;
let wind = null;
let windGain = null;
let squeal = null;
let squealGain = null;
let drone = null;
let droneGain = null;
// Mute must silence EVERYTHING — the loop gains and the one-shot blips.
// updateAudio receives the flag each frame; the blips need their own copy.
let blipsMuted = false;

export function setMuted(m) {
  blipsMuted = !!m;
}

export function initAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    // Wind: filtered noise loop.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 400;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(filter);
    filter.connect(windGain);
    windGain.connect(ctx.destination);
    noise.start();
    wind = noise;
    // Brake squeal: a high sine that fades in with heat.
    squeal = ctx.createOscillator();
    squeal.type = 'sine';
    squeal.frequency.value = 2400;
    squealGain = ctx.createGain();
    squealGain.gain.value = 0;
    squeal.connect(squealGain);
    squealGain.connect(ctx.destination);
    squeal.start();
    // Shadow drone: two detuned lows.
    drone = ctx.createOscillator();
    drone.type = 'sawtooth';
    drone.frequency.value = 55;
    droneGain = ctx.createGain();
    droneGain.gain.value = 0;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 220;
    drone.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(ctx.destination);
    drone.start();
  } catch {
    ctx = null; // audio is garnish; a silent game is still a game
  }
}

export function updateAudio(speedMs, heat, shadowOn, muted) {
  if (!ctx || muted) {
    if (ctx) {
      windGain.gain.value = 0;
      squealGain.gain.value = 0;
      droneGain.gain.value = 0;
    }
    return;
  }
  const speed = Math.min(1, speedMs / 70);
  windGain.gain.setTargetAtTime(speed * 0.14, ctx.currentTime, 0.1);
  const squealLevel = heat > 380 ? Math.min(0.12, ((heat - 380) / 420) * 0.12) : 0;
  squealGain.gain.setTargetAtTime(squealLevel, ctx.currentTime, 0.08);
  droneGain.gain.setTargetAtTime(shadowOn ? 0.1 : 0, ctx.currentTime, 0.4);
}

export function playBlip(freq, dur) {
  if (!ctx || blipsMuted) return;
  try {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch { /* silent */ }
}

export function playFanfare() {
  if (!ctx || blipsMuted) return;
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => playBlip(f, 0.22), i * 130);
  });
}
