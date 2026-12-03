// COASTDOWN — race.js
// One job: the race itself. Laps, timing, positions, the championship, the
// telegraphed events, the feats. One event→words mapper turns every event
// into floater text, so nothing happens silently.

import {
  LAPS, POINTS_TABLE, CHAMPIONSHIP, EVENTS, FEATS, RIVALS,
} from './config.js';
import { buildTrack, cornerLimitAt, slopeAt } from './track.js';
import { makeRigState, stepRig, effectiveStats, slipstreamGain, kmh, VENT_COOLDOWN, HEAT_FADE_START } from './physics.js';
import { makeField, stepRival, computePositions } from './rivals.js';
import { mulberry32, range } from './rng.js';

// One event→words mapper: every game event becomes floater text here.
export function eventWords(event, detail) {
  const lines = {
    tailwind: `TAILWIND +${detail || 12} KM/H — FREE SPEED`,
    crosswind: 'CROSSWIND — LEAN INTO IT',
    gravel: 'GRAVEL — BRAKE EARLY',
    goat: 'GOAT! STEER AROUND',
    fade: 'BRAKES FADING — VENT NOW',
    fog: 'FOG BANK — FOLLOW THE EDGE LINE',
    rockfall: 'ROCKFALL — PICK A GAP',
    glare: 'LOW SUN — WATCH THE SHADOW LINE',
    shadow: `SHADOW ${detail || 240} M — STAY IN THE LIGHT`,
    overtake: (p) => `P${p + 1} → P${p}!`,
    wake: 'WAKE +8 KM/H',
    vent: 'VENTED — BRAKES −40°',
  };
  const line = lines[event];
  return typeof line === 'function' ? line(detail) : line || event.toUpperCase();
}

export function createRace(opts) {
  const { descent, round, rig, refits, rng } = opts;
  const track = buildTrack(descent);
  const stats = effectiveStats(rig, refits);
  const player = makeRigState(rig, 0);
  player.lap = 1;
  player.name = 'YOU';
  player.color = rig.color;
  const rivals = makeField(rig, RIVALS, 0);
  rivals.forEach((r) => { r.lap = 1; });
  // 7 race each round, 1 sits out rotating by round number.
  const sittingOut = (round - 1) % RIVALS.length;
  const racing = rivals.filter((_, i) => i !== sittingOut);

  const race = {
    descent, round, track, stats, player, rivals: racing, sittingOut: RIVALS[sittingOut].name,
    lap: 1, phase: 'countdown', countdown: 3.2, rng,
    raceTime: 0, lapStart: 0, lastLap: 0, bestLap: 0,
    positions: [], floaters: [], log: [],
    marks: new Map(), // brake-mark decals by segment (render data only)
    events: scheduleEvents(descent, round, rng),
    activeEvent: null, obstacles: [],
    featsTicked: new Set(), featEvents: [],
    shadow: { active: round === 7, distance: 240 },
    money: opts.money || 0, points: 0, grade: 'C',
    overtakeCount: 0, overtakesThisLap: 0, wasP8: false,
    hitStop: 0, finished: false, finishOrder: [],
  };
  // The grid is a real position from the first tick: the POS tower shows
  // all eight rigs even while the countdown is still running.
  updatePositions(race);
  return race;
}

function scheduleEvents(descent, round, rng) {
  const pool = EVENTS.filter((e) => e.id !== 'shadow' && e.id !== 'fade');
  const chosen = [];
  const lapLen = 64 * 25;
  for (let i = 0; i < 4; i++) {
    const ev = pool[Math.floor(rng() * pool.length)];
    const lap = 1 + Math.floor(rng() * 3);
    chosen.push({
      ...ev,
      at: (lap - 1) * lapLen + range(rng, 200, lapLen - 300),
      lap,
      done: false,
      announced: false,
    });
  }
  if (round === 7) {
    chosen.push({ ...EVENTS.find((e) => e.id === 'shadow'), at: 400, lap: 1, done: false, announced: false });
  }
  chosen.sort((a, b) => a.at - b.at);
  return chosen;
}

export function pushFloater(race, text, kind) {
  race.floaters.push({ text, kind: kind || 'info', age: 0, maxAge: 1.6 });
  if (race.floaters.length > 4) race.floaters.shift();
}

export function tickFeat(race, id) {
  if (!race.featsTicked.has(id)) {
    race.featsTicked.add(id);
    const feat = FEATS.find((f) => f.id === id);
    race.featEvents.push(feat ? feat.name : id);
    pushFloater(race, `FEAT — ${feat ? feat.name : id}`, 'feat');
  }
}

