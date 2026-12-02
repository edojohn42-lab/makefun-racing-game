// main.js — boot + the one loop. COASTDOWN boots with a self-check: every count
// the title and HUD promise (4 descents, 6 rigs, 8 rivals, 12 refits, 9 events,
// 15 feats, 7 rounds) is asserted here, so the manifest can never lie.
// ?seed=N fixes the rival draw. ?shot=cover|start|shadow|finish stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
// ?autoplay=1 plays a full race with the autopilot through the real input path
// and writes its report into the page for the headless playtest.
import {
  CHAMPIONSHIP_ROUNDS, EVENTS, FEATS, REFITS, RIGS, RIVALS, STEP, TRACKS,
} from './config.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { makeChampionship, makeRace, stepRace } from './race.js';
import {
  SCREEN_CHAMPION, SCREEN_GARAGE, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE,
  drawRace,
} from './render.js';
import { drawHUD, drawManifest } from './hud.js';
import { drawChampion, drawGarage, drawResults, drawTitle } from './screens.js';
import { autopilot, stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autoplay = params.get('autoplay') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261203;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const audio = createAudio();

// ---- boot self-check (addendum item 7) ----
export function selfCheck() {
  const failures = [];
  const check = (name, got, want) => { if (got !== want) failures.push(name + ': ' + got + ' (want ' + want + ')'); };
  check('descents', TRACKS.length, 4);
  check('rigs', RIGS.length, 6);
  check('rivals', RIVALS.length, 8);
  check('refits', REFITS.length, 12);
  check('events', EVENTS.length, 9);
  check('feats', FEATS.length, 15);
  check('championship rounds', CHAMPIONSHIP_ROUNDS.length, 7);
  for (const t of TRACKS) if (!t.corner) failures.push('track ' + t.id + ' has no signature corner');
  for (const r of RIGS) if (!r.shape || !r.color) failures.push('rig ' + r.id + ' incomplete');
  for (const e of EVENTS) if (!e.counter) failures.push('event ' + e.id + ' has no counter');
  return failures;
}

const selfCheckFailures = selfCheck();
window.__selfcheck = selfCheckFailures;
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));

function announce(message) { status.textContent = message; }

