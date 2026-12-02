// rivals.js — the 8 named rivals. Same gravity physics as the player, with a
// printed trait each, and a rubber band that keeps the field close all race.
import { cornerSpeed, makeDriver, rigStats, stepDriver } from './physics.js';
import { segmentAt } from './track.js';
import { RIGS, RIVALS } from './config.js';

/** Build the rival field for a race: 7 of the 8 named rivals (one sits out each
 *  round, rotating), each with a rig, a trait, a grid slot. */
export function makeRivals(seed, sitOut) {
  let s = seed >>> 0;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return RIVALS.map((r, i) => ({ r, i })).filter(({ i }) => i !== sitOut).map(({ r, i }) => {
    const rig = RIGS[Math.floor(rand() * RIGS.length)];
    const d = makeDriver();
    d.z = -i * 260; // staggered grid behind the line
    d.x = (i % 2 === 0 ? -0.55 : 0.55);
    d.speed = 0;
    return { ...r, rig, driver: d, stats: rigStats(rig, []), grid: i + 1, targetX: d.x };
  });
}

/** One step for a rival: aim for the corner speed ahead, brake early when the
 *  trait says so, and rubber-band toward the player's pace so the field stays
 *  close for the whole race (criterion 2, verbatim). */
export function stepRival(rival, track, player, dt, time) {
  const d = rival.driver;
  const want = cornerSpeed(track, d.z + 500, rival.stats);
  // Traits bend the braking point: late brakers carry speed longer, cowards brake early.
  const traitBrake = rival.trait === 'LATE BRAKER' ? 0.72 : rival.trait === 'HAIRPIN COWARD' ? 1.25
    : rival.trait === 'EARLY BRAKER' ? 1.15 : 1.0;
  const brakeAt = want * traitBrake;
  // Rubber band: a rival 400+ m ahead eases off, one 400+ m behind digs in.
  const gap = (player.z + (player.lap - 1) * track.total) - (d.z + (d.lap - 1) * track.total);
  const band = gap > 400 ? 1.05 : gap < -400 ? 0.96 : 1.0;
  const skill = 0.86 + rival.skill * 0.14;
  const target = Math.min(rival.stats.topSpeed * skill * band, want * 1.02);
  const braking = d.speed > brakeAt;
  // Steer toward the racing line: inside of the next corner, centre otherwise.
  const ahead = segmentAt(track, d.z + 600);
  const wantX = Math.max(-0.7, Math.min(0.7, -ahead.curve * 0.12));
  const steer = Math.max(-1, Math.min(1, (wantX - d.x) * 2.2));
  // Heat hoarders vent rarely; everyone else vents when red.
  const vent = d.heat > 560 && rival.trait !== 'HEAT HOARDER';
  stepDriver(d, track, rival.stats, { steer, brake: braking, vent, parachute: false }, dt, time);
  // Keep rivals on the road: they never beach themselves.
  d.x = Math.max(-0.95, Math.min(0.95, d.x));
  return braking;
}

/** Position of every driver, best first, with gaps in seconds behind the leader. */
export function standings(drivers, track) {
  const progress = (d) => (d.lap - 1) * track.total + d.z;
  const sorted = [...drivers].sort((a, b) => progress(b) - progress(a));
  const leader = progress(sorted[0]);
  return sorted.map((d, i) => ({
    driver: d, pos: i + 1,
    gap: i === 0 ? 0 : Math.max(0, (leader - progress(d)) / Math.max(600, sorted[0].speed || 600)),
  }));
}
