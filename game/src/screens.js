// COASTDOWN — screens.js
// One job: the screens between races. Title, garage, results, championship
// ledger, feats. Every screen is canvas-drawn from real game state — the
// garage prints real stat bars, the ledger prints real points, the results
// print the race that was actually run.

import { RIGS, REFITS, FEATS, CHAMPIONSHIP, MANIFEST_LINE, POINTS_TABLE } from './config.js';
import { drawRig } from './render.js';

const INK = '#241a12';
const PARCHMENT = '#f5efdd';
const GOLD = '#e8b13c';
const TEAL = '#1f7a6d';
const RED = '#c93b2e';

function plate(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || PARCHMENT;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(36,26,18,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function text(ctx, str, x, y, size, color, align, bold) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color || INK;
  ctx.fillText(str, x, y);
}

function statBar(ctx, x, y, w, value, max, color) {
  ctx.fillStyle = '#d8d2c4';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, (w * value) / max, 12);
}

function fmtTime(seconds) {
  if (!seconds) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawTitle(ctx, game, width, height) {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, '#ffd9a0');
  g.addColorStop(0.5, '#ff9d5c');
  g.addColorStop(1, '#7ec8e3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // Mountain silhouette.
  ctx.fillStyle = '#5d4a68';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.72);
  ctx.lineTo(width * 0.2, height * 0.4);
  ctx.lineTo(width * 0.42, height * 0.66);
  ctx.lineTo(width * 0.62, height * 0.36);
  ctx.lineTo(width * 0.85, height * 0.68);
  ctx.lineTo(width, height * 0.5);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
  // The road ribbon down the mountain.
  ctx.strokeStyle = '#3a352f';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(width * 0.5, height * 0.36);
  ctx.bezierCurveTo(width * 0.36, height * 0.55, width * 0.66, height * 0.62, width * 0.5, height);
  ctx.stroke();
  ctx.strokeStyle = '#e8d44f';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 18]);
  ctx.beginPath();
  ctx.moveTo(width * 0.5, height * 0.36);
  ctx.bezierCurveTo(width * 0.36, height * 0.55, width * 0.66, height * 0.62, width * 0.5, height);
  ctx.stroke();
  ctx.setLineDash([]);
  // Hero rig, big and unmistakable.
  drawRig(ctx, width * 0.5, height * 0.86, 1.5, RIGS[game.rigIndex], { heat: 420, braking: true, number: '1' });
  text(ctx, 'COASTDOWN', width / 2, 150, 110, PARCHMENT, 'center', true);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeText('COASTDOWN', width / 2, 150);
  text(ctx, 'NO ENGINE. NO MERCY.', width / 2, 235, 34, GOLD, 'center', true);
  text(ctx, 'GRAVITY IS YOUR MOTOR — NOTHING TO BURN FOR BOOST · HEAT ONLY THREATENS: VENT OR FADE', width / 2, 275, 17, PARCHMENT, 'center', true);
  const pulse = 0.65 + 0.35 * Math.sin(game.time * 3);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER TO RACE', width / 2, height - 120, 28, PARCHMENT, 'center', true);
  ctx.globalAlpha = 1;
  text(ctx, MANIFEST_LINE, width / 2, height - 40, 17, GOLD, 'center', true);
}