function updatePositions(race) {
  const all = [race.player, ...race.rivals];
  const totals = all.map((r) => ({ r, total: r.dist ?? r.z }));
  totals.sort((a, b) => b.total - a.total);
  const prev = race.positions.find((p) => p.rig === race.player);
  race.positions = totals.map((t, i) => ({
    rig: t.r, pos: i + 1, gap: i === 0 ? 0 : (totals[0].total - t.total) / Math.max(10, t.r.speed),
  }));
  const now = race.positions.find((p) => p.rig === race.player);
  if (prev && now && now.pos < prev.pos) {
    race.overtakeCount++;
    race.overtakesThisLap++;
    pushFloater(race, eventWords('overtake', now.pos), 'overtake');
    if (now.pos === 1 && race.lap === 3) tickFeat(race, 'late-braker');
  }
  if (now && now.pos === 8) race.wasP8 = true;
  if (race.overtakesThisLap >= 3) tickFeat(race, 'triple');
}

export function updateRace(race, input, dt) {
  if (race.phase === 'finished') return race;
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing';
      pushFloater(race, 'GO! NO ENGINE — GRAVITY ONLY', 'go');
    }
    return race;
  }
  race.raceTime += dt;
  if (race.hitStop > 0) { race.hitStop -= dt; return race; }

  const track = race.track;
  const p = race.player;
  const env = {
    slope: slopeAt(track, p.z),
    cornerLimit: cornerLimitAt(track, p.z),
    curve: track.segments[Math.floor(p.z / 25) % track.segments.length].curve,
  };

  // Active event effects on the player.
  let extraAccel = 0;
  let gripScale = 1;
  if (race.activeEvent) {
    const ev = race.activeEvent;
    if (ev.id === 'tailwind') extraAccel = 1.1;
    if (ev.id === 'crosswind') p.x += Math.sin(race.raceTime * 2.2) * 0.35 * dt;
    if (ev.id === 'gravel') gripScale = 0.6;
    if (race.raceTime > ev.until) race.activeEvent = null;
  }

  // Slipstream: the car ahead lends speed.
  const ahead = race.rivals.find((r) => r.z > p.z && r.z - p.z < 14 && Math.abs(r.x - p.x) < 0.4);
  if (ahead) {
    p.slipTime += dt;
    if (p.slipTime > 5) tickFeat(race, 'wake');
  }

  const speedBeforeStep = p.speed;
  const prevHeatP = p.heat;
  const prevHeatR = race.rivals.map((r) => r.heat);
  stepRig(p, race.stats, env, input, dt);
  if (extraAccel > 0) p.speed += extraAccel * dt;
  if (gripScale < 1 && Math.abs(input.steer || 0) > 0.5) p.speed *= 1 - 0.2 * dt;

  // VENT floater — prints its own arithmetic: the speed the vent scrubbed.
  if (input.vent && p.ventCooldown > VENT_COOLDOWN - dt - 0.01) {
    pushFloater(race, `VENTED — ${kmh(speedBeforeStep)} → ${kmh(p.speed)} KM/H · BRAKES −40°`, 'vent');
    if (p.ventCount >= 5) tickFeat(race, 'vent-master');
  }
  if (p.heat > HEAT_FADE_START && !race.fadeWarned) {
    race.fadeWarned = true;
    pushFloater(race, eventWords('fade'), 'warn');
  }
  if (p.heat > 600 && race.lap === LAPS) tickFeat(race, 'redline');

  // Rivals step with the same physics.
  for (const r of race.rivals) {
    stepRival(r, track, p.z, { mass: 5, brake: 6, cooling: 6, grip: 6, heatSlow: 0, ventBonus: 0 }, dt);
    const gain = slipstreamGain(r, p);
    if (gain > 0) r.speed += gain * dt;
  }

  // Brake marks: in stepRig a rig's heat rises ONLY while it brakes,
  // so a heat climb since last tick is the brake state itself — lay
  // the rig's marks on the road at its line. Render data only; the
  // physics never reads it back, and no RNG is consumed.
  const layMark = (rig, prevHeat) => {
    // Heat climbs ~0.2/tick under a light brake, ~0.45+ under a hard
    // one (measured on the ANVIL): the thresholds sit on that scale.
    const climb = rig.heat - prevHeat;
    if (climb < 0.15) return;
    const d = rig.dist ?? rig.z;
    const seg = Math.floor(d / 25) % track.segments.length;
    const f = (d % 25) / 25;
    let list = race.marks.get(seg);
    if (!list) { list = []; race.marks.set(seg, list); }
    const last = list[list.length - 1];
    if (last && last.x === rig.x && f - last.f1 < 0.34) {
      last.f1 = f;
      if (climb >= 0.4) last.s = 1;
    } else {
      list.push({ f0: f, f1: f + 0.06, x: rig.x, s: climb >= 0.4 ? 1 : 0.55 });
      if (list.length > 6) list.shift();
    }
  };
  layMark(p, prevHeatP);
  race.rivals.forEach((r, i) => layMark(r, prevHeatR[i]));

  // Lap counting: lap is the floor of total distance over lap length.
  const lapLen = track.lapLength;
  const newLap = Math.min(LAPS + 1, Math.floor(p.z / lapLen) + 1);
  if (newLap > race.lap) {
    const lapTime = race.raceTime - race.lapStart;
    race.lastLap = lapTime;
    if (!race.bestLap || lapTime < race.bestLap) race.bestLap = lapTime;
    race.lapStart = race.raceTime;
    if (!p.offRoad) tickFeat(race, 'clean-lap');
    race.overtakesThisLap = 0;
    race.lap = newLap;
    p.brakedThisLap = false;
    if (race.lap > LAPS) {
      finishRace(race);
      return race;
    }
    pushFloater(race, `LAP ${race.lap}/${LAPS}`, 'lap');
  }

  // Event triggers.
  for (const ev of race.events) {
    if (!ev.announced && p.z > ev.at - 300 && p.z < ev.at) {
      ev.announced = true;
      pushFloater(race, `${ev.name} — ${ev.counter}`, 'telegraph');
      race.log.push(`${ev.name} telegraphed at ${Math.round(ev.at)} m`);
    }
    if (!ev.done && p.z >= ev.at) {
      ev.done = true;
      race.activeEvent = { ...ev, until: race.raceTime + 6 };
      pushFloater(race, eventWords(ev.id), 'event');
      if (ev.id === 'goat' || ev.id === 'rockfall') {
        race.obstacles.push({ x: (race.rng() - 0.5) * 1.4, z: ev.at + 120, kind: ev.id, hit: false });
      }
    }
  }

  // Obstacle hits.
  for (const ob of race.obstacles) {
    if (!ob.hit && Math.abs(p.z - ob.z) < 8 && Math.abs(p.x - ob.x) < 0.35) {
      ob.hit = true;
      p.speed *= 0.6;
      race.hitStop = 0.12;
      pushFloater(race, ob.kind === 'goat' ? 'GOAT HIT — SLOW DOWN, SHOW SOME RESPECT' : 'ROCK HIT — LINE RUINED', 'hit');
    }
  }

  // The Comb, taken without braking, is a feat.
  const lapPos = p.z % track.lapLength;
  if (race.descent.id === 'comb' && race.lap === 2 && !p.brakedThisLap && lapPos > track.lapLength * 0.5) {
    tickFeat(race, 'full-send');
  }

  // Shadow Final: the terminator gains when you are slow, loses when fast.
  if (race.shadow.active) {
    race.shadow.distance -= (p.speed < 30 ? 4 : -1.2) * dt;
    if (race.shadow.distance <= 0) {
      race.shadow.distance = 0;
      pushFloater(race, 'EATEN BY THE SHADOW', 'hit');
      finishRace(race, true);
      return race;
    }
    if (Math.floor(race.raceTime) % 5 === 0) {
      pushFloater(race, eventWords('shadow', Math.round(race.shadow.distance)), 'shadow');
    }
  }

  updatePositions(race);

  // Floaters age.
  for (const f of race.floaters) f.age += dt;
  race.floaters = race.floaters.filter((f) => f.age < f.maxAge);
  return race;
}

