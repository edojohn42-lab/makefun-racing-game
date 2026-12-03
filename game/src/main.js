// COASTDOWN — main.js
// One job: boot and the game loop. Owns the screen state machine
// (title menu → championship / garage / book / help → race →
// results → ledger), keyboard + mouse
// input, particle spawn points, the boot self-check, and the
// ?shot= / ?autoplay= hooks the director and playtest use.

import {
  RIGS, REFITS, DESCENTS, CHAMPIONSHIP, PROMISED, MANIFEST_LINE,
  RIVALS, EVENTS, FEATS, CORNERS_TOTAL, CHAMPIONSHIP_LAPS,
  CHAMPIONSHIP_DISTANCE_M, CHAMPIONSHIP_DROP_M, DROP_BY_DESCENT,
} from './config.js';
import { createRace, updateRace, tickFeat } from './race.js';
import { buildTrack } from './track.js';
import { drawSky, drawMountains, drawRoad, drawRivals, drawRig, drawParticles, updateParticles, drawWeather } from './render.js';
import {
  drawPosTower, drawLapBar, drawSpeed, drawHeatBar, drawElevationRibbon,
  drawEventBanner, drawCreedPlate, drawFloaters, drawIntentCard, drawManifestFooter, drawCountdown,
  drawTopStrip, drawBottomStripRace, drawBottomStripShadow, drawShadowHeadline, drawStripMap, drawStripPills,
} from './hud.js';
import { drawTitle, drawGarage, drawResults, drawLedger, drawBook, drawHelp } from './screens.js';
import { initAudio, updateAudio, playBlip, playFanfare, setMuted } from './audio.js';
import { parseShot, setupShot, autopilotInput } from './shots.js';
import { mulberry32, hashSeed } from './rng.js';

const W = 1280;
const H = 800;

export const game = {
  time: 0,
  screen: 'title',
  menuIndex: 0,
  rigIndex: 3,
  refitIndex: 0,
  refits: [],
  money: 0,
  round: 1,
  results: [],
  featsTicked: new Set(),
  race: null,
  staged: false,
  particles: [],
  muted: false,
  paused: false,
  autoplay: false,
  selfCheck: [],
};

// Boot self-check: every count the title and HUD promise, asserted on load.
export function runSelfCheck() {
  const problems = [];
  const check = (name, got, want) => {
    if (got !== want) problems.push(`${name}: promised ${want}, found ${got}`);
  };
  check('descents', DESCENTS.length, PROMISED.descents);
  check('rigs', RIGS.length, PROMISED.rigs);
  check('refits', REFITS.length, PROMISED.refits);
  check('feats', FEATS.length, PROMISED.feats);
  check('rounds', CHAMPIONSHIP.length, PROMISED.rounds);
  check('rivals', RIVALS.length, PROMISED.rivals);
  check('events', EVENTS.length, PROMISED.events);
  // The manifest's big totals, recomputed from the data they describe.
  check('corners', CORNERS_TOTAL, PROMISED.corners);
  check('laps', CHAMPIONSHIP_LAPS, PROMISED.laps);
  check('distanceM', CHAMPIONSHIP_DISTANCE_M, PROMISED.distanceM);
  check('dropM', CHAMPIONSHIP_DROP_M, PROMISED.dropM);
  // Every descent's sections must fill exactly one lap.
  for (const d of DESCENTS) {
    const total = d.sections.reduce((s, x) => s + x.n, 0);
    if (total !== 64) problems.push(`${d.name}: sections fill ${total} segments, need 64`);
    // The printed drop must match the track model's own integral.
    const modelled = buildTrack(d).totalDrop;
    if (Math.abs(modelled - DROP_BY_DESCENT[d.id]) > 0.01) {
      problems.push(`${d.name}: drop prints ${DROP_BY_DESCENT[d.id]}, track falls ${modelled}`);
    }
  }
  game.selfCheck = problems;
  return problems;
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const keys = {};
let ventQueued = false;
let chuteQueued = false;

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (!keys[e.key]) {
    if (e.key === 'q' || e.key === 'Q') ventQueued = true;
    if (e.key === 'c' || e.key === 'C') chuteQueued = true;
    if (e.key === 'Enter') onEnter();
    if (e.key === 'p' || e.key === 'P') game.paused = !game.paused;
    if (e.key === 'm' || e.key === 'M') { game.muted = !game.muted; setMuted(game.muted); }
    if (e.key === 'l' || e.key === 'L') game.screen = 'ledger';
    if (e.key === 'g' || e.key === 'G') game.screen = 'garage';
    if (e.key === 'b' || e.key === 'B') buyRefit();
    // Main-menu navigation on the keydown edge.
    if (game.screen === 'title') {
      if (e.key === 'ArrowDown') game.menuIndex = (game.menuIndex + 1) % 4;
      if (e.key === 'ArrowUp') game.menuIndex = (game.menuIndex + 3) % 4;
    }
    if ((game.screen === 'book' || game.screen === 'help') && e.key === 'Escape') {
      game.screen = 'title';
    }
    // Garage picks happen on the keydown edge, not the per-frame poll:
    // a quick tap can fall between two frames and the poll would miss it.
    if (game.screen === 'garage') {
      if (e.key === 'ArrowRight') game.rigIndex = (game.rigIndex + 1) % RIGS.length;
      if (e.key === 'ArrowLeft') game.rigIndex = (game.rigIndex - 1 + RIGS.length) % RIGS.length;
      if (e.key === 'ArrowDown') game.refitIndex = (game.refitIndex + 1) % REFITS.length;
      if (e.key === 'ArrowUp') game.refitIndex = (game.refitIndex - 1 + REFITS.length) % REFITS.length;
    }
  }
  keys[e.key] = true;
});
window.addEventListener('keyup', (e) => { keys[e.key] = false; });