export function drawGarage(ctx, game, width, height) {
  ctx.fillStyle = '#efe6cf';
  ctx.fillRect(0, 0, width, height);
  text(ctx, 'THE GARAGE', 40, 48, 40, INK, 'left', true);
  text(ctx, `MONEY $${game.money} · ROUND ${game.round}/7 · ${CHAMPIONSHIP[game.round - 1].label}`, 40, 82, 16, TEAL, 'left', true);
  // Rig cards: 6 rigs, stat bars printed.
  const cardW = 200;
  const cardH = 210;
  RIGS.forEach((rig, i) => {
    const x = 40 + (i % 3) * (cardW + 16);
    const y = 110 + Math.floor(i / 3) * (cardH + 16);
    const selected = i === game.rigIndex;
    plate(ctx, x, y, cardW, cardH, selected ? '#ffe9b0' : PARCHMENT);
    drawRig(ctx, x + cardW / 2, y + 62, 0.62, rig, { heat: 0, braking: false, number: String(i + 1) });
    text(ctx, rig.name, x + cardW / 2, y + 108, 20, INK, 'center', true);
    text(ctx, rig.blurb, x + cardW / 2, y + 128, 10, '#5a4a38', 'center');
    const rows = [['MASS', rig.mass], ['BRAKE', rig.brake], ['COOL', rig.cooling], ['GRIP', rig.grip]];
    rows.forEach(([label, v], r) => {
      text(ctx, label, x + 12, y + 148 + r * 16, 10, '#5a4a38', 'left', true);
      statBar(ctx, x + 62, y + 142 + r * 16, cardW - 74, v, 10, v >= 8 ? RED : GOLD);
    });
    if (selected) text(ctx, '◀ SELECTED — ARROWS TO CHANGE ▶', x + cardW / 2, y + cardH - 8, 10, TEAL, 'center', true);
  });
  // Refit list: 12 refits with prices and deltas, owned ones ticked.
  const rx = 700;
  plate(ctx, rx, 110, width - rx - 40, 436);
  text(ctx, 'REFITS — 12 · BUY WITH [B]', rx + 16, 132, 16, INK, 'left', true);
  REFITS.forEach((r, i) => {
    const y = 156 + i * 32;
    const owned = game.refits.includes(r.id);
    text(ctx, owned ? '✓' : '○', rx + 16, y, 14, owned ? TEAL : '#5a4a38', 'left', true);
    text(ctx, r.name, rx + 40, y, 13, owned ? TEAL : INK, 'left', owned);
    text(ctx, `$${r.cost}`, rx + 300, y, 13, INK, 'right', true);
    text(ctx, r.desc, rx + 40, y + 13, 10, '#5a4a38', 'left');
  });
  text(ctx, 'ENTER — START ROUND · F — FEATS · L — LEDGER', 40, height - 40, 16, INK, 'left', true);
  text(ctx, 'ARROWS — PICK RIG · B — BUY SELECTED REFIT', 40, height - 16, 13, '#5a4a38', 'left');
}

export function drawResults(ctx, race, game, width, height) {
  ctx.fillStyle = '#efe6cf';
  ctx.fillRect(0, 0, width, height);
  const playerPos = race.positions.find((p) => p.rig === race.player).pos;
  text(ctx, playerPos === 1 ? 'YOU WIN THE DESCENT' : `P${playerPos} — THE MOUNTAIN WINS THIS TIME`, 40, 52, 36, INK, 'left', true);
  text(ctx, `${race.descent.name} · ROUND ${race.round}/7 · GRADE ${race.grade} · +${race.points} PTS · +$${60 + race.points * 4}`, 40, 88, 16, TEAL, 'left', true);
  // Standings P1-P8 with gaps and best laps.
  plate(ctx, 40, 110, 560, 330);
  text(ctx, 'STANDINGS', 56, 132, 16, TEAL, 'left', true);
  race.positions.forEach((p, i) => {
    const name = p.rig === race.player ? 'YOU' : (p.rig.def ? p.rig.def.name : 'RIVAL');
    const y = 158 + i * 32;
    const isYou = p.rig === race.player;
    if (isYou) { ctx.fillStyle = GOLD; ctx.fillRect(46, y - 13, 548, 26); }
    text(ctx, `P${p.pos}`, 56, y, 16, INK, 'left', true);
    text(ctx, name, 110, y, 16, INK, 'left', isYou);
    text(ctx, p.rig.def ? p.rig.def.trait : 'YOUR RIG', 300, y, 12, '#5a4a38', 'left');
    if (i > 0) text(ctx, `+${p.gap.toFixed(1)}s`, 580, y, 14, INK, 'right');
  });
  text(ctx, `BEST LAP ${fmtTime(race.bestLap)} · LAST LAP ${fmtTime(race.lastLap)}`, 56, 420, 14, INK, 'left', true);
  // Feats ticked this race.
  plate(ctx, 640, 110, width - 680, 330);
  text(ctx, 'FEATS TICKED', 656, 132, 16, TEAL, 'left', true);
  const ticked = [...race.featsTicked];
  if (ticked.length === 0) text(ctx, 'NONE THIS RACE — THE MOUNTAIN KEEPS ITS SECRETS', 656, 160, 13, '#5a4a38', 'left');
  ticked.forEach((id, i) => {
    const f = FEATS.find((x) => x.id === id);
    if (f) text(ctx, `✓ ${f.name} — ${f.desc}`, 656, 160 + i * 26, 14, INK, 'left', true);
  });
  text(ctx, `FEATS TOTAL: ${game.featsTicked.size}/15`, 656, 420, 14, INK, 'left', true);
  // Championship table after this round — the finish frame carries the
  // campaign, not just the race.
  plate(ctx, 40, 470, width - 80, 250);
  text(ctx, `CHAMPIONSHIP AFTER ROUND ${race.round}/7`, 56, 492, 16, TEAL, 'left', true);
  const table = new Map();
  game.results.forEach((r) => {
    r.order.forEach((name, i) => table.set(name, (table.get(name) || 0) + (POINTS_TABLE[i] || 0)));
  });
  const rows = [...table.entries()].sort((a, b) => b[1] - a[1]);
  rows.forEach(([name, pts], i) => {
    const y = 518 + i * 24;
    const isYou = name === 'YOU';
    if (isYou) { ctx.fillStyle = GOLD; ctx.fillRect(46, y - 12, width - 92, 22); }
    text(ctx, `P${i + 1}`, 56, y, 14, INK, 'left', true);
    text(ctx, name, 110, y, 14, INK, 'left', isYou);
    text(ctx, `${pts} PTS`, width - 60, y, 14, INK, 'right', true);
  });
  text(ctx, 'ENTER — NEXT ROUND · L — CHAMPIONSHIP LEDGER', 40, height - 40, 16, INK, 'left', true);
}

