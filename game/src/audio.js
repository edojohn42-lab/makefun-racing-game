// audio.js — WebAudio synth only, no audio files: wind by speed, brake squeal
// by heat, disc tick as they cool, a low drone in the shadow final.
export function createAudio() {
  let ctx = null, wind = null, windGain = null, squeal = null, squealGain = null, drone = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      // Wind: looped noise through a low-pass filter, gain follows speed.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 600;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      src.connect(filter); filter.connect(windGain); windGain.connect(ctx.destination);
      src.start();
      wind = src;
      // Brake squeal: a high sine whose gain follows heat while braking.
      squeal = ctx.createOscillator();
      squeal.type = 'sine'; squeal.frequency.value = 2350;
      squealGain = ctx.createGain(); squealGain.gain.value = 0;
      squeal.connect(squealGain); squealGain.connect(ctx.destination);
      squeal.start();
      // Shadow-final drone.
      drone = ctx.createOscillator();
      drone.type = 'triangle'; drone.frequency.value = 55;
      const droneGain = ctx.createGain(); droneGain.gain.value = 0;
      drone.connect(droneGain); droneGain.connect(ctx.destination);
      drone.start();
      drone.gainNode = droneGain;
    } catch { return false; }
    return true;
  }

  function beep(freq, dur, vol) {
    if (!ensure() || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; return muted; },
    update(speed, heat, braking, shadow) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      windGain.gain.setTargetAtTime(Math.min(0.22, speed * 0.00004), t, 0.1);
      squealGain.gain.setTargetAtTime(braking && heat > 250 ? Math.min(0.08, (heat - 250) / 6000) : 0, t, 0.05);
      squeal.frequency.setTargetAtTime(2100 + heat, t, 0.1);
      if (drone) drone.gainNode.gain.setTargetAtTime(shadow ? 0.06 : 0, t, 0.5);
    },
    countBeep() { beep(660, 0.12, 0.12); },
    goBeep() { beep(990, 0.3, 0.15); },
    jingle() { beep(523, 0.15, 0.12); setTimeout(() => beep(659, 0.15, 0.12), 150); setTimeout(() => beep(784, 0.3, 0.12), 300); },
    scrape() { beep(180, 0.08, 0.06); },
  };
}
