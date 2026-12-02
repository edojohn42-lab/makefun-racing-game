// COASTDOWN — track.js
// One job: the road model. A descent is a ring of segments; each segment
// carries a curve, a slope (height change per segment) and a running height.
// Laps are literal: the road loops through a lit return tunnel, and the
// elevation ribbon on the HUD prints the same shape the road draws.

import { SEGMENTS_PER_LAP, SEGMENT_LENGTH } from './config.js';

export function buildTrack(descent) {
  // Data contract: a descent's sections must fill exactly one lap. The
  // repeat-until-full loop below would silently paper over a short or
  // long descent — fail fast instead, at build time, with the descent named.
  const sectionTotal = descent.sections.reduce((a, s) => a + s.n, 0);
  if (sectionTotal !== SEGMENTS_PER_LAP) {
    throw new Error(`buildTrack: ${descent.name} sections sum to ${sectionTotal}, not ${SEGMENTS_PER_LAP}`);
  }
  const segments = [];
  let y = 0;
  let x = 0;
  let i = 0;
  // Repeat the descent's sections until one lap is full.
  while (segments.length < SEGMENTS_PER_LAP) {
    for (const s of descent.sections) {
      for (let k = 0; k < s.n && segments.length < SEGMENTS_PER_LAP; k++) {
        y += s.slope;
        x += s.curve * 6;
        segments.push({
          index: i++,
          curve: s.curve,
          slope: s.slope,
          y,
          roadX: x,
          note: s.note,
          section: s.note,
        });
      }
    }
  }
  // The lap must close: force the final segment back to the start height so
  // lap 2 begins where lap 1 did (the return tunnel).
  const drop = segments[segments.length - 1].y;
  for (const seg of segments) seg.y -= (drop * seg.index) / segments.length;
  return {
    descent,
    segments,
    lapLength: SEGMENTS_PER_LAP * SEGMENT_LENGTH,
    totalDrop: -drop,
  };
}

export function segmentAt(track, distance) {
  const lap = track.lapLength;
  const d = ((distance % lap) + lap) % lap;
  return track.segments[Math.floor(d / SEGMENT_LENGTH) % SEGMENTS_PER_LAP];
}

export function curveAt(track, distance) {
  return segmentAt(track, distance).curve;
}

export function slopeAt(track, distance) {
  return segmentAt(track, distance).slope;
}

export function heightAt(track, distance) {
  return segmentAt(track, distance).y;
}

// The speed a corner asks for, in m/s. Sharp hairpins punish late braking;
// gentle sweepers reward carrying speed. This is the sealed criterion in
// numbers: corners that reward braking early.
export function cornerLimitAt(track, distance) {
  const c = Math.abs(curveAt(track, distance));
  if (c >= 6) return 24;
  if (c >= 5) return 27;
  if (c >= 4) return 32;
  if (c >= 3) return 38;
  if (c >= 2) return 46;
  if (c >= 1) return 55;
  return 68;
}

// The next sharp corner ahead of a distance, for the AI and the telegraph.
export function nextCornerAt(track, distance, lookAhead) {
  const start = Math.floor(distance / SEGMENT_LENGTH);
  for (let i = 1; i <= lookAhead; i++) {
    const seg = track.segments[(start + i) % SEGMENTS_PER_LAP];
    if (Math.abs(seg.curve) >= 4) {
      return { at: (start + i) * SEGMENT_LENGTH, curve: seg.curve, note: seg.note };
    }
  }
  return null;
}

// Elevation profile for the HUD ribbon: one height sample per segment.
export function elevationProfile(track) {
  return track.segments.map((s) => s.y);
}
