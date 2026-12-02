// race.js — laps, positions, timing, the 9 telegraphed events, the 7-round
// championship, the 15 feats, and the one event→words mapper (addendum item 11:
// every game event becomes floater text through this function, nothing silent).
import {
  CHAMPIONSHIP_ROUNDS, EVENTS, LAPS, POINTS, RIGS, RIVALS, ROUNDS,
} from './config.js';
import { buildTrack } from './track.js';
import { gravityFeed, makeDriver, rigStats, stepDriver } from './physics.js';
import { makeRivals, standings, stepRival } from './rivals.js';

/** One event→words mapper: every game event becomes floater text here. */
export function eventToWords(kind, data) {
  switch (kind) {
    case 'overtake': return `P${data.from} → P${data.to}!`;
    case 'slipstream': return 'WAKE +' + data.bonus + ' KM/H';
    case 'gravity': return 'GRAVITY FEED +' + data.pct + '%';
    case 'scrape': return 'SCRAPE!';
    case 'fade': return 'BRAKES FADING — VENT [Q]';
    case 'vent': return 'VENT −' + data.deg + '°';
    case 'event': return data.name + ' — ' + data.counter;
    case 'lap': return 'LAP ' + data.lap + '/3';
    case 'finish': return 'FINISH — P' + data.pos + ' · ' + data.grade;
    case 'goat': return 'GOAT! HOLD YOUR LINE';
    case 'rock': return 'ROCKFALL — PICK A SIDE';
    case 'shadow': return 'SHADOW ' + data.m + ' M — STAY IN THE LIGHT';
    default: return String(kind).toUpperCase();
  }
}

/** A floater: text that rises and fades over the road. */
export function makeFloater(text, x, y, color) {
  return { text, x, y, age: 0, life: 2.2, color: color || '#ffffff' };
}

/** Fresh championship state: points per driver keyed by name, round results, feats ticked. */
export function makeChampionship() {
  const points = { YOU: 0 };
  for (const r of RIVALS) points[r.name] = 0;
  return {
    round: 1, points,
    names: ['YOU', ...RIVALS.map((r) => r.name)],
    results: [], feats: new Set(), credits: 400, refits: [], rigIndex: 0,
  };
}

/** A race on round `round` (1..7). The 7th round is the SHADOW FINAL. */
export function makeRace(round, champ, seed) {
  const roundDef = CHAMPIONSHIP_ROUNDS[round - 1];
  const track = buildTrack(roundDef.track);
  const rig = RIGS[champ.rigIndex];
  const stats = rigStats(rig, champ.refits);
  const player = makeDriver();
  player.z = -7 * 260; // P8 on the grid — last to first is a feat
  player.x = 0.55;
  // 8-car field: the player + 7 of the 8 named rivals; one sits out, rotating by round.
  const sitOut = (round - 1) % RIVALS.length;
  const rivals = makeRivals(seed, sitOut);
  // Stagger the grid: rivals ahead of the player, P1..P7.
  rivals.forEach((r, i) => { r.driver.z = -i * 260; });
  const race = {
    round, roundDef, track, rig, stats, player, rivals, seed,
    time: 0, phase: 'countdown', countdown: 3.2, over: false,
    floaters: [], particles: [], labels: [],
    events: scheduleEvents(roundDef, track), eventIndex: 0,
    telegraph: null, // {event, until} — the banner with its counter
    shadowZ: null, shadowSpeed: 0, // round 7 only: the sunset wall behind the field
    fogUntil: 0, glareUntil: 0, gravelUntil: 0, windUntil: 0, windDir: 0,
    rocks: [], goats: [], // obstacles on the road, {z, x}
    champ, lastPos: 8, pos: 8, gaps: [], lapSeen: 1, goatsEventSeen: false, goatHit: false,
    sitOutName: RIVALS[sitOut].name,
    featFlags: { brakedOnComb: false, maxHeat: 0, slipstreams: 0, vents: 0, overtakesInHairpin: 0, ledEveryLap: true, passesThisLap: 0 },
    hitStop: 0, raceLog: [],
  };
  if (roundDef.shadow) {
    race.shadowZ = -4000; // the wall starts well behind the grid
    race.shadowSpeed = 0;
  }
  return race;
}

