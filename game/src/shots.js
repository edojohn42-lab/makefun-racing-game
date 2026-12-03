// COASTDOWN — shots.js
// One job: the ?shot= director. Named scenes over ONE canonical
// seeded run (seed 1): set up with the game's own functions,
// play the real sim, freeze ONE frame, never start the loop.
// Nothing is painted on afterwards — every word is the game's.

import { CHAMPIONSHIP, DESCENTS, RIGS } from './config.js';
import { createRace, updateRace, pushFloater, finishRace } from './race.js';
import { cornerLimitAt, nextCornerAt } from './track.js';
import { gravityFeedPercent } from './physics.js';
import { mulberry32, hashSeed } from './rng.js';

export const SHOT_NAMES = ['cover', 'book', 'shadow', 'finish'];

export function parseShot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!SHOT_NAMES.includes(shot)) return null;
  return { name: shot, seed: parseInt(params.get('seed') || '1', 10) };
}

// Autopilot: drives like a decent human — brakes for corners
// (distance-based: on stopping distance, not inside the corner),
// vents when hot, steers for the racing line.
export function autopilotInput(race) {
  const p = race.player;
  const track = race.track;
  const seg = track.segments[Math.floor(p.z / 25) % track.segments.length];
  const input = { steer: 0, brake: 0, vent: false, chute: false };
  const targetX = Math.max(-0.7, Math.min(0.7, -seg.curve * 0.12));
  input.steer = Math.max(-1, Math.min(1, (targetX - p.x) * 2.4));
  const decel = race.stats.brake * 1.5 * 0.9;
  const ahead = nextCornerAt(track, p.z, 24);
  if (ahead) {
    const distTo = ahead.at - p.z;
    const limitAhead = cornerLimitAt(track, ahead.at);
    const stopDist = Math.max(0, (p.speed * p.speed - limitAhead * limitAhead) / (2 * decel));
    if (distTo < stopDist + 20 && p.speed > limitAhead) {
      input.brake = Math.min(1, (p.speed - limitAhead) / 12 + 0.45);
    }
  }
  const limitHere = cornerLimitAt(track, p.z);
  if (p.speed > limitHere * 1.12) input.brake = Math.max(input.brake, 0.7);
  if (p.heat > 600 && p.ventCooldown <= 0) input.vent = true;
  return input;
}

// Step a race forward in fixed ticks without rendering.
export function simulateRace(race, ticks, driver) {
  const dt = 1 / 60;
  for (let i = 0; i < ticks && race.phase !== 'finished'; i++) {
    updateRace(race, driver ? driver(race) : { steer: 0, brake: 0, vent: false, chute: false }, dt);
  }
  return race;
}

function canonicalRig() {
  return RIGS.find((r) => r.id === 'anvil');
}

function placeRival(race, idx, dz, x, speed, heat) {
  // idx is the index into race.rivals (0-based); dz is metres ahead (+) or
  // behind (−) the player.
  const r = race.rivals[idx];
  if (!r) return;
  r.z = race.player.z + dz;
  r.dist = r.z;
  r.x = x;
  r.speed = speed;
  r.heat = heat;
  return r;
}

