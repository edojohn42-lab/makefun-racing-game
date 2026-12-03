// COASTDOWN — screens.js
// One job: the screens between races. Title, garage, results, championship
// ledger, feats. Every screen is canvas-drawn from real game state — the
// garage prints real stat bars, the ledger prints real points, the results
// print the race that was actually run.

import {
  RIGS, REFITS, FEATS, RIVALS, DESCENTS, CHAMPIONSHIP, MANIFEST_LINE, POINTS_TABLE,
  CORNERS_TOTAL, CHAMPIONSHIP_LAPS, CHAMPIONSHIP_DISTANCE_M, CHAMPIONSHIP_DROP_M, DROP_BY_DESCENT,
} from './config.js';
import { buildTrack, elevationProfile } from './track.js';
import { fitText } from './hud.js';
import { drawRig } from './render.js';

const INK = '#241a12';
const PARCHMENT = '#f5efdd';
const GOLD = '#f5b81e';
// The one condensed stack every document headline is set in.
const COND = "'Arial Narrow', 'Liberation Sans Narrow', Arial, sans-serif";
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
  g.addColorStop(0, '#33227d');
  g.addColorStop(0.5, '#c44b9e');
  g.addColorStop(1, '#ffab54');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // Mountain silhouette.
  ctx.fillStyle = '#2c1854';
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
  ctx.strokeStyle = '#1e1038';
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

// ---- the results document ----------------------------------------------
// The results grammar: a magenta-to-indigo gradient, the margin as
// the headline, a grade medallion, the score lines, a photo-
// finish inset, and a ledger that itemises the score. Our
// scoring pays by finish position (POINTS_TABLE) plus prize
// money by formula ($60 + points × $4, the award in finishRace),
// so the ledger prints exactly those lines; the road counters
// the feats feed on print as counts, never as points.

const RES_CREAM = '#f7f1de';
const RES_PALE = '#cdbcf0';

function resText(ctx, str, x, y, size, color, align, bold) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${COND}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color || RES_CREAM;
  ctx.fillText(str, x, y);
}

// A drawn photo of the finish moment: the descent's own sky,
// the terminator mass when the shadow ran, a road wedge, the
// line, and the two rigs that decided it.
function drawPhotoInset(ctx, race, game, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 10); else ctx.rect(x, y, w, h);
  ctx.clip();
  const sky = race.descent.sky;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, sky[0]);
  g.addColorStop(0.55, sky[1]);
  g.addColorStop(1, sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  if (race.round === 7) {
    ctx.fillStyle = 'rgba(12,9,20,0.88)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.30, y);
    ctx.lineTo(x + w * 0.20, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
  }
  // Road wedge running to a horizon, the finish line across it.
  const gy = y + h - 34;
  ctx.fillStyle = '#2c1c4e';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.34, y + h * 0.46);
  ctx.lineTo(x + w * 0.70, y + h * 0.46);
  ctx.lineTo(x + w * 0.99, y + h);
  ctx.lineTo(x + w * 0.10, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5efdd';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.545, gy - 6);
  ctx.lineTo(x + w * 0.575, gy - 6);
  ctx.lineTo(x + w * 0.60, y + h);
  ctx.lineTo(x + w * 0.555, y + h);
  ctx.closePath();
  ctx.fill();
  // The two rigs at the line: you, and the rival the margin names.
  const you = race.positions.find((e) => e.rig === race.player);
  const other = you.pos === 1 ? race.positions[1] : race.positions[0];
  // A rival state's colour lives on its rig def (state.rig), the
  // same resolution the road renderer uses.
  const otherRig = {
    color: (other.rig.rig && other.rig.rig.color) || other.rig.color || '#888888',
    dark: '#333333',
  };
  drawRig(ctx, x + w * 0.71, gy - 30, 0.52, otherRig, {
    heat: other.rig.heat, number: String(other.pos),
  });
  drawRig(ctx, x + w * 0.47, gy - 38, 0.68, RIGS[game.rigIndex], {
    heat: race.player.heat, braking: true, number: String(you.pos),
  });
  ctx.restore();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 10); else ctx.rect(x, y, w, h);
  ctx.stroke();
}

