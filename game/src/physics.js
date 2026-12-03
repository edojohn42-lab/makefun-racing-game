// COASTDOWN — physics.js
// One job: motion. No engine: slope feeds speed, brakes spend it, heat is
// the price. Pure functions, no DOM — the node sim harness imports this
// file directly, so screenshots and play share one physics truth.

import { slopeAt, cornerLimitAt } from './track.js';

export const HEAT_MAX = 800;
export const HEAT_FADE_START = 500;
export const HEAT_RED = 600;
export const VENT_COOLDOWN = 6;
export const MAX_SPEED_MS = 78; // hard cap: 281 km/h — gravity has a ceiling

export function makeRigState(rigDef, startZ) {
  return {
    rig: rigDef,
    z: startZ,
    dist: startZ, // total distance travelled; positions sort by this
    x: 0,
    speed: 0,
    heat: 60,
    ventCooldown: 0,
    chuteLeft: 1,
    offRoad: false,
    drifting: false,
    barrierTouches: 0,
    driftTime: 0,
    ventCount: 0,
    brakedThisLap: false,
    slipTime: 0,
  };
}

// Effective stats after refits: { mass, brake, cooling, grip, heatSlow, ventBonus }
export function effectiveStats(rig, refits) {
  const s = { mass: rig.mass, brake: rig.brake, cooling: rig.cooling, grip: rig.grip, heatSlow: 0, ventBonus: 0 };
  for (const r of refits) {
    if (r.apply.mass) s.mass += r.apply.mass;
    if (r.apply.brake) s.brake += r.apply.brake;
    if (r.apply.cooling) s.cooling += r.apply.cooling;
    if (r.apply.grip) s.grip += r.apply.grip;
    if (r.apply.heatSlow) s.heatSlow += r.apply.heatSlow;
    if (r.apply.ventBonus) s.ventBonus += r.apply.ventBonus;
  }
  return s;
}

function fadeFactor(heat) {
  if (heat <= HEAT_FADE_START) return 1;
  return Math.max(0.45, 1 - (heat - HEAT_FADE_START) / 500);
}

// One physics tick. input: { steer (-1..1), brake (0..1), vent (bool), chute (bool) }
// env: { slope, cornerLimit, offRoadGrip } — supplied by the caller so the
// same step runs for the player and for every rival.
export function stepRig(state, stats, env, input, dt) {
  const s = state;
  const massFall = 0.88 + stats.mass * 0.035; // heavier rigs fall faster
  const slopePush = -env.slope * 1.9 * massFall; // downhill slope feeds speed
  const drag = s.speed * s.speed * 0.0009 + 0.35;
  let accel = slopePush - drag + (env.paceAccel || 0);

  // Braking: decel from the rig's brake stat, weakened by heat fade.
  const brakeAmount = Math.max(0, Math.min(1, input.brake || 0));
  if (brakeAmount > 0 && s.speed > 0.5) {
    const decel = stats.brake * 1.5 * fadeFactor(s.heat) * brakeAmount;
    accel -= decel;
    s.heat += decel * s.speed * 0.085 * dt * (1 - stats.heatSlow);
    s.brakedThisLap = true;
  } else {
    s.heat -= (7 + stats.cooling * 2.4) * dt;
  }

  // VENT: scrub speed, dump heat. The two-use resource in one keypress.
  if (input.vent && s.ventCooldown <= 0 && s.heat > 120) {
    s.speed = Math.max(0, s.speed - 3.5);
    s.heat -= 200 + stats.ventBonus;
    s.ventCooldown = VENT_COOLDOWN;
    s.ventCount++;
  }
  s.ventCooldown = Math.max(0, s.ventCooldown - dt);

  // Parachute: once a race, an emergency stop that costs your line.
  if (input.chute && s.chuteLeft > 0 && s.speed > 10) {
    s.speed *= 0.55;
    s.chuteLeft--;
    s.heat += 40;
  }

  // Steering: grip scales how much of the wheel reaches the road.
  const steerPower = (0.85 + s.speed * 0.011) * (0.75 + stats.grip * 0.06);
  s.x += (input.steer || 0) * steerPower * dt;
  const wasDrifting = s.drifting;
  s.drifting = Math.abs(input.steer || 0) > 0.75 && s.speed > 22;
  if (s.drifting) s.driftTime += dt;

  // A corner taken too fast pushes the rig wide — brake or beach.
  if (s.speed > env.cornerLimit + 7) {
    const push = Math.sign(env.curve || 0) * (s.speed - env.cornerLimit) * 0.012 * dt;
    s.x += push;
  }

  // Off-road: rumble slowdown. Barrier: scrape, sparks, speed loss.
  // v22 boundary enforcement (user request: cars stay on the
  // circuit): the barrier now sits at |x| = 1.15 — just past
  // the tarmac edge (1.0) plus a narrow shoulder — instead of
  // 1.65, and the hard clamp matches it. A rig can kiss the
  // shoulder and scrape the barrier, but it can no longer run
  // visibly off the road or past the barriers. Player and
  // rivals share this step, so the whole field is held.
  s.offRoad = Math.abs(s.x) > 1;
  if (s.offRoad) {
    accel -= 5.5 * (0.7 + (Math.abs(s.x) - 1));
    if (Math.abs(s.x) > 1.15) {
      s.x = Math.sign(s.x) * 1.15;
      s.speed *= 1 - 0.55 * dt;
      s.barrierTouches++;
    }
  }
  s.x = Math.max(-1.15, Math.min(1.15, s.x));

  s.speed = Math.max(0, s.speed + accel * dt);
  s.speed = Math.min(s.speed, MAX_SPEED_MS);
  s.heat = Math.max(20, Math.min(HEAT_MAX, s.heat));
  s.z += s.speed * dt;
  s.dist = s.z;
  return s;
}

// Slipstream: a rig directly behind another gains speed (WAKE +8 km/h).
export function slipstreamGain(follower, leader) {
  const dz = leader.z - follower.z;
  if (dz > 0 && dz < 14 && Math.abs(leader.x - follower.x) < 0.4) return 2.4;
  return 0;
}

// What the HUD prints: km/h and the gravity feed the slope is giving now.
export function kmh(speedMs) {
  return Math.round(speedMs * 3.6);
}

export function gravityFeedPercent(slope) {
  return Math.round(Math.max(0, -slope) * 7);
}
