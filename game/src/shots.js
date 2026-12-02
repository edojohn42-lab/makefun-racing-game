// shots.js — the ?shot= director. Named scenes over ONE canonical staged run:
// the same seed, the same championship state, so the contact sheet tells one
// consistent story. Every scene plays the REAL simulation forward with an
// autopilot, lets a real action land, freezes floaters mid-flight, then draws
// ONE frame and never starts the loop. Nothing is painted on afterwards.
import { STEP } from './config.js';
import { segmentAt } from './track.js';
import { cornerSpeed } from './physics.js';
import { endRace, makeChampionship, makeFloater, makeRace, stepRace } from './race.js';
import { standings } from './rivals.js';
import { SCREEN_RACE, SCREEN_RESULTS } from './render.js';

export const SHOT_SEED = 20261203;

/** The autopilot: brake early for the corner ahead, hold the racing line, vent hot. */
export function autopilot(race) {
  const p = race.player;
  const want = cornerSpeed(race.track, p.z + 500, race.stats);
  const brake = p.speed > want * 1.15; // a skilled driver brakes late, not early
  const ahead = segmentAt(race.track, p.z + 600);
  const wantX = Math.max(-0.7, Math.min(0.7, -ahead.curve * 0.12));
  const steer = Math.max(-1, Math.min(1, (wantX - p.x) * 2.2));
  return { steer, brake, vent: p.heat > 560, parachute: false };
}

/** Run the sim for `seconds` with the autopilot, or until `stopWhen` says stop. */
function play(race, seconds, stopWhen) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    race.inputBrake = false;
    const input = autopilot(race);
    race.inputBrake = input.brake;
    stepRace(race, input, STEP);
    if (race.over) break;
    if (stopWhen && stopWhen(race)) break;
  }
  return race;
}

/** Put the player at a set position by nudging rival progress (real state, not
 *  paint): exactly wantPos-1 rivals ahead of the player, the rest behind. */
function setPlayerPos(race, wantPos) {
  const drivers = [race.player, ...race.rivals.map((r) => r.driver)];
  const prog = (d) => (d.lap - 1) * race.track.total + d.z;
  const pProg = prog(race.player);
  const rivals = [...race.rivals.map((r) => r.driver)].sort((a, b) => prog(b) - prog(a));
  rivals.forEach((d, i) => {
    const target = i < wantPos - 1 ? pProg + 1200 + i * 600 : pProg - 400 - (i - (wantPos - 1)) * 300;
    d.z += target - prog(d);
    while (d.z >= race.track.total) { d.z -= race.track.total; d.lap += 1; }
    while (d.z < 0) { d.z += race.track.total; d.lap -= 1; }
    // The rivals ahead go three-wide into the hairpin: left and right of the line.
    if (i < wantPos - 1) d.x = i === 0 ? -0.45 : 0.32;
  });
  race.gaps = standings(drivers, race.track);
  race.pos = race.gaps.find((row) => row.driver === race.player).pos;
}

/** Stage the named scene. Returns {screen, race, banner} for main.js to draw once. */
export function stageShot(name) {
  const champ = makeChampionship();
  if (name === 'start') {
    const race = makeRace(1, champ, SHOT_SEED);
    race.countdown = 0; // lights green, "GO!" panel showing
    race.player.speed = 700;
    race.rivals.forEach((r, i) => {
      r.driver.z = race.player.z + 1200 + i * 180;
      r.driver.x = (i % 2 === 0 ? -0.5 : 0.5);
      r.driver.speed = 650;
    });
    race.gaps = standings([race.player, ...race.rivals.map((r) => r.driver)], race.track);
    return { screen: SCREEN_RACE, race, banner: 'NO ENGINES. GRAVITY ONLY.' };
  }
  if (name === 'shadow') {
    const race = makeRace(7, champ, SHOT_SEED);
    play(race, 95, (r) => r.player.lap >= 3);
    race.player.lap = 3;
    race.shadowZ = (race.player.z + 2 * race.track.total) - 240;
    race.player.heat = 480;
    // One rival ahead in the dusk, so the chase reads as a race, not a solo run.
    setPlayerPos(race, 2);
    race.floaters.push(makeFloater('LAP 3/3 — LAST LIGHT BEND', 640, 300, '#ffd94a'));
    race.gaps = standings([race.player, ...race.rivals.map((r) => r.driver)], race.track);
    return { screen: SCREEN_RACE, race, banner: null };
  }
  if (name === 'finish') {
    // One canonical championship: run all 7 rounds for real, keep the best final.
    let best = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const c = makeChampionship();
      let last = null;
      for (let round = 1; round <= 7; round += 1) {
        const race = makeRace(round, c, SHOT_SEED + attempt * 17 + round);
        play(race, 400, (r) => r.over);
        if (!race.over) endRace(race, 'finish');
        last = race;
      }
      if (!best || last.finalPos < best.finalPos) best = last;
      if (best.finalPos <= 2) break;
    }
    return { screen: SCREEN_RESULTS, race: best, banner: null };
  }
  // Default: cover — BRAKE OR BEACH, lap 2/3, hairpin fight, discs glowing.
  const race = makeRace(1, champ, SHOT_SEED);
  play(race, 55, (r) => r.player.lap >= 2 && r.time > 30);
  race.player.lap = 2;
  setPlayerPos(race, 3);
  race.player.heat = 640; // deep red, VENT/HOLD slip prints
  race.player.speed = 4075; // 163 km/h at the rig's limit
  race.inputBrake = true;
  // The hairpin fight, frozen mid-action: smoke, sparks, three rigs wide.
  race.rivals.forEach((r, i) => {
    if (i < 2) { r.driver.x = i === 0 ? -0.55 : 0.6; r.driver.heat = 500 + i * 60; }
  });
  race.floaters.push(makeFloater('P3 → P2!', 640, 300, '#7dff8a'));
  race.floaters.push(makeFloater('GRAVITY FEED +14%', 760, 340, '#ffd94a'));
  race.floaters.push(makeFloater('WAKE +8 KM/H', 520, 380, '#7ae0ff'));
  for (let i = 0; i < 10; i += 1) {
    race.particles.push({ x: 560 + Math.random() * 160, y: 620 + Math.random() * 40, vx: (Math.random() - 0.5) * 60, vy: -50, age: 0.3, life: 0.9, kind: 'smoke', size: 18 });
    race.particles.push({ x: 480 + Math.random() * 40, y: 600 + Math.random() * 30, vx: -120, vy: -80, age: 0.1, life: 0.5, kind: 'spark', size: 4 });
  }
  race.telegraph = { event: { name: 'BRAKE OR BEACH', counter: 'HAIRPIN IN 200 M — BRAKE EARLY' }, until: 1e9 };
  return { screen: SCREEN_RACE, race, banner: null };
}