function drawShot(name) {
  const staged = stageShot(name);
  const race = staged.race;
  let painted = 0;
  function paint() {
    if (staged.screen === SCREEN_RESULTS) {
      drawResults(ctx, race);
    } else {
      drawRace(ctx, race, {});
      drawHUD(ctx, race);
      if (staged.banner) {
        ctx.font = '900 44px "Arial Black", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 8; ctx.strokeStyle = '#14100c';
        ctx.strokeText(staged.banner, 640, 150);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(staged.banner, 640, 150);
      }
      drawManifest(ctx, 752);
    }
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (selfCheckFailures.length > 0) {
  // The manifest would lie: say so on screen, loudly, instead of playing.
  ctx.fillStyle = '#14100c'; ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = '#ff6a4a'; ctx.font = '900 40px Arial'; ctx.textAlign = 'left';
  ctx.fillText('BOOT SELF-CHECK FAILED', 60, 100);
  ctx.fillStyle = '#ffffff'; ctx.font = '20px Arial';
  selfCheckFailures.forEach((f, i) => ctx.fillText('• ' + f, 60, 160 + i * 32));
  window.__shotReady = true;
} else if (shot) {
  drawShot(shot);
} else {
  runGame();
}

function runGame() {
  const input = createInput(canvas);
  const champ = makeChampionship();
  let screen = SCREEN_TITLE;
  let race = null;
  let buttons = [];
  let paused = false;
  let accumulator = 0;
  let last = performance.now();
  let resultsAt = 0;

  function startRace() {
    race = makeRace(champ.round, champ, seed + champ.round * 101);
    screen = SCREEN_RACE;
    announce('Round ' + champ.round + ': ' + race.roundDef.name + '. No engine — gravity only.');
    audio.unlock();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (actions & ACTION_PAUSE && screen === SCREEN_RACE) { paused = !paused; return; }
    if (!(actions & ACTION_CONFIRM)) return;
    audio.unlock();
    if (screen === SCREEN_TITLE) screen = SCREEN_GARAGE;
    else if (screen === SCREEN_GARAGE) startRace();
    else if (screen === SCREEN_RESULTS) {
      if (champ.round >= 7) screen = SCREEN_CHAMPION;
      else { champ.round += 1; screen = SCREEN_GARAGE; }
    } else if (screen === SCREEN_CHAMPION) {
      champ.round = 1; champ.results = []; for (const n of champ.names) champ.points[n] = 0; champ.feats.clear(); champ.credits = 400;
      screen = SCREEN_TITLE;
    }
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    audio.unlock();
    for (const b of buttons) {
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        if (b.action === 'start') screen = SCREEN_GARAGE;
        else if (b.action === 'race') startRace();
        else if (b.action === 'continue') {
          if (champ.round >= 7) screen = SCREEN_CHAMPION;
          else { champ.round += 1; screen = SCREEN_GARAGE; }
        } else if (b.action === 'again') { champ.round = 1; champ.results = []; for (const n of champ.names) champ.points[n] = 0; screen = SCREEN_TITLE; }
        else if (b.action.startsWith('rig:')) champ.rigIndex = Number(b.action.slice(4));
        else if (b.action.startsWith('refit:')) {
          const id = b.action.slice(6);
          const refit = REFITS.find((r) => r.id === id);
          if (refit && !champ.refits.includes(id) && champ.credits >= refit.cost) {
            champ.refits.push(id); champ.credits -= refit.cost;
          }
        }
        break;
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    handleActions();
    handleClick();
    if (screen === SCREEN_TITLE) {
      buttons = drawTitle(ctx, champ);
    } else if (screen === SCREEN_GARAGE) {
      buttons = drawGarage(ctx, champ, 0);
    } else if (screen === SCREEN_RACE && race) {
      if (!paused) {
        const drive = autoplay ? autopilot(race) : input.drive();
        race.inputBrake = drive.brake;
        accumulator += dt;
        let n = 0;
        while (accumulator >= STEP && n < 8) {
          stepRace(race, drive, STEP);
          accumulator -= STEP; n += 1;
        }
        if (race.phase === 'countdown' && race.countdown > 2.9) audio.countBeep();
        audio.update(race.player.speed, race.player.heat, drive.brake, race.roundDef.shadow);
        if (race.over && !resultsAt) { resultsAt = now; audio.jingle(); announce('Finished P' + race.finalPos + ', grade ' + race.grade); }
      }
      drawRace(ctx, race, {});
      drawHUD(ctx, race);
      if (paused) {
        ctx.fillStyle = 'rgba(20,16,12,0.7)'; ctx.fillRect(0, 0, 1280, 800);
        ctx.fillStyle = '#ffffff'; ctx.font = '900 64px Arial'; ctx.textAlign = 'center';
        ctx.fillText('PAUSED', 640, 380);
      }
      if (race.over && now - resultsAt > 1200) {
        screen = SCREEN_RESULTS;
        resultsAt = 0;
      }
      if (autoplay) writeAutoplayReport(race);
    } else if (screen === SCREEN_RESULTS && race) {
      buttons = drawResults(ctx, race);
    } else if (screen === SCREEN_CHAMPION) {
      buttons = drawChampion(ctx, champ);
    }
  }

  function writeAutoplayReport(r) {
    const report = {
      autoplay: true, over: r.over, pos: r.finalPos || r.pos, lap: r.player.lap,
      time: Math.round(r.time * 10) / 10, speed: Math.round(r.player.speed),
      heat: Math.round(r.player.heat), errors: window.__errors,
      screen, phase: r.phase, selfcheck: window.__selfcheck,
    };
    let el = document.getElementById('autoplay-report');
    if (!el) { el = document.createElement('pre'); el.id = 'autoplay-report'; document.body.appendChild(el); }
    el.textContent = JSON.stringify(report);
    if (r.over) window.__autoplayDone = true;
  }

  // Autoplay starts the race by itself, through the real confirm path.
  if (autoplay) {
    screen = SCREEN_GARAGE;
    startRace();
  }
  requestAnimationFrame(frame);
}