export function drawLedger(ctx, game, width, height) {
  ctx.fillStyle = '#efe6cf';
  ctx.fillRect(0, 0, width, height);
  text(ctx, 'CHAMPIONSHIP LEDGER', 40, 48, 36, INK, 'left', true);
  text(ctx, 'SEVEN ROUNDS. ONE MOUNTAIN. THE SHADOW WAITS IN ROUND 7.', 40, 82, 16, TEAL, 'left', true);
  // Round table with points per round and totals.
  plate(ctx, 40, 110, 620, 330);
  text(ctx, 'ROUNDS', 56, 132, 16, TEAL, 'left', true);
  CHAMPIONSHIP.forEach((c, i) => {
    const res = game.results[i];
    const y = 158 + i * 40;
    text(ctx, `R${c.round}`, 56, y, 16, INK, 'left', true);
    text(ctx, c.label.replace(/^ROUND \d · /, ''), 110, y, 15, INK, 'left', true);
    if (res) {
      text(ctx, `P${res.playerPos} · GRADE ${res.grade}`, 420, y, 14, INK, 'left', true);
      text(ctx, `+${res.points} PTS`, 620, y, 14, TEAL, 'right', true);
    } else {
      text(ctx, i + 1 === game.round ? '← NEXT' : '—', 420, y, 14, i + 1 === game.round ? RED : '#5a4a38', 'left', true);
    }
  });
  const total = game.results.reduce((s, r) => s + r.points, 0);
  text(ctx, `YOUR TOTAL: ${total} PTS`, 56, 420, 16, INK, 'left', true);
  // Championship standings (you + rivals, points summed honestly).
  plate(ctx, 700, 110, width - 740, 330);
  text(ctx, 'STANDINGS', 716, 132, 16, TEAL, 'left', true);
  const table = new Map();
  game.results.forEach((r) => {
    r.order.forEach((name, i) => table.set(name, (table.get(name) || 0) + (POINTS_TABLE[i] || 0)));
  });
  const rows = [...table.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  rows.forEach(([name, pts], i) => {
    const y = 158 + i * 32;
    const isYou = name === 'YOU';
    if (isYou) { ctx.fillStyle = GOLD; ctx.fillRect(706, y - 13, width - 752, 26); }
    text(ctx, `P${i + 1}`, 716, y, 15, INK, 'left', true);
    text(ctx, name, 760, y, 15, INK, 'left', isYou);
    text(ctx, `${pts} PTS`, width - 60, y, 15, INK, 'right', true);
  });
  // Feats checklist.
  plate(ctx, 40, 470, width - 80, 250);
  text(ctx, `FEATS — ${game.featsTicked.size}/15`, 56, 492, 16, TEAL, 'left', true);
  FEATS.forEach((f, i) => {
    const x = 56 + (i % 3) * 400;
    const y = 518 + Math.floor(i / 3) * 40;
    const done = game.featsTicked.has(f.id);
    text(ctx, done ? '✓' : '○', x, y, 15, done ? TEAL : '#5a4a38', 'left', true);
    text(ctx, f.name, x + 24, y, 14, done ? INK : '#5a4a38', 'left', done);
    text(ctx, f.desc, x + 24, y + 14, 10, '#5a4a38', 'left');
  });
  text(ctx, 'ENTER — CONTINUE · G — GARAGE', 40, height - 24, 16, INK, 'left', true);
}