/** Events pinned to distances along the lap, in order, with their counters. */
export function scheduleEvents(roundDef, track) {
  const lap = track.total;
  const pick = roundDef.shadow
    ? ['tailwind', 'gravel', 'crosswind', 'fade-warning', 'rockfall', 'glare', 'shadow']
    : ['tailwind', 'goats', 'gravel', 'crosswind', 'fade-warning', 'fog', 'rockfall', 'glare'];
  const at = [0.12, 0.28, 0.42, 0.55, 0.66, 0.76, 0.86, 0.94];
  return pick.map((id, i) => {
    const ev = EVENTS.find((e) => e.id === id);
    return { ...ev, atLap: at[i % at.length], triggered: false, telegraphed: false };
  });
}

/** Advance the race one fixed step. `input` is the player's {steer, brake, vent, parachute}. */
export function stepRace(race, input, dt) {
  const p = race.player;
  if (race.hitStop > 0) { race.hitStop -= dt; return; }
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) { race.phase = 'racing'; race.time = 0; p.lapStart = 0; race.rivals.forEach((r) => { r.driver.lapStart = 0; }); }
    return;
  }
  if (race.over) return;
  race.time += dt;
  // --- events: telegraph 6 s ahead, trigger on arrival; the set repeats each lap ---
  if (p.lap !== race.lapSeen) {
    race.lapSeen = p.lap;
    race.eventIndex = 0;
    for (const ev of race.events) { ev.triggered = false; ev.telegraphed = false; }
  }
  const lapFrac = (p.z / race.track.total + (p.lap - 1)) / LAPS;
  const next = race.events[race.eventIndex];
  if (next && !next.triggered) {
    const frac = next.atLap / LAPS + (p.lap - 1) / LAPS;
    if (lapFrac > frac - 0.06 && !next.telegraphed) {
      next.telegraphed = true;
      race.telegraph = { event: next, until: race.time + 5 };
    }
    if (lapFrac >= frac) {
      next.triggered = true;
      race.eventIndex += 1;
      triggerEvent(race, next);
    }
  }
  if (race.telegraph && race.time > race.telegraph.until) race.telegraph = null;
  // --- shadow wall (round 7): it advances at 97% of YOUR pace — beatable by
  // driving, deadly if you stall. A wall faster than the player is not a race.
  if (race.shadowZ !== null) {
    race.shadowZ += Math.max(p.speed * 0.97, 1200) * dt;
    const dist = (p.z + (p.lap - 1) * race.track.total) - race.shadowZ;
    if (dist < 400 && race.time - (race.lastShadowWarn || -99) > 4) {
      race.lastShadowWarn = race.time;
      race.floaters.push(makeFloater(eventToWords('shadow', { m: Math.max(0, Math.round(dist)) }), 640, 300, '#b48cff'));
    }
    if (dist <= 0) { endRace(race, 'shadow'); return; }
  }
  // --- player ---
  const effInput = { ...input };
  if (race.windUntil > race.time) effInput.steer += race.windDir * 0.35;
  if (race.gravelUntil > race.time) effInput.steer *= 1.4; // loose surface: steering goes vague
  const words = stepDriver(p, race.track, race.stats, effInput, dt, race.time);
  for (const w of words) race.floaters.push(makeFloater(w, 640 + (Math.random() - 0.5) * 200, 420, '#ffd94a'));
  race.featFlags.maxHeat = Math.max(race.featFlags.maxHeat, p.heat);
  if (p.brakedThisLap && race.track.def.id === 'the-comb') race.featFlags.brakedOnComb = true;
  // Slipstream: a rival 15–60 m ahead, same line — borrowed speed, printed.
  const ahead = race.rivals.find((r) => {
    const dz = (r.driver.z + (r.driver.lap - 1) * race.track.total) - (p.z + (p.lap - 1) * race.track.total);
    return dz > 15 && dz < 60 && Math.abs(r.driver.x - p.x) < 0.5;
  });
  if (ahead && !p.slipstream) {
    p.slipstream = true;
    p.speed += 200;
    race.featFlags.slipstreams += 1;
    race.floaters.push(makeFloater(eventToWords('slipstream', { bonus: 8 }), 640, 360, '#7ae0ff'));
  } else if (!ahead) p.slipstream = false;
  // Gravity-feed floater on steep drops.
  if (gravityFeed(race.track, p.z) > 60 && race.time - (race.lastFeed || -99) > 6) {
    race.lastFeed = race.time;
    race.floaters.push(makeFloater(eventToWords('gravity', { pct: gravityFeed(race.track, p.z) }), 700, 330, '#ffd94a'));
  }
  // Obstacles: goats and rocks cost speed on contact.
  for (const o of [...race.rocks, ...race.goats]) {
    if (Math.abs(o.z - p.z) < 120 && Math.abs(o.x - p.x) < 0.35) {
      p.speed *= 0.55;
      race.hitStop = 0.09;
      if (o.kind === 'goat') race.goatHit = true;
      race.floaters.push(makeFloater(o.kind === 'goat' ? 'GOAT! −SPEED' : 'ROCK HIT!', 640, 380, '#ff6a4a'));
      o.z = -1e9; // consumed
    }
  }
  // --- rivals ---
  for (const r of race.rivals) stepRival(r, race.track, p, dt, race.time);
  // --- positions, overtakes, finish ---
  const order = standings([p, ...race.rivals.map((r) => r.driver)], race.track);
  const myRow = order.find((row) => row.driver === p);
  race.pos = myRow.pos;
  race.gaps = order;
  if (race.pos < race.lastPos) {
    race.floaters.push(makeFloater(eventToWords('overtake', { from: race.lastPos, to: race.pos }), 640, 300, '#7dff8a'));
    const seg = race.track.segments[Math.floor(p.z / 200) % race.track.count];
    if (seg.corner) race.featFlags.overtakesInHairpin += 1;
    race.featFlags.passesThisLap += 1;
    race.hitStop = 0.06;
  }
  if (race.pos > 1) race.featFlags.ledEveryLap = false;
  race.lastPos = race.pos;
  if (p.lap > LAPS) endRace(race, 'finish');
  // --- particles and floaters age ---
  spawnParticles(race, dt);
  for (const f of race.floaters) f.age += dt;
  race.floaters = race.floaters.filter((f) => f.age < f.life);
  for (const pt of race.particles) { pt.age += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
  race.particles = race.particles.filter((pt) => pt.age < pt.life);
}

