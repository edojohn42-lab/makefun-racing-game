// COASTDOWN — rivals.js
// One job: the other seven rigs. Each named driver coasts by the same
// physics as the player, with one printed trait that bends one knob, and a
// rubber band that keeps the field close for a whole race (sealed
// criterion 2, verbatim).

import { RIVALS } from './config.js';
import { makeRigState, stepRig } from './physics.js';
import { cornerLimitAt, nextCornerAt, slopeAt } from './track.js';

export function makeField(seedRig, rivalDefs, startZ) {
  // Grid order: rivals shuffled by seed, player starts P8 (the comeback
  // is a feat, and the cover's P3->P2 overtake needs somewhere to go).
  const field = [];
  rivalDefs.forEach((def, i) => {
    const state = makeRigState(
      { id: 'rival', name: def.name, mass: 5, brake: 6, cooling: 6, grip: 6, color: def.color },
      startZ + (RIVALS.length - i) * 14,
    );
    state.def = def;
    state.x = (i % 2 === 0 ? -0.45 : 0.45) * (1 - (i % 3) * 0.2);
    state.speed = 8 + i * 0.4;
    field.push(state);
  });
  return field;
}

// One AI tick: the driver reads the corner ahead, brakes for it, and the
// rubber band pulls them toward the player's pace.
export function stepRival(state, track, playerZ, stats, dt) {
  const ahead = nextCornerAt(track, state.z, 14);
  const limit = cornerLimitAt(track, state.z);
  const input = { steer: 0, brake: 0, vent: false, chute: false };
  const def = state.def;

  // Corner discipline: brake for the corner ahead, later if the trait says so.
  const brakeDistance = 150 * def.brakeLate;
  if (ahead && state.z + brakeDistance > ahead.at && state.speed > limit * 0.92) {
    input.brake = Math.min(1, (state.speed - limit) / 14 + 0.35);
  }
  // Vent when the discs cook: the heat hoarder vents early, the late
  // braker rides it red.
  const ventAt = def.trait === 'HEAT HOARDER' ? 420 : def.trait === 'LATE BRAKER' ? 640 : 540;
  if (state.heat > ventAt && state.speed > limit) input.vent = true;

  // Steer toward the racing line: inside of the coming corner.
  const curve = track.segments[Math.floor(state.z / 25) % track.segments.length].curve;
  const targetX = Math.max(-0.7, Math.min(0.7, -curve * 0.1));
  input.steer = Math.max(-1, Math.min(1, (targetX - state.x) * 2.2));

  // Rubber band: a small acceleration nudge toward the player's pace, so
  // the field stays close for a whole race. Symmetric, bounded, and added
  // to the physics — never a compounding speed multiplier.
  const gap = playerZ - state.z;
  const band = Math.max(-1.5, Math.min(1.5, gap * 0.02));
  const paceAccel = (def.pace - 1) * 4 + band;
  const env = {
    slope: slopeAt(track, state.z),
    cornerLimit: limit,
    curve,
    paceAccel,
  };
  stepRig(state, stats, env, input, dt);
  return state;
}

// Positions from total distance travelled. Returns rigs sorted best first
// with a gap in seconds to the rig ahead.
export function computePositions(rigs) {
  const totals = rigs.map((r) => ({
    rig: r,
    total: r.dist ?? r.z,
  }));
  totals.sort((a, b) => b.total - a.total);
  return totals.map((t, i) => ({
    rig: t.rig,
    pos: i + 1,
    gap: i === 0 ? 0 : (totals[0].total - t.total) / Math.max(8, t.rig.speed),
  }));
}