function buyRefit() {
  if (game.screen !== 'garage') return;
  const refit = REFITS[game.refitIndex];
  if (!refit || game.refits.includes(refit.id) || game.money < refit.cost) return;
  game.money -= refit.cost;
  game.refits.push(refit.id);
  playBlip(880, 0.15);
}

function onEnter() {
  initAudio();
  if (game.screen === 'title') {
    // The main menu dispatches: championship straight to the
    // round, the rest to their screens.
    const pick = game.menuIndex || 0;
    if (pick === 0) startRound();
    else if (pick === 1) { game.screen = 'garage'; playBlip(660, 0.12); }
    else if (pick === 2) { game.screen = 'book'; playBlip(660, 0.12); }
    else { game.screen = 'help'; playBlip(660, 0.12); }
  } else if (game.screen === 'book' || game.screen === 'help') {
    game.screen = 'title';
  } else if (game.screen === 'garage') {
    startRound();
  } else if (game.screen === 'results') {
    game.round++;
    if (game.round > CHAMPIONSHIP.length) {
      game.screen = 'ledger';
    } else {
      game.screen = 'garage';
    }
  } else if (game.screen === 'ledger') {
    game.screen = 'garage';
  }
}

function startRound() {
  const meta = CHAMPIONSHIP[game.round - 1];
  const descent = DESCENTS.find((d) => d.id === meta.descent);
  const rng = mulberry32(hashSeed(`coastdown:round${game.round}:seed1`));
  const refitDefs = REFITS.filter((r) => game.refits.includes(r.id));
  const rig = RIGS[game.rigIndex];
  game.race = createRace({ descent, round: game.round, rig, refits: refitDefs, rng, money: game.money });
  game.screen = 'race';
  game.particles = [];
  playBlip(520, 0.2);
}

function readInput() {
  const steer = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
  const brake = (keys.ArrowDown || keys.s || keys[' ']) ? 1 : 0;
  const input = { steer, brake, vent: ventQueued, chute: chuteQueued };
  ventQueued = false;
  chuteQueued = false;
  return input;
}

function spawnParticles(race, dt) {
  const p = race.player;
  const px = W / 2;
  const py = H * 0.86;
  if ((p.drifting || (race.player.heat > 400 && keys.ArrowDown)) && p.speed > 12) {
    game.particles.push({
      kind: 'smoke', x: px + (Math.random() - 0.5) * 90, y: py + 30,
      vx: (Math.random() - 0.5) * 30, vy: 40 + Math.random() * 30,
      size: 8 + Math.random() * 8, age: 0, maxAge: 0.9,
    });
  }
  if (p.barrierTouches > (game.lastBarrier || 0)) {
    game.lastBarrier = p.barrierTouches;
    for (let i = 0; i < 6; i++) {
      game.particles.push({
        kind: 'spark', x: px + (p.x > 0 ? 90 : -90), y: py + 10,
        vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 60,
        size: 3, age: 0, maxAge: 0.4,
      });
    }
  }
}

