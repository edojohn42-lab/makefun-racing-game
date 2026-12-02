// physics.js — gravity is the motor, brakes are the weapon.
// Speed comes only from the slope. Braking builds heat; cool brakes stop
// shortest, red brakes fade. There is no throttle anywhere in this file.
import { PHYSICS } from './config.js';
import { curveAhead, segmentAt } from './track.js';

/** Rig stats turned into numbers: top speed, brake power, cooling, grip. */
export function rigStats(rig, refits) {
  const owned = new Set(refits || []);
  const mass = rig.mass + (owned.has('ballast-shift') ? 0 : 0) - (owned.has('lighter-frame') ? 1 : 0);
  return {
    topSpeed: PHYSICS.maxSpeedBase + (5 - mass) * PHYSICS.speedPerMass,
    brakePower: PHYSICS.brakeBase + rig.brake * PHYSICS.brakePerStat
      + (owned.has('ceramic-pads') ? 420 : 0) + (owned.has('lighter-frame') ? 200 : 0),
    cooling: PHYSICS.coolBase + rig.cooling * PHYSICS.coolPerStat
      + (owned.has('brake-ducts') ? 14 : 0) + (owned.has('cooling-fins') ? 15 : 0),
    grip: rig.grip + (owned.has('ballast-shift') ? 1 : 0) + (owned.has('downhill-tyres') ? 1 : 0)
      + (owned.has('suspension') ? 1 : 0),
    fadeHeat: PHYSICS.fadeHeat + (owned.has('ceramic-pads') ? 120 : 0),
    ventCool: PHYSICS.ventCool + (owned.has('vent-scoops') ? 60 : 0) + (owned.has('aero-flap') ? 120 : 0),
    hasParachute: owned.has('parachute'),
  };
}

/** A fresh driver body: player or rival. z is metres along the lap, x is lateral
 *  road position (-1..1 is on the road). */
export function makeDriver() {
  return {
    z: 0, x: 0, speed: 0, heat: 40, lap: 1, finished: false, finishTime: 0,
    offroad: false, scraping: false, drifting: false, slipstream: false,
    venting: false, laps: [], lapStart: 0, bestLap: 0, lastLap: 0,
    wakeCount: 0, ventCount: 0, barrierTouches: 0, brakedThisLap: false,
    overtakes: 0, passesThisLap: 0, parachuteUsed: false,
  };
}

/** One fixed step of the gravity model. `input` = {steer:-1..1, brake, vent, parachute}.
 *  Returns a list of event words (see race.js's eventToWords) for what happened. */
export function stepDriver(d, track, stats, input, dt, time) {
  const words = [];
  const seg = segmentAt(track, d.z);
  const downhill = -seg.grade; // positive when the road falls away
  // Gravity feed: the slope is the only motor.
  d.speed += downhill * PHYSICS.gravity * dt;
  // Drag always bleeds speed; flat road is a slow death.
  d.speed -= d.speed * PHYSICS.drag * dt;
  // Vent: scrub a little speed, dump a lot of heat. The two-use resource.
  if (input.vent && d.heat > 60) {
    d.heat -= stats.ventCool * dt;
    d.speed -= PHYSICS.ventScrub * dt;
    if (!d.venting) { d.venting = true; d.ventCount += 1; words.push('VENT −' + Math.round(stats.ventCool * dt * 60) + '°'); }
  } else d.venting = false;
  // Braking: strong when cool, fading when red.
  const faded = d.heat > stats.fadeHeat;
  const brakePower = faded ? stats.brakePower * PHYSICS.fadeFactor : stats.brakePower;
  if (input.brake && d.speed > 0) {
    d.speed -= brakePower * dt;
    d.heat += PHYSICS.heatPerSecond * (0.4 + 0.6 * (d.speed / stats.topSpeed)) * dt;
    d.brakedThisLap = true;
    if (d.heat > PHYSICS.maxHeat) d.heat = PHYSICS.maxHeat;
    if (faded && !d.fadeWarned) { d.fadeWarned = true; words.push('BRAKES FADING — VENT [Q]'); }
  } else if (d.heat > stats.fadeHeat + 100) d.fadeWarned = false;
  // Cooling: always on, faster with speed (airflow) and when venting.
  d.heat -= (stats.cooling + d.speed * 0.006) * dt;
  if (d.heat < 30) d.heat = 30;
  // Parachute: one emergency stop per race.
  if (input.parachute && stats.hasParachute && !d.parachuteUsed) {
    d.parachuteUsed = true;
    d.speed *= 0.35;
    d.heat += 40;
    words.push('PARACHUTE OUT!');
  }
  if (d.speed < 0) d.speed = 0;
  if (d.speed > stats.topSpeed) d.speed = stats.topSpeed;
  // Steering: grip sets how fast you move across the road; curves push you out.
  const steer = input.steer * PHYSICS.steerRate * (0.7 + 0.12 * stats.grip);
  const speedFactor = Math.min(1, d.speed / 1500);
  d.x += steer * speedFactor * dt;
  d.x -= seg.curve * 0.055 * speedFactor * speedFactor * dt * (6 - stats.grip) * 0.35;
  // Off-road and barriers.
  d.offroad = Math.abs(d.x) > 1;
  if (d.offroad) {
    d.speed -= d.speed * PHYSICS.offroadSlow * 0.35 * dt;
    d.x = Math.max(-1.9, Math.min(1.9, d.x));
  }
  d.scraping = Math.abs(d.x) > 1.45;
  if (d.scraping) {
    d.speed -= d.speed * PHYSICS.scrapeSlow * 0.25 * dt;
    if (!d.scrapeCounted) { d.scrapeCounted = true; d.barrierTouches += 1; words.push('SCRAPE!'); }
  } else d.scrapeCounted = false;
  d.drifting = input.brake && Math.abs(input.steer) > 0.4 && d.speed > 1200;
  // Advance along the road.
  d.z += d.speed * dt;
  const lapLen = track.total;
  if (d.z >= lapLen) {
    d.z -= lapLen;
    const lapTime = time - d.lapStart;
    d.lastLap = lapTime;
    if (d.bestLap === 0 || lapTime < d.bestLap) d.bestLap = lapTime;
    d.laps.push(lapTime);
    d.lap += 1;
    d.lapStart = time;
    d.brakedThisLap = false;
    d.passesThisLap = 0;
    words.push('LAP ' + Math.min(d.lap, 3) + '/3');
  }
  return words;
}

/** km/h for the HUD. */
export function kmh(speed) { return Math.round(speed * 0.04); }

/** Gravity feed right now, as a percent of the rig's top speed being fed by slope. */
export function gravityFeed(track, z) {
  const seg = segmentAt(track, z);
  return Math.max(0, Math.round((-seg.grade / 0.35) * 100));
}

/** The speed a driver should aim for before the corner ahead (brake-early logic). */
export function cornerSpeed(track, z, stats) {
  const ahead = curveAhead(track, z, 500);
  const sharp = Math.abs(ahead);
  if (sharp < 1.2) return stats.topSpeed;
  if (sharp < 2.5) return stats.topSpeed * 0.76;
  if (sharp < 4) return stats.topSpeed * 0.58;
  return stats.topSpeed * 0.45;
}