export function drawResults(ctx, race, game, width, height) {
  const g = ctx.createLinearGradient(0, 0, width, 0);
  g.addColorStop(0, '#a1126e');
  g.addColorStop(0.55, '#5e0e6d');
  g.addColorStop(1, '#2a0a52');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  const p = race.player;
  const you = race.positions.find((e) => e.rig === p);
  const pos = you.pos;
  const margin = pos === 1 ? race.positions[1].gap : you.gap;
  const total = game.results.reduce((s, r) => s + r.points, 0);
  // The headline: the result and its margin, from the real gaps.
  const headline = pos === 1
    ? `P1 · WON BY ${margin.toFixed(2)} S`
    : `P${pos} · ${margin.toFixed(2)} S FROM THE WIN`;
  fitText(ctx, headline, 28, 56, 58, 36, 580, RES_CREAM, 'left');
  // The grade medallion: a gold-ringed navy disc, the letter huge.
  const mx = 116;
  const my = 198;
  ctx.fillStyle = '#1e0a3a';
  ctx.beginPath();
  ctx.arc(mx, my, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = GOLD;
  ctx.beginPath();
  ctx.arc(mx, my, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `bold 96px ${COND}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.fillText(race.grade, mx, my + 6);
  // The score lines beside the medallion.
  resText(ctx, `GRADE ${race.grade} · +${race.points} PTS`, 224, 150, 25, GOLD, 'left', true);
  const boast = race.round === 7
    ? (race.shadow.distance > 0
      ? `OUTRAN THE SHADOW · ${Math.round(race.shadow.distance)} M TO SPARE`
      : 'THE SHADOW TOOK THE MOUNTAIN')
    : `BEST LAP ${fmtTime(race.bestLap)} · LAST LAP ${fmtTime(race.lastLap)}`;
  resText(ctx, boast, 224, 184, 20, RES_CREAM, 'left', true);
  resText(ctx, `FEATS ${game.featsTicked.size} OF ${FEATS.length} · CHAMPIONSHIP ${total} PTS`, 224, 218, 18, RES_CREAM, 'left', true);
  // Feat dots: one per feat in the data, gold when ticked.
  FEATS.forEach((f, i) => {
    const dx = 232 + i * 24;
    ctx.beginPath();
    ctx.arc(dx, 250, 8, 0, Math.PI * 2);
    if (game.featsTicked.has(f.id)) {
      ctx.fillStyle = GOLD;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(247,241,222,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
  // The photo of the finish, captioned with the margin.
  resText(ctx, pos === 1
    ? `AT THE LINE · ${margin.toFixed(2)} S CLEAR`
    : `AT THE LINE · ${margin.toFixed(2)} S TO P1`, 28, 300, 19, RES_CREAM, 'left', true);
  drawPhotoInset(ctx, race, game, 28, 320, 572, 216);
  // The ledger: what the score is made of — in this game, the
  // lines finishRace actually pays, and nothing else.
  const lx0 = 28;
  const ly0 = 560;
  const lw = 572;
  const lh = 198;
  ctx.fillStyle = 'rgba(20,12,24,0.55)';
  ctx.fillRect(lx0, ly0, lw, lh);
  ctx.strokeStyle = 'rgba(245,184,30,0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(lx0 + 1, ly0 + 1, lw - 2, lh - 2);
  resText(ctx, 'POINTS — HOW THEY WERE EARNED', lx0 + 16, ly0 + 24, 17, GOLD, 'left', true);
  const rows = [
    [`FINISH — P${pos} OF ${race.positions.length}`, `+${race.points} PTS`],
    [`PRIZE — $60 + ${race.points} × $4`, `+$${60 + race.points * 4}`],
    ['CHAMPIONSHIP TOTAL', `${total} PTS`],
    ['BEST LAP', fmtTime(race.bestLap)],
  ];
  rows.forEach(([a, b], i) => {
    const cx0 = lx0 + 16 + (i % 2) * (lw / 2);
    const cy0 = ly0 + 58 + Math.floor(i / 2) * 30;
    resText(ctx, a, cx0, cy0, 15, RES_CREAM, 'left', true);
    resText(ctx, b, cx0 + lw / 2 - 34, cy0, 15, RES_CREAM, 'right', true);
  });
  resText(ctx, 'COUNTED ON THE ROAD — THE FEATS FEED ON THESE', lx0 + 16, ly0 + 132, 13, GOLD, 'left', true);
  resText(ctx, `OVERTAKES ${race.overtakeCount} · VENTS ${p.ventCount} · DRIFT ${p.driftTime.toFixed(0)} S · WAKE ${p.slipTime.toFixed(0)} S · BARRIERS ${p.barrierTouches}`,
    lx0 + 16, ly0 + 162, 16, RES_CREAM, 'left', true);
  // Right column: the race's own table, then the championship's.
  const rx = 640;
  const colW = width - rx - 28;
  resText(ctx, `AT THE LINE · ${race.descent.name}`, rx, 44, 22, GOLD, 'left', true);
  race.positions.forEach((e, i) => {
    const ry = 64 + i * 33;
    if (e.rig === p) {
      ctx.fillStyle = '#e8641e';
      ctx.fillRect(rx, ry, colW, 30);
    } else if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(rx, ry, colW, 30);
    }
    const name = e.rig === p ? 'YOU' : e.rig.def.name;
    resText(ctx, `${e.pos}`, rx + 10, ry + 15, 16, RES_CREAM, 'left', true);
    resText(ctx, name, rx + 44, ry + 15, 16, RES_CREAM, 'left', true);
    resText(ctx, e.rig === p ? 'YOUR RIG' : e.rig.def.trait, rx + 250, ry + 15, 12, RES_PALE, 'left', true);
    resText(ctx, i === 0 ? '—' : `+${e.gap.toFixed(1)} S`, width - 38, ry + 15, 15, RES_CREAM, 'right', true);
  });
  const table = new Map();
  game.results.forEach((r) => {
    r.order.forEach((name, i) => table.set(name, (table.get(name) || 0) + (POINTS_TABLE[i] || 0)));
  });
  const standings = [...table.entries()].sort((a, b) => b[1] - a[1]);
  resText(ctx, `CHAMPIONSHIP AFTER ROUND ${race.round}/7`, rx, 362, 22, GOLD, 'left', true);
  standings.forEach(([name, pts], i) => {
    const ry = 384 + i * 29;
    const isYou = name === 'YOU';
    if (isYou) {
      ctx.fillStyle = '#e8641e';
      ctx.fillRect(rx, ry, colW, 26);
    } else if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(rx, ry, colW, 26);
    }
    const def = RIVALS.find((r) => r.name === name);
    ctx.fillStyle = isYou ? GOLD : (def ? def.color : RES_PALE);
    ctx.fillRect(rx + 8, ry + 4, 6, 18);
    resText(ctx, `${i + 1}.`, rx + 24, ry + 13, 15, RES_CREAM, 'left', true);
    resText(ctx, name, rx + 58, ry + 13, 15, RES_CREAM, 'left', true);
    resText(ctx, `${pts} PTS`, width - 38, ry + 13, 15, RES_CREAM, 'right', true);
  });
  // The rig line, then the buttons — real keys, printed honestly.
  const refitLine = game.refits.length ? game.refits.join(' · ').toUpperCase() : 'NONE FITTED';
  resText(ctx, `RIG: ${RIGS[game.rigIndex].name} · REFITS: ${refitLine}`, rx, 664, 14, RES_PALE, 'left', true);
  const by = 690;
  const bh = 54;
  ctx.fillStyle = GOLD;
  ctx.fillRect(rx, by, 300, bh);
  resText(ctx, race.round >= 7 ? 'LEDGER — ENTER' : 'NEXT ROUND — ENTER', rx + 150, by + bh / 2 + 1, 19, '#241a12', 'center', true);
  ctx.fillStyle = '#251448';
  ctx.fillRect(rx + 316, by, 220, bh);
  ctx.strokeStyle = 'rgba(245,184,30,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(rx + 317, by + 1, 218, bh - 2);
  resText(ctx, 'GARAGE — G', rx + 316 + 110, by + bh / 2 + 1, 19, RES_CREAM, 'center', true);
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

// ---- THE DESCENT BOOK ----------------------------------------------------
// The roster document: every rig by silhouette, every descent
// by its elevation profile, the counted totals in big blocks,
// the field, the manifest as the footer. Every number derives
// from the same data the game runs on — the book cannot drift.

const BOOK_NAVY = '#22124a';
const BOOK_TEAL = '#23225d';
const BOOK_MAROON = '#c74b9e';

function bookText(ctx, str, x, y, size, color, align, bold) {
  resText(ctx, str, x, y, size, color, align, bold);
}

// A rig's side profile in its own colour — the programme's
// silhouette. Four body shapes, one per shape in the rig data.
function rigProfile(ctx, rig, x, y, w, h) {
  const shapes = {
    luge: [[2, 30], [14, 22], [38, 18], [70, 16], [96, 20], [98, 30]],
    bruiser: [[4, 32], [4, 12], [30, 8], [34, 2], [58, 2], [64, 8], [92, 10], [96, 32]],
    dart: [[2, 30], [20, 24], [48, 12], [72, 10], [97, 26], [98, 30]],
    tourer: [[4, 31], [6, 18], [28, 14], [36, 6], [62, 6], [70, 14], [94, 16], [96, 31]],
  };
  const pts = shapes[rig.shape] || shapes.tourer;
  const sx = w / 100;
  const sy = h / 40;
  ctx.fillStyle = rig.color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i
    ? ctx.lineTo(x + px * sx, y + py * sy)
    : ctx.moveTo(x + px * sx, y + py * sy)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1b1917';
  for (const wx of [0.24, 0.78]) {
    ctx.beginPath();
    ctx.arc(x + w * wx, y + h * 0.78, h * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBook(ctx, game, width, height) {
  ctx.fillStyle = '#2a1150';
  ctx.fillRect(0, 0, width, height);
  // Ruled lines, faint — the almanac's page.
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let y = 34; y < height; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  bookText(ctx, 'THE DESCENT BOOK', 36, 52, 62, RES_CREAM, 'left', true);
  bookText(ctx, `${RIGS.length} RIGS BY SILHOUETTE · ${DESCENTS.length} DESCENTS BY PROFILE`,
    width - 36, 52, 20, BOOK_MAROON, 'right', true);
  // Rig cards: cream tiles, the silhouette in the rig's colour,
  // the name in navy, the stat line under it.
  const gap = 12;
  const cardW = (width - 72 - gap * 5) / 6;
  RIGS.forEach((rig, i) => {
    const x = 36 + i * (cardW + gap);
    const y = 92;
    ctx.fillStyle = '#faf4e0';
    ctx.fillRect(x, y, cardW, 158);
    ctx.strokeStyle = 'rgba(36,26,18,0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, cardW, 158);
    rigProfile(ctx, rig, x + 14, y + 18, cardW - 28, 84);
    bookText(ctx, rig.name, x + cardW / 2, y + 122, 19, BOOK_NAVY, 'center', true);
    bookText(ctx, `MASS ${rig.mass} · BRAKE ${rig.brake} · COOL ${rig.cooling} · GRIP ${rig.grip}`,
      x + cardW / 2, y + 144, 10, '#5a4a72', 'center', true);
  });
  // Descent cards: teal tiles, the real elevation profile in
  // cream, the corner count huge in gold.
  const dW = (width - 72 - gap * 3) / 4;
  DESCENTS.forEach((d, i) => {
    const x = 36 + i * (dW + gap);
    const y = 270;
    ctx.fillStyle = BOOK_TEAL;
    ctx.fillRect(x, y, dW, 188);
    const corners = d.sections.filter((s) => s.curve !== 0).length;
    const profile = elevationProfile(buildTrack(d));
    const min = Math.min(...profile);
    const span = Math.max(...profile) - min || 1;
    const px0 = x + 16;
    const pw = dW - 92;
    const py0 = y + 22;
    const ph = 84;
    ctx.strokeStyle = '#f5efdd';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    profile.forEach((v, j) => {
      const px = px0 + (j / (profile.length - 1)) * pw;
      const py = py0 + ph - ((v - min) / span) * (ph - 6);
      return j ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.stroke();
    ctx.fillStyle = '#ff6a55';
    ctx.beginPath();
    ctx.arc(px0, py0 + ph - ((profile[0] - min) / span) * (ph - 6), 4.5, 0, Math.PI * 2);
    ctx.fill();
    bookText(ctx, `${corners}`, x + dW - 16, y + 44, 44, GOLD, 'right', true);
    bookText(ctx, 'CORNERS', x + 16, y + 128, 13, GOLD, 'left', true);
    bookText(ctx, d.name, x + 16, y + 150, 21, '#f5efdd', 'left', true);
    bookText(ctx, `${DROP_BY_DESCENT[d.id].toFixed(0)} M OF DROP · ${d.sections.length} SECTIONS`,
      x + 16, y + 172, 11, '#8fd8f2', 'left', true);
  });
  // The counted totals in big navy blocks.
  const totals = [
    [CORNERS_TOTAL, 'CORNERS', '4 DESCENTS · BY CURVATURE'],
    [CHAMPIONSHIP_LAPS, 'LAPS', '7 ROUNDS × 3 LAPS'],
    [(CHAMPIONSHIP_DISTANCE_M / 1000).toFixed(1), 'KILOMETRES', '21 LAPS × 1.6 KM'],
    [CHAMPIONSHIP_DROP_M.toLocaleString('en-US'), 'M OF DROP', 'SUM OF ALL 7 ROUNDS'],
    [RIVALS.length, 'RIVALS', '7 RACE · 1 RESTS, ROTATING'],
    [FEATS.length, 'FEATS', 'ALL CHECKED LIVE'],
  ];
  totals.forEach(([n, label, sub], i) => {
    const x = 36 + i * (cardW + gap);
    const y = 478;
    ctx.fillStyle = BOOK_NAVY;
    ctx.fillRect(x, y, cardW, 104);
    bookText(ctx, `${n}`, x + cardW / 2, y + 36, 40, GOLD, 'center', true);
    bookText(ctx, label, x + cardW / 2, y + 70, 15, '#f5efdd', 'center', true);
    bookText(ctx, sub, x + cardW / 2, y + 90, 10.5, '#2fe8d8', 'center', true);
  });
  // The field: eight small cards, silhouette and name and habit.
  bookText(ctx, 'THE FIELD — 8 RIVALS, EACH WITH A PRINTED HABIT AND ITS ANSWER',
    36, 606, 15, BOOK_MAROON, 'left', true);
  const rW = (width - 72 - gap * 7) / 8;
  RIVALS.forEach((r, i) => {
    const x = 36 + i * (rW + gap);
    const y = 622;
    ctx.fillStyle = '#faf4e0';
    ctx.fillRect(x, y, rW, 82);
    ctx.strokeStyle = 'rgba(36,26,18,0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, rW, 82);
    rigProfile(ctx, { shape: 'tourer', color: r.color }, x + 10, y + 8, rW - 20, 34);
    bookText(ctx, r.name, x + rW / 2, y + 56, 12.5, BOOK_NAVY, 'center', true);
    bookText(ctx, r.trait, x + rW / 2, y + 72, 8.5, '#5a4a72', 'center', true);
  });
  // The footer: the counted manifest, fitted to the page width.
  fitText(ctx, MANIFEST_LINE, width / 2, 752, 38, 20, width - 60, RES_CREAM, 'center');
}