export function finishRace(race, eaten) {
  race.phase = 'finished';
  race.finished = true;
  updatePositions(race);
  const order = race.positions.map((p) => p.rig);
  race.finishOrder = order;
  const playerPos = race.positions.find((p) => p.rig === race.player).pos;
  const pts = eaten ? 0 : POINTS_TABLE[playerPos - 1] || 0;
  race.points = pts;
  race.grade = playerPos === 1 ? 'S' : playerPos <= 3 ? 'A' : playerPos <= 5 ? 'B' : 'C';
  if (playerPos <= 3) tickFeat(race, 'podium');
  if (playerPos === 1 && race.wasP8) tickFeat(race, 'comeback');
  if (playerPos === 1 && race.player.barrierTouches === 0) tickFeat(race, 'ghost');
  if (playerPos === 1 && race.player.ventCount === 0) tickFeat(race, 'iron');
  if (race.round === 7 && !eaten) tickFeat(race, 'shadow');
  if (race.player.driftTime > 10) tickFeat(race, 'drift-king');
  // Photo finish: winner decided by less than half a second.
  if (playerPos === 1 && race.positions[1] && race.positions[1].gap < 0.5) tickFeat(race, 'photo');
  race.money += 60 + pts * 4;
  return race;
}

export function championshipPoints(results) {
  const table = new Map();
  for (const r of results) {
    for (const [name, pts] of r.points) {
      table.set(name, (table.get(name) || 0) + pts);
    }
  }
  return [...table.entries()].sort((a, b) => b[1] - a[1]);
}

export function roundLabel(round) {
  return CHAMPIONSHIP[round - 1].label;
}