/** Apply a triggered event: its effect, its counter text, its floater. */
export function triggerEvent(race, ev) {
  race.floaters.push(makeFloater(eventToWords('event', ev), 640, 260, '#ffffff'));
  switch (ev.id) {
    case 'tailwind': race.windUntil = race.time + 5; race.windDir = 0; race.player.speed += 250; break;
    case 'crosswind': race.windUntil = race.time + 4; race.windDir = Math.random() < 0.5 ? -1 : 1; break;
    case 'gravel': race.gravelUntil = race.time + 4; break;
    case 'goats': {
      race.goatsEventSeen = true;
      for (let i = 0; i < 3; i += 1) race.goats.push({ kind: 'goat', z: race.player.z + 900 + i * 260, x: -0.6 + i * 0.6 });
      break;
    }
    case 'fade-warning': race.player.heat = Math.max(race.player.heat, 520); break;
    case 'fog': race.fogUntil = race.time + 6; break;
    case 'rockfall': {
      for (let i = 0; i < 4; i += 1) race.rocks.push({ kind: 'rock', z: race.player.z + 1100 + i * 300, x: -0.8 + (i % 3) * 0.8 });
      break;
    }
    case 'glare': race.glareUntil = race.time + 4; break;
    case 'shadow': race.shadowZ = Math.max(race.shadowZ, (race.player.z + (race.player.lap - 1) * race.track.total) - 240); break;
    default: break;
  }
}

/** Smoke when drifting, sparks when scraping, streaks at speed. */
export function spawnParticles(race, dt) {
  const p = race.player;
  if (p.drifting && Math.random() < 0.7) {
    race.particles.push({ x: 640 + (Math.random() - 0.5) * 120, y: 640, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 40, age: 0, life: 0.9, kind: 'smoke', size: 14 + Math.random() * 18 });
  }
  if (p.scraping && Math.random() < 0.8) {
    race.particles.push({ x: 640 + (p.x > 0 ? 150 : -150), y: 620, vx: (p.x > 0 ? 120 : -120), vy: -80 - Math.random() * 80, age: 0, life: 0.5, kind: 'spark', size: 3 + Math.random() * 3 });
  }
  if (p.speed > 3000 && Math.random() < 0.4) {
    race.particles.push({ x: Math.random() * 1280, y: Math.random() * 500, vx: 0, vy: 500 + Math.random() * 300, age: 0, life: 0.35, kind: 'streak', size: 2 });
  }
}

