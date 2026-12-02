// screens.js — title, garage + planning ledger, results, championship.
// Every screen is canvas-drawn (no DOM), bright, and counts what it promises.
import {
  CANVAS_H, CANVAS_W, CHAMPIONSHIP_ROUNDS, FEATS, GAME_NAME, GAME_SUBTITLE,
  MANIFEST, REFITS, RIGS, RIVALS, TRACKS,
} from './config.js';
import { championshipTable } from './race.js';
import { drawRig } from './render.js';

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 800} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function outlineText(ctx, str, x, y, size, color, align) {
  ctx.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'top';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeStyle = '#14100c';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, fill, alpha) {
  ctx.globalAlpha = alpha === undefined ? 0.92 : alpha;
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
}

function fmtTime(t) {
  if (!t || t <= 0) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(2).padStart(5, '0');
}

/** Wrap a short string into at most two lines of ~maxChars each, at word breaks. */
function wrapTwo(str, maxChars) {
  const words = str.split(' ');
  const lines = [''];
  for (const w of words) {
    if ((lines[lines.length - 1] + ' ' + w).trim().length > maxChars && lines.length < 2) lines.push(w);
    else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim();
  }
  return lines;
}

function sky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, '#7ec8f2'); g.addColorStop(0.55, '#ffd9a0'); g.addColorStop(1, '#7fae5a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(1080, 120, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d8a4a';
  ctx.beginPath(); ctx.moveTo(0, 560);
  for (let x = 0; x <= CANVAS_W; x += 90) ctx.lineTo(x, 560 - Math.sin(x * 0.006) * 60);
  ctx.lineTo(CANVAS_W, CANVAS_H); ctx.lineTo(0, CANVAS_H); ctx.closePath(); ctx.fill();
}

function manifestFooter(ctx) {
  panel(ctx, CANVAS_W / 2 - 330, CANVAS_H - 48, 660, 34, '#14100c', 0.92);
  text(ctx, MANIFEST, CANVAS_W / 2, CANVAS_H - 40, 17, '#ffd94a', 'center');
}

/** Title: the game, its promise, its counted manifest. Returns buttons. */
export function drawTitle(ctx, champ) {
  sky(ctx);
  drawRig(ctx, CANVAS_W / 2, 470, 420, RIGS[champ.rigIndex].shape, RIGS[champ.rigIndex].color, RIGS[champ.rigIndex].accent, 420, true);
  outlineText(ctx, GAME_NAME, CANVAS_W / 2, 90, 110, '#ffd94a', 'center');
  outlineText(ctx, GAME_SUBTITLE, CANVAS_W / 2, 210, 34, '#ffffff', 'center');
  text(ctx, 'GRAVITY IS YOUR MOTOR. BRAKES ARE YOUR WEAPON.', CANVAS_W / 2, 262, 20, '#14100c', 'center');
  text(ctx, '← → STEER · ↓ / SPACE BRAKE · Q VENT · E PARACHUTE', CANVAS_W / 2, 300, 17, '#14100c', 'center');
  panel(ctx, CANVAS_W / 2 - 230, 560, 460, 64, '#14100c', 0.9);
  text(ctx, 'PRESS ENTER — START CHAMPIONSHIP', CANVAS_W / 2, 580, 20, '#7dff8a', 'center');
  text(ctx, 'ROUND ' + champ.round + '/7 · CREDITS ' + champ.credits, CANVAS_W / 2, 606, 14, '#b8b8b8', 'center');
  manifestFooter(ctx);
  return [{ x: CANVAS_W / 2 - 230, y: 560, w: 460, h: 64, action: 'start' }];
}