function renderRace(race) {
  const descent = race.descent;
  // The director's camera, when a staged frame sets one (race.camera):
  // a lower, closer chase view. Live play never sets it.
  const view = race.camera || null;
  drawSky(ctx, W, H, descent, game.time, race.shadow.active && race.round === 7, view);
  const roadX = race.track.segments[Math.floor(race.player.z / 25) % race.track.segments.length].roadX;
  drawMountains(ctx, W, H, descent, roadX, view ? view.horizon * H : H * 0.52, view);
  const cam = drawRoad(ctx, race, W, H, view);
  drawRivals(ctx, race, W, H, cam);
  // The player rig: big, low, centre-bottom, discs glowing with heat.
  const braking = !!(keys.ArrowDown || keys.s || keys[' ']);
  drawRig(ctx, W / 2, view ? view.playerY * H : H * 0.86, view ? view.playerScale : 1.15, RIGS[game.rigIndex], {
    heat: race.player.heat,
    braking,
    number: String((race.positions.find((p) => p.rig === race.player) || {}).pos || 8),
    smoke: race.player.heat > 520,
    dust: (race.player.offRoad || race.player.drifting) && race.player.speed > 15,
    // Speed plume from real pace: wisps at cruise, full near top speed.
    plume: Math.max(0, Math.min(1, (race.player.speed - 60) / 170))
      * (race.player.offRoad || race.player.drifting ? 1.25 : 1),
  });
  drawParticles(ctx, game.particles);
  drawWeather(ctx, race, W, H);
  if (race.stripLayout) {
    // The staged frames' layout (the director flags both staged
    // races): the strip grammar — thin strips, the headline bare
    // on the sky, the map floating in the scene, two pills on
    // the road's axis. The hero keeps the middle of the picture.
    if (race.stripLayout === 'cover') {
      if (race.phase === 'racing' && !race.activeEvent) {
        drawCreedPlate(ctx, race, W);
      }
      drawStripMap(ctx, race, 24, 84, 170, 110);
    } else {
      drawShadowHeadline(ctx, race, W);
      drawStripMap(ctx, race, 24, 84, 170, 110);
    }
    drawTopStrip(ctx, race, W, race.stripLayout);
    if (race.stripLayout === 'cover') drawBottomStripRace(ctx, race, W, H);
    else drawBottomStripShadow(ctx, race, W, H);
    drawStripPills(ctx, race, W, H);
  } else {
    // HUD: corners only, road never covered. When staged, the bottom panels
    // lift above the manifest footer strip instead of colliding with it.
    const lift = game.staged ? 30 : 0;
    drawPosTower(ctx, race, 16, 12);
    drawLapBar(ctx, race, W);
    drawElevationRibbon(ctx, race, W);
    drawSpeed(ctx, race, W, H, lift);
    drawHeatBar(ctx, race, W, H, lift);
    drawEventBanner(ctx, race, W);
    // The staged frames carry the creed plate in the banner's slot whenever
    // no event banner is speaking: the difference, readable in one glance.
    if (game.staged && race.phase === 'racing' && !race.activeEvent) {
      drawCreedPlate(ctx, race, W);
    }
    drawIntentCard(ctx, race, 16, H - 260);
    drawFloaters(ctx, race, W, H);
    if (game.staged) drawManifestFooter(ctx, W, H);
  }
  if (race.phase === 'countdown') drawCountdown(ctx, race, W, H);
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000 || 0.016);
  last = now;
  game.time += dt;

  if (game.screen === 'race' && game.race) {
    const race = game.race;
    if (!game.paused && race.phase !== 'finished') {
      const input = game.autoplay ? autopilotInput(race) : readInput();
      updateRace(race, input, dt);
      spawnParticles(race, dt);
      updateAudio(race.player.speed, race.player.heat, race.shadow.active, game.muted);
      if (race.phase === 'finished') {
        game.money = race.money;
        const playerPos = race.positions.find((p) => p.rig === race.player).pos;
        if (playerPos === 1 && game.round === 7) {
          tickFeat(race, 'champion');
          game.featsTicked.add('champion');
        }
        race.featsTicked.forEach((f) => game.featsTicked.add(f));
        game.featsTicked = new Set([...game.featsTicked, ...race.featsTicked]);
        game.results.push({
          round: race.round,
          playerPos,
          grade: race.grade,
          points: race.points,
          order: race.positions.map((p) => (p.rig === race.player ? 'YOU' : p.rig.def.name)),
        });
        if (playerPos === 1) playFanfare();
        game.screen = 'results';
      }
    }
    renderRace(race);
  } else if (game.screen === 'title') {
    drawTitle(ctx, game, W, H);
  } else if (game.screen === 'help') {
    drawHelp(ctx, game, W, H);
  } else if (game.screen === 'garage') {
    drawGarage(ctx, game, W, H);
  } else if (game.screen === 'results' && game.race) {
    drawResults(ctx, game.race, game, W, H);
  } else if (game.screen === 'book') {
    drawBook(ctx, game, W, H);
  } else if (game.screen === 'ledger') {
    drawLedger(ctx, game, W, H);
  }

  game.particles = updateParticles(game.particles, dt);
  if (!game.staged) requestAnimationFrame(frame);
}

// ---- boot ----
runSelfCheck();
const shot = parseShot();
const params = new URLSearchParams(window.location.search);
if (params.get('autoplay') === '1') {
  game.autoplay = true;
  game.rigIndex = 3;
  startRound();
}
if (shot) {
  setupShot(game, shot.name, shot.seed);
  // The help bar is DOM, not canvas — hide it in staged frames so it never
  // overlaps the manifest footer.
  const help = document.getElementById('help');
  if (help) help.style.display = 'none';
  // One frame, frozen: the director never starts the loop.
  if (game.screen === 'race' && game.race) renderRace(game.race);
  else if (game.screen === 'results' && game.race) {
    drawResults(ctx, game.race, game, W, H);
  } else if (game.screen === 'book') {
    drawBook(ctx, game, W, H);
  }
  window.__shotReady = true;
  window.__shotState = {
    shot: shot.name,
    phase: game.race ? game.race.phase : null,
    lap: game.race ? game.race.lap : null,
    playerPos: game.race && game.race.positions.length
      ? (game.race.positions.find((p) => p.rig === game.race.player) || {}).pos : null,
    floaters: game.race ? game.race.floaters.map((f) => f.text) : [],
    selfCheck: game.selfCheck,
  };
  document.title = 'SHOT-READY';
} else {
  window.__game = game;
  window.__shotReady = false;
  requestAnimationFrame(frame);
}