/** Close a race: standings, points, grades, feats. `how` = 'finish' | 'shadow'. */
export function endRace(race, how) {
  race.over = true;
  race.phase = 'results';
  const order = standings([race.player, ...race.rivals.map((r) => r.driver)], race.track);
  const myRow = order.find((row) => row.driver === race.player);
  const pos = how === 'shadow' ? 8 : myRow.pos;
  race.finalPos = pos;
  race.finalStandings = order.map((row, i) => ({
    pos: i + 1, name: row.driver === race.player ? 'YOU' : race.rivals.find((r) => r.driver === row.driver).name,
    gap: row.gap, bestLap: row.driver.bestLap, isPlayer: row.driver === race.player,
  }));
  const pts = how === 'shadow' ? 0 : POINTS[pos - 1];
  race.pointsEarned = pts;
  race.grade = gradeFor(pos, race);
  race.champ.points.YOU += pts;
  // Rivals take points in their finishing order, keyed by name.
  for (const row of order) {
    if (row.driver === race.player) continue;
    const rival = race.rivals.find((r) => r.driver === row.driver);
    race.champ.points[rival.name] += POINTS[row.pos - 1];
  }
  race.champ.results.push({ round: race.round, track: race.roundDef.name, pos, pts, grade: race.grade, bestLap: race.player.bestLap });
  race.champ.credits += 60 + pts * 4;
  checkFeats(race, how);
  race.floaters.push(makeFloater(eventToWords('finish', { pos, grade: race.grade }), 640, 300, '#ffd94a'));
}

/** S/A/B/C/D from finishing position and race craft. */
export function gradeFor(pos, race) {
  const craft = race.featFlags.slipstreams * 2 + race.featFlags.vents;
  const score = (9 - pos) * 10 + Math.min(15, craft);
  if (score >= 95) return 'S';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 50) return 'C';
  return 'D';
}

/** Tick feats whose conditions this race met. */
export function checkFeats(race, how) {
  const f = race.featFlags;
  const tick = (id) => race.champ.feats.add(id);
  if (!f.brakedOnComb && race.track.def.id === 'the-comb') tick('full-send');
  if (f.maxHeat > 600) tick('redline');
  if (race.finalPos === 1 && race.player.barrierTouches === 0) tick('ghost');
  if (f.slipstreams >= 5) tick('wake-rider');
  if (race.player.ventCount >= 10) tick('vent-master');
  if (f.maxHeat <= 300 && race.finalPos === 1) tick('cool-head');
  if (how === 'shadow') { /* eaten: no survivor feat */ } else if (race.roundDef.shadow) tick('shadow-survivor');
  if (f.ledEveryLap && race.finalPos === 1) tick('pole-to-flag');
  if (race.finalPos === 1) tick('last-to-first'); // the player always starts P8
  if (f.overtakesInHairpin >= 3) tick('hairpin-king');
  if (race.goatsEventSeen && !race.goatHit) tick('goat-dodger');
  if (f.passesThisLap >= 3) tick('triple-overtake');
  if (race.player.parachuteUsed && race.track.def.id === 'summit-drop') tick('parachute-save');
  if (race.champ.results.length === ROUNDS && race.champ.results.every((r) => r.pos === 1)) tick('clean-sweep');
  if (race.champ.results.length === ROUNDS) {
    const champOrder = [...race.champ.names].map((name) => ({ name, pts: race.champ.points[name] })).sort((a, b) => b.pts - a.pts);
    if (champOrder[0].name === 'YOU') tick('champion');
  }
}

/** Championship table, best first. */
export function championshipTable(champ) {
  return champ.names.map((name) => ({ name, pts: champ.points[name], isPlayer: name === 'YOU' }))
    .sort((a, b) => b.pts - a.pts);
}