/** Garage + planning ledger: rig select, 12 refits, rounds timeline, feats. */
export function drawGarage(ctx, champ, sel) {
  sky(ctx);
  text(ctx, 'GARAGE — ROUND ' + champ.round + '/7 · ' + CHAMPIONSHIP_ROUNDS[champ.round - 1].name, 40, 24, 28, '#14100c');
  text(ctx, 'CREDITS ' + champ.credits, 40, 60, 18, '#14100c');
  // Rigs: 6 cards.
  RIGS.forEach((rig, i) => {
    const x = 40 + i * 205, y = 96;
    const chosen = i === champ.rigIndex;
    panel(ctx, x, y, 190, 210, chosen ? '#ffd94a' : '#f2e6c8', chosen ? 0.95 : 0.85);
    drawRig(ctx, x + 95, y + 130, 130, rig.shape, rig.color, rig.accent, 120, false);
    text(ctx, rig.name, x + 95, y + 150, 13, '#14100c', 'center');
    text(ctx, 'MASS ' + rig.mass + ' · BRAKE ' + rig.brake + ' · COOL ' + rig.cooling + ' · GRIP ' + rig.grip, x + 95, y + 170, 10, '#3a3a44', 'center');
    const blurb = wrapTwo(rig.blurb, 26);
    blurb.forEach((line, li) => text(ctx, line, x + 95, y + 184 + li * 11, 9, '#5a5a60', 'center'));
    if (chosen) text(ctx, 'SELECTED', x + 95, y + 8, 12, '#c33a2e', 'center');
  });
  // Refits: 12 rows with prices and deltas.
  panel(ctx, 40, 322, 620, 300, '#14100c', 0.9);
  text(ctx, 'REFITS — 12 · BRAKE / MASS / COOLING', 56, 332, 17, '#ffd94a');
  REFITS.forEach((r, i) => {
    const y = 360 + i * 21;
    const owned = champ.refits.includes(r.id);
    text(ctx, (owned ? '✓ ' : '○ ') + r.name, 56, y, 14, owned ? '#7dff8a' : '#ffffff');
    text(ctx, r.delta, 300, y, 13, '#7ae0ff');
    text(ctx, owned ? 'OWNED' : r.cost + ' CR', 580, y, 13, owned ? '#7dff8a' : '#ffd94a', 'right');
  });
  // Planning ledger: rounds timeline with events answered/unanswered.
  panel(ctx, 680, 322, 560, 300, '#f2e6c8', 0.92);
  text(ctx, 'CHAMPIONSHIP LEDGER — 7 ROUNDS', 700, 332, 17, '#14100c');
  CHAMPIONSHIP_ROUNDS.forEach((r, i) => {
    const y = 362 + i * 26;
    const done = champ.results[i];
    text(ctx, 'R' + r.round + '  ' + r.name + (r.shadow ? '  ★ SHADOW FINAL' : ''), 700, y, 14, '#14100c');
    text(ctx, done ? 'P' + done.pos + ' · +' + done.pts + ' PTS · ' + done.grade : '— NOT RUN —', 1225, y, 14, done ? '#2e7a2e' : '#8a6a3c', 'right');
  });
  text(ctx, 'NEXT: ' + CHAMPIONSHIP_ROUNDS[champ.round - 1].name + ' — ' + TRACKS[CHAMPIONSHIP_ROUNDS[champ.round - 1].track].corner, 700, 552, 14, '#c33a2e');
  text(ctx, 'SITTING OUT THIS ROUND: ' + RIVALS[(champ.round - 1) % RIVALS.length].name + ' (8 rivals, 7 race each round)', 700, 576, 12, '#5a5a60');
  text(ctx, 'EVENTS: TAILWIND · GOATS · GRAVEL · CROSSWIND · FADE · FOG · ROCKFALL · GLARE' + (CHAMPIONSHIP_ROUNDS[champ.round - 1].shadow ? ' · SHADOW' : ''), 700, 596, 11, '#5a5a60');
  // Feats checklist, bottom.
  panel(ctx, 40, 636, 1200, 110, '#14100c', 0.9);
  text(ctx, 'FEATS — ' + champ.feats.size + '/15', 56, 646, 16, '#ffd94a');
  FEATS.forEach((f, i) => {
    const x = 56 + (i % 5) * 240, y = 672 + Math.floor(i / 5) * 22;
    text(ctx, (champ.feats.has(f.id) ? '✓ ' : '○ ') + f.name, x, y, 12, champ.feats.has(f.id) ? '#7dff8a' : '#b8b8b8');
  });
  panel(ctx, CANVAS_W / 2 - 160, CANVAS_H - 48, 320, 34, '#14100c', 0.92);
  text(ctx, 'ENTER — RACE  ·  ← → CHANGE RIG', CANVAS_W / 2, CANVAS_H - 40, 15, '#7dff8a', 'center');
  const buttons = RIGS.map((rig, i) => ({ x: 40 + i * 205, y: 96, w: 190, h: 210, action: 'rig:' + i }));
  REFITS.forEach((r, i) => buttons.push({ x: 40, y: 352 + i * 21, w: 620, h: 21, action: 'refit:' + r.id }));
  buttons.push({ x: CANVAS_W / 2 - 160, y: CANVAS_H - 48, w: 320, h: 34, action: 'race' });
  return buttons;
}