export function setupShot(game, shotName, seed) {
  const rng = mulberry32(hashSeed(`coastdown:${seed}`));
  const rig = canonicalRig();
  game.rigIndex = RIGS.indexOf(rig);
  game.refits = [];
  game.money = 240;
  game.featsTicked = new Set(['wake', 'triple', 'shadow']);
  game.results = [];

  if (shotName === 'cover') {
    // COVER STAGING A (shipped): v14's tense braking moment on
    // v15's road — lap 2/3, VALLEY RETURN, P3 about to take P2,
    // discs glowing. The freeze sits on the longest gentle run
    // so the axis runs down the frame's middle; lift pylons and
    // the start-light pillar (segment 3, via the lap wrap)
    // furnish the left verge. (Staging B — a BRAKE OR BEACH
    // exit-acceleration frame — was built and audited in v16;
    // A won on furniture, both pills live, disc glow. REPORT.md.)
    const descent = DESCENTS.find((d) => d.id === 'summit');
    const race = createRace({ descent, round: 1, rig, refits: [], rng, money: 240 });
    race.phase = 'racing';
    race.countdown = 0;
    // The cover's chase camera (render-only): lower, hero centred
    // on the axis, FULLY in frame at ~35% width, bright coastal
    // daylight (v17: SUMMIT DROP re-themed as a causeway — render
    // layer only); playerY 0.76 so the wheels clear the strip.
    race.camera = { cameraHeight: 205, horizon: 0.30, playerScale: 1.92, playerY: 0.76, day: true, cover: true, coast: true };
    // The strip-grammar cover layout (main.js branches on this flag).
    race.stripLayout = 'cover';
    const lapLen = race.track.lapLength;
    // LAP 1 PASS (staging A): on lap 1 the player arrived at the
    // return's end too hot and braked HARD through its entry —
    // drive that pass now so its marks are honestly on the road
    // ahead at the freeze (only a previous lap's marks can show:
    // the first strips project below the frame).
    race.player.z = 44 * 25;
    race.player.dist = race.player.z;
    race.player.speed = 55;
    race.player.heat = 560;
    race.player.x = 0;
    const passDriver = (r) => {
      const seg = Math.floor(r.player.z / 25) % 64;
      const hot = seg >= 57 && seg <= 70;
      return { steer: 0, brake: hot ? 0.9 : 0, vent: false, chute: false };
    };
    for (let i = 0; i < 1200 && race.player.z < 71 * 25; i++) {
      updateRace(race, passDriver(race), 1 / 60);
    }
    race.floaters = [];
    race.fadeWarned = false;
    race.player.z = lapLen + 50 * 25 + 6; // segment 50, just inside it
    race.player.dist = race.player.z;
    race.player.speed = 52;
    race.player.heat = 620;
    race.player.x = 0; // on the road's axis — the camera centres on it
    race.lap = 2;
    race.lapStart = 49.26;
    race.raceTime = 49.3;
    race.bestLap = 47.8;
    race.lastLap = 49.26;
    // Keep the staged window free of event noise: only events
    // more than 500 m down the road stay.
    race.events = race.events.filter((e) => e.at > race.player.z + 500);
    // The field around the player: P1 ahead on the axis' right (the
    // chase the rival card names), P2 just ahead to be taken, the
    // rest strung out behind.
    placeRival(race, 0, 26, 0.9, 40, 480);
    placeRival(race, 1, 4, -0.35, 38, 520);
    placeRival(race, 2, -14, -0.5, 44, 300);
    placeRival(race, 3, -70, 0.2, 43, 260);
    placeRival(race, 4, -150, -0.5, 41, 200);
    placeRival(race, 5, -240, 0.4, 40, 180);
    placeRival(race, 6, -340, -0.2, 39, 150);
    race.positions = [
      { rig: race.rivals[0], pos: 1, gap: 0 },
      { rig: race.rivals[1], pos: 2, gap: 0.4 },
      { rig: race.player, pos: 3, gap: 0.9 },
      { rig: race.rivals[2], pos: 4, gap: 1.6 },
      { rig: race.rivals[3], pos: 5, gap: 2.4 },
      { rig: race.rivals[4], pos: 6, gap: 3.1 },
      { rig: race.rivals[5], pos: 7, gap: 4.2 },
      { rig: race.rivals[6], pos: 8, gap: 5.0 },
    ];
    // Play the real sim 1.5 s: speed past P2, then brake, discs
    // cooking — the fade warning and overtake floater are the
    // sim's own, the only two voices the middle band carries.
    let tick = 0;
    const driver = () => {
      tick++;
      // A HARD brake on the axis for the whole final approach:
      // the freeze catches the hero mid-brake.
      return { steer: 0, brake: 0.85, vent: false, chute: false };
    };
    simulateRace(race, 45, driver);
    race.floaters.forEach((f) => { f.age = 0.7; });
    game.screen = 'race';
    game.race = race;
    game.staged = true;
    return race;
  }

  if (shotName === 'book') {
    // THE DESCENT BOOK: the roster document, from config data —
    // it needs no race at all.
    game.screen = 'book';
    game.staged = true;
    return null;
  }

  if (shotName === 'shadow') {
    // Round 7, lap 3/3, the terminator wall 240 m back, dusk light.
    const descent = DESCENTS.find((d) => d.id === 'lastlight');
    const race = createRace({ descent, round: 7, rig, refits: [], rng, money: 240 });
    race.phase = 'racing';
    race.countdown = 0;
    const lapLen = race.track.lapLength;
    // PREVIOUS-LAP PASS: on lap 2 the player braked hard for
    // THE SLEEPING GIANT — those marks print ahead in this frame.
    race.player.z = lapLen + 26 * 25;
    race.player.dist = race.player.z;
    race.player.speed = 52;
    race.player.heat = 540;
    race.player.x = 0;
    const passDriver = (r) => {
      const seg = Math.floor(r.player.z / 25) % 64;
      // Hard braking pulses, released before the car stalls — a
      // gravity car has no engine to restart a full stop.
      const hot = seg >= 42 && seg <= 56 && r.player.speed > 22;
      return { steer: 0, brake: hot ? 0.85 : 0, vent: false, chute: false };
    };
    for (let i = 0; i < 1200 && race.player.z < lapLen + 57 * 25; i++) {
      updateRace(race, passDriver(race), 1 / 60);
    }
    race.floaters = [];
    race.fadeWarned = false;
    // The pass consumed the shadow event's trigger — reset the
    // flags so the staged sim fires it for real.
    race.events.forEach((e) => { e.done = false; e.announced = false; });
    race.player.z = 2 * lapLen + 900;
    race.player.dist = race.player.z;
    race.player.speed = 41;
    race.player.heat = 520;
    race.player.x = -0.2;
    race.lap = 3;
    race.lapStart = 96.0;
    race.raceTime = 198.4;
    race.bestLap = 46.2;
    race.shadow.distance = 240;
    // Only the shadow may fire in the staged window; other events
    // stay further down the road (announce fires 300 m ahead).
    race.events = race.events.filter((e) => e.id === 'shadow' || e.at > race.player.z + 400);
    placeRival(race, 0, 30, 0.3, 39, 500);
    placeRival(race, 1, -25, -0.4, 40, 480);
    placeRival(race, 2, -90, 0.4, 38, 300);
    placeRival(race, 3, -170, -0.3, 37, 240);
    placeRival(race, 4, -260, 0.5, 36, 200);
    placeRival(race, 5, -350, -0.4, 35, 160);
    placeRival(race, 6, -440, 0.2, 34, 120);
    // Baseline positions from the staged placement — no phantom
    // overtake on the sim's first comparison.
    race.positions = [
      { rig: race.rivals[0], pos: 1, gap: 0 },
      { rig: race.player, pos: 2, gap: 0.7 },
      { rig: race.rivals[1], pos: 3, gap: 1.4 },
      { rig: race.rivals[2], pos: 4, gap: 2.6 },
      { rig: race.rivals[3], pos: 5, gap: 3.8 },
      { rig: race.rivals[4], pos: 6, gap: 5.0 },
      { rig: race.rivals[5], pos: 7, gap: 6.2 },
      { rig: race.rivals[6], pos: 8, gap: 7.4 },
    ];
    const driver = () => ({ steer: -0.1, brake: 0.2, vent: false, chute: false });
    simulateRace(race, 60, driver);
    // The shadow event itself fires in the played sim and prints its own
    // floater; the director only freezes the floaters mid-flight.
    race.floaters.forEach((f) => { f.age = 0.5; });
    // The shadow chase camera (render-only): the terminator and the
    // tunnel sit lower in frame, the duel fills the road.
    race.camera = { cameraHeight: 430, horizon: 0.36, playerScale: 1.75, playerY: 0.76 };
    // The boss frame speaks the strip grammar too, with the shadow
    // card in place of the rival line (main.js branches on this).
    race.stripLayout = 'shadow';
    game.screen = 'race';
    game.race = race;
    game.staged = true;
    return race;
  }

  // finish: simulate the whole championship with the autopilot (real races,
  // real standings), then show the round-7 results screen.
  const results = [];
  for (let round = 1; round <= 7; round++) {
    const meta = CHAMPIONSHIP[round - 1];
    const descent = DESCENTS.find((d) => d.id === meta.descent);
    const race = createRace({ descent, round, rig, refits: [], rng, money: 240 });
    simulateRace(race, 60 * 60 * 6, autopilotInput);
    if (race.phase !== 'finished') finishRace(race);
    const playerPos = race.positions.find((p) => p.rig === race.player).pos;
    results.push({
      round,
      playerPos,
      grade: race.grade,
      points: race.points,
      order: race.positions.map((p) => (p.rig === race.player ? 'YOU' : p.rig.def.name)),
    });
    game.results = results;
    if (round === 7) {
      game.screen = 'results';
      game.race = race;
      // The results screen prints the campaign's feat total: merge the
      // round's feats into the game's set (the live loop does this too).
      race.featsTicked.forEach((f) => game.featsTicked.add(f));
    }
  }
  game.staged = true;
  return game.race;
}
