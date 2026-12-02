// COASTDOWN — rng.js
// One job: deterministic randomness. Every staged run and every race starts
// from a seed, so the same seed always plays the same race.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickFrom(rng, list) {
  // Fail fast on an empty list: a silent undefined here becomes a crash
  // three systems away, with no sign of the real cause.
  if (!list || list.length === 0) throw new Error('pickFrom: empty list');
  return list[Math.floor(rng() * list.length)];
}

export function range(rng, min, max) {
  if (max < min) throw new Error(`range: max ${max} below min ${min}`);
  return min + rng() * (max - min);
}

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