/** Results: photo-finish standings, points, grade, best laps. */
export function drawResults(ctx, race) {
  sky(ctx);
  // Chequered valley gate.
  ctx.fillStyle = '#14100c';
  ctx.fillRect(0, 60, CANVAS_W, 54);
  for (let i = 0; i < 32; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#14100c';
    ctx.fillRect(i * 40, 60, 40, 27);
    ctx.fillStyle = i % 2 === 0 ? '#14100c' : '#ffffff';
    ctx.fillRect(i * 40, 87, 40, 27);
  }
  outlineText(ctx, 'VALLEY GATE — FINISH', CANVAS_W / 2, 130, 40, '#ffd94a', 'center');
  text(ctx, race.roundDef.name + ' · ROUND ' + race.round + '/7 · GRADE ' + race.grade + ' · +' + race.pointsEarned + ' PTS', CANVAS_W / 2, 182, 20, '#14100c', 'center');
  // Standings P1–P8.
  panel(ctx, 90, 220, 560, 330, '#14100c', 0.92);
  text(ctx, 'STANDINGS', 110, 232, 18, '#ffd94a');
  race.finalStandings.forEach((row, i) => {
    const y = 262 + i * 34;
    if (row.isPlayer) { ctx.fillStyle = 'rgba(255,217,74,0.25)'; ctx.fillRect(96, y - 4, 548, 30); }
    text(ctx, 'P' + row.pos, 110, y, 17, row.isPlayer ? '#ffd94a' : '#ffffff');
    text(ctx, row.name, 170, y, 17, row.isPlayer ? '#ffd94a' : '#e8e8e8');
    text(ctx, row.pos === 1 ? 'WINNER' : '+' + row.gap.toFixed(1) + 's', 420, y, 15, '#b8b8b8');
    text(ctx, 'BEST ' + fmtTime(row.bestLap), 520, y, 13, '#7ae0ff');
  });
  // Championship table + feats.
  panel(ctx, 680, 220, 510, 330, '#f2e6c8', 0.92);
  text(ctx, 'CHAMPIONSHIP — AFTER ROUND ' + race.round, 700, 232, 18, '#14100c');
  championshipTable(race.champ).forEach((row, i) => {
    const y = 262 + i * 26;
    text(ctx, (i + 1) + '. ' + row.name, 700, y, 15, row.isPlayer ? '#c33a2e' : '#14100c');
    text(ctx, row.pts + ' PTS', 1100, y, 15, '#14100c', 'right');
  });
  text(ctx, 'FEATS TICKED: ' + race.champ.feats.size + '/15', 700, 512, 15, '#2e7a2e');
  text(ctx, 'CREDITS ' + race.champ.credits, 700, 532, 15, '#14100c');
  panel(ctx, CANVAS_W / 2 - 200, 580, 400, 60, '#14100c', 0.92);
  text(ctx, race.round >= 7 ? 'ENTER — CHAMPIONSHIP TABLE' : 'ENTER — NEXT ROUND', CANVAS_W / 2, 596, 18, '#7dff8a', 'center');
  manifestFooter(ctx);
  return [{ x: CANVAS_W / 2 - 200, y: 580, w: 400, h: 60, action: 'continue' }];
}

/** Final championship screen after round 7. */
export function drawChampion(ctx, champ) {
  sky(ctx);
  outlineText(ctx, 'CHAMPIONSHIP', CANVAS_W / 2, 70, 64, '#ffd94a', 'center');
  const table = championshipTable(champ);
  const won = table[0].isPlayer;
  outlineText(ctx, won ? 'YOU ARE THE COASTDOWN CHAMPION' : table[0].name + ' TAKES THE TITLE', CANVAS_W / 2, 150, 30, won ? '#7dff8a' : '#ffffff', 'center');
  panel(ctx, 240, 210, 800, 320, '#14100c', 0.92);
  text(ctx, 'FINAL TABLE — 7 ROUNDS', 260, 222, 18, '#ffd94a');
  table.forEach((row, i) => {
    const y = 254 + i * 34;
    text(ctx, (i + 1) + '. ' + row.name, 260, y, 18, row.isPlayer ? '#ffd94a' : '#ffffff');
    text(ctx, row.pts + ' PTS', 1000, y, 18, '#ffffff', 'right');
  });
  text(ctx, 'FEATS ' + champ.feats.size + '/15 · CREDITS ' + champ.credits, 260, 522, 16, '#7ae0ff');
  panel(ctx, CANVAS_W / 2 - 200, 560, 400, 60, '#14100c', 0.92);
  text(ctx, 'ENTER — RACE AGAIN', CANVAS_W / 2, 576, 18, '#7dff8a', 'center');
  manifestFooter(ctx);
  return [{ x: CANVAS_W / 2 - 200, y: 560, w: 400, h: 60, action: 'again' }];
}
