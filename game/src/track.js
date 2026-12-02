// track.js — the segmented road model.
// A track is a loop of segments. Each segment carries its curve, its grade
// (the slope that feeds speed), its elevation, and the corner it belongs to.
import { SEG_LEN, TRACKS } from './config.js';

/** Build the segment list for track `trackIndex`. */
export function buildTrack(trackIndex) {
  const def = TRACKS[trackIndex];
  const segments = [];
  let y = 0;
  for (const section of def.sections) {
    for (let i = 0; i < section.n; i += 1) {
      const t = i / section.n;
      // Ease the curve in and out of each section so the road never kinks.
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const prev = segments.length > 0 ? segments[segments.length - 1].curve : 0;
      const curve = prev + (section.curve - prev) * ease;
      y += section.grade * SEG_LEN * 0.02;
      segments.push({
        index: segments.length, curve, grade: section.grade, y,
        corner: section.corner && i === 0 ? section.corner : null,
        sprites: [],
      });
    }
  }
  // Close the elevation loop: subtract a linear ramp so the last segment
  // meets the first (the lit return tunnel). Physics reads `grade`, not `y`,
  // so the gravity model is untouched.
  const drop = y;
  for (const s of segments) s.y -= (s.index / segments.length) * drop;
  const total = segments.length * SEG_LEN;
  dressTrack(def, segments);
  return { def, segments, total, count: segments.length };
}

/** Scatter trees, rocks, signs, flags and goats along the roadside.
 *  Deterministic: the same track always dresses the same way. */
export function dressTrack(def, segments) {
  let seed = 1234567 + def.name.length * 7919;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < segments.length; i += 1) {
    const s = segments[i];
    if (i % 7 === 0 && rand() < 0.8) {
      s.sprites.push({ kind: rand() < 0.6 ? 'tree' : 'rock', side: rand() < 0.5 ? -1 : 1, off: 1.6 + rand() * 2.2 });
    }
    if (i % 23 === 0) s.sprites.push({ kind: 'sign', side: rand() < 0.5 ? -1 : 1, off: 1.35 });
    if (s.corner) s.sprites.push({ kind: 'flag', side: i % 2 === 0 ? -1 : 1, off: 1.3 });
    if (def.id === 'goats-elbow' && i % 41 === 0) {
      s.sprites.push({ kind: 'goat', side: 1, off: 1.5 + rand() });
    }
  }
}

/** The segment under world position z (the track loops). */
export function segmentAt(track, z) {
  const n = track.count;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[(idx + n) % n];
}

/** Average curve over the next `ahead` metres — what the AI and HUD read. */
export function curveAhead(track, z, ahead) {
  const segs = Math.max(1, Math.round(ahead / SEG_LEN));
  let sum = 0;
  for (let i = 0; i < segs; i += 1) sum += segmentAt(track, z + i * SEG_LEN).curve;
  return sum / segs;
}

/** Elevation profile for the HUD ribbon: sampled heights across one lap. */
export function elevationProfile(track, samples) {
  const out = [];
  for (let i = 0; i < samples; i += 1) {
    out.push(segmentAt(track, (i / samples) * track.total).y);
  }
  return out;
}
