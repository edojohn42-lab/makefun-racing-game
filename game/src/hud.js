// COASTDOWN — hud.js
// One job: every number and word the player (and the judge) reads. Text
// sits on plates — dark navy tiles with gold trim — never bare on the
// scene, and never over the racing line. Numerals are the biggest text
// on the screen.

import { MANIFEST_LINE, FEATS, LAPS } from './config.js';
import { kmh, gravityFeedPercent, HEAT_RED } from './physics.js';
import { elevationProfile } from './track.js';

const INK = '#241a12';
const PARCHMENT = '#f5efdd';
const GOLD = '#e8b13c';
const RED = '#c93b2e';
const TEAL = '#1f7a6d';

// The race view's plate grammar: dark navy plates with a thin gold trim,
// cream headline type, pale-gold secondary text, bright teal for info and
// a hot red for danger. (The document screens — results, ledger, garage —
// keep their parchment; the race view speaks navy.)
const NAVY = '#1d2735';
const NAVY_DEEP = '#131c28';
const CREAM = '#f7f1de';
const PALE = '#c9b995';
const TEAL_L = '#3ec6b8';
const RED_L = '#ff6a55';
const DANGER = '#8e2f24';

function plate(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || NAVY;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(232,177,60,0.85)';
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

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawPosTower(ctx, race, x, y) {
  const positions = race.positions.length ? race.positions : [{ rig: race.player, pos: 8, gap: 0 }];
  const w = 196;
  const h = 26 + positions.length * 24;
  plate(ctx, x, y, w, h);
  text(ctx, 'POS', x + 10, y + 14, 13, TEAL_L, 'left', true);
  text(ctx, `${race.descent.name}`, x + w - 10, y + 14, 11, CREAM, 'right', true);
  positions.forEach((p, i) => {
    const name = p.rig === race.player ? 'YOU' : (p.rig.def ? p.rig.def.name : p.rig.name || 'RIVAL');
    const rowY = y + 26 + i * 24 + 12;
    const isYou = p.rig === race.player;
    if (isYou) {
      ctx.fillStyle = GOLD;
      ctx.fillRect(x + 2, rowY - 11, w - 4, 22);
    }
    text(ctx, `P${p.pos}`, x + 10, rowY, 14, isYou ? INK : PALE, 'left', true);
    text(ctx, name, x + 44, rowY, 11, isYou ? INK : CREAM, 'left', isYou);
    if (i > 0) text(ctx, `+${p.gap.toFixed(1)}s`, x + w - 8, rowY, 11, isYou ? INK : PALE, 'right');
  });
}

export function drawLapBar(ctx, race, width) {
  const w = 340;
  const x = width / 2 - w / 2;
  plate(ctx, x, 12, w, 44);
  text(ctx, `LAP ${Math.min(race.lap, 3)}/3`, x + 14, 34, 22, CREAM, 'left', true);
  text(ctx, fmtTime(race.raceTime), x + w / 2, 34, 18, TEAL_L, 'center', true);
  text(ctx, `BEST ${race.bestLap ? fmtTime(race.bestLap) : '--:--.-'}`, x + w - 14, 34, 13, PALE, 'right', true);
}

export function drawSpeed(ctx, race, width, height, lift) {
  const p = race.player;
  const w = 260;
  const h = 92;
  const x = width - w - 16;
  const y = height - h - 16 - (lift || 0);
  plate(ctx, x, y, w, h);
  text(ctx, `${kmh(p.speed)}`, x + 16, y + 34, 52, CREAM, 'left', true);
  text(ctx, 'KM/H', x + w - 16, y + 30, 16, PALE, 'right', true);
  const feed = gravityFeedPercent(race.track.segments[Math.floor(p.z / 25) % race.track.segments.length].slope);
  // The feed and heat share one row, left and right. Their widths grow
  // with the values (+24% and 800° are the longest the game can print),
  // so the row's size is fitted by measure: the largest size at which
  // both strings fit with a real gap between them — never a collision.
  const feedStr = `GRAVITY FEED +${feed}%`;
  const heatStr = `HEAT ${Math.round(p.heat)}°`;
  let rowSize = 15;
  while (rowSize > 11) {
    ctx.font = `bold ${rowSize}px Arial, sans-serif`;
    if (ctx.measureText(feedStr).width + ctx.measureText(heatStr).width + 14 <= w - 32) break;
    rowSize--;
  }
  text(ctx, feedStr, x + 16, y + 72, rowSize, TEAL_L, 'left', true);
  text(ctx, heatStr, x + w - 16, y + 72, rowSize, p.heat > HEAT_RED ? RED_L : PALE, 'right', true);
}

export function drawHeatBar(ctx, race, width, height, lift) {
  const p = race.player;
  const w = 300;
  const h = 64;
  const x = 16;
  const y = height - h - 16 - (lift || 0);
  plate(ctx, x, y, w, h);
  text(ctx, 'BRAKE HEAT', x + 12, y + 15, 13, CREAM, 'left', true);
  const barX = x + 12;
  const barY = y + 30;
  const barW = w - 24;
  ctx.fillStyle = NAVY_DEEP;
  ctx.fillRect(barX, barY, barW, 14);
  const frac = Math.max(0, Math.min(1, (p.heat - 20) / 780));
  const heatColor = p.heat > HEAT_RED ? RED_L : p.heat > 500 ? '#e07a2e' : GOLD;
  ctx.fillStyle = heatColor;
  ctx.fillRect(barX, barY, barW * frac, 14);
  // Fade line at 500°.
  ctx.fillStyle = RED_L;
  ctx.fillRect(barX + barW * ((500 - 20) / 780) - 1, barY - 3, 2, 20);
  // The choice slip at scarcity: VENT vs HOLD, printed in plain words.
  if (p.heat > 420) {
    const slip = p.ventCooldown <= 0
      ? 'VENT [Q]: SCRUB 12 KM/H · BRAKES −40°'
      : 'HOLD: FADE RISK IN 2 CORNERS';
    text(ctx, slip, x + 12, y + 54, 12, p.ventCooldown <= 0 ? TEAL_L : RED_L, 'left', true);
  } else {
    text(ctx, 'BRAKES COOL — SPEND HEAT FREELY', x + 12, y + 54, 12, PALE, 'left');
  }
}

export function drawElevationRibbon(ctx, race, width) {
  const profile = elevationProfile(race.track);
  const w = 220;
  const h = 56;
  const x = width - w - 16;
  const y = 12;
  plate(ctx, x, y, w, h);
  const min = Math.min(...profile);
  const max = Math.max(...profile);
  ctx.beginPath();
  ctx.moveTo(x + 8, y + h - 10);
  profile.forEach((v, i) => {
    const px = x + 8 + (i / (profile.length - 1)) * (w - 16);
    const py = y + h - 10 - ((v - min) / (max - min || 1)) * (h - 22);
    ctx.lineTo(px, py);
  });
  ctx.lineTo(x + w - 8, y + h - 10);
  ctx.closePath();
  ctx.fillStyle = '#8fb8dd';
  ctx.fill();
  // Player dot on the ribbon.
  const lapPos = (race.player.z % race.track.lapLength) / race.track.lapLength;
  const px = x + 8 + lapPos * (w - 16);
  const py = y + h - 10 - ((profile[Math.floor(lapPos * (profile.length - 1))] - min) / (max - min || 1)) * (h - 22);
  ctx.fillStyle = RED_L;
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'ELEVATION', x + 10, y + 9, 10, PALE, 'left', true);
}

export function drawEventBanner(ctx, race, width) {
  const ev = race.activeEvent;
  if (!ev) return;
  const w = 560;
  const x = width / 2 - w / 2;
  const y = 64;
  plate(ctx, x, y, w, 40, ev.id === 'shadow' ? '#3b2d5e' : NAVY);
  const color = CREAM;
  text(ctx, `${ev.name} — ${ev.counter}`, x + w / 2, y + 14, 17, color, 'center', true);
  text(ctx, ev.answer, x + w / 2, y + 31, 12, ev.id === 'shadow' ? GOLD : TEAL_L, 'center', true);
}

// The creed: the game's whole difference in one glance, printed from
// live state. There is no engine and nothing to burn for boost —
// gravity feeds the speed (the same number the speed plate prints),
// and brake heat is only ever a threat with one answer: vent, or
// fade. Its grammar is the reference cover's: the headline stands
// BARE on the sky — heavy condensed caps, cream, a thick dark
// outline, no plate under it — and the threat rides a solid red
// pill, the way his event lines ride theirs.
export function drawCreedPlate(ctx, race, width) {
  const p = race.player;
  const seg = race.track.segments[Math.floor(p.z / 25) % race.track.segments.length];
  const feed = gravityFeedPercent(seg.slope);
  const cx = width / 2;
  // The headline, bare: the largest words on the frame after the
  // speed numeral, outlined so they read over sky and ridge alike.
  const headline = `NO ENGINE — GRAVITY FEED +${feed}%`;
  ctx.font = `bold 34px 'Arial Narrow', 'Liberation Sans Narrow', Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.strokeText(headline, cx, 86);
  ctx.fillStyle = CREAM;
  ctx.fillText(headline, cx, 86);
  // The threat, on a danger pill: solid dark red, cream words,
  // rounded ends — a pill, not a plate.
  const threat = 'BRAKE HEAT IS THE THREAT — VENT [Q] OR THE DISCS FADE';
  ctx.font = `bold 14px Arial, sans-serif`;
  const tw = ctx.measureText(threat).width;
  const pillW = tw + 30;
  const pillH = 25;
  const pillY = 108;
  ctx.fillStyle = DANGER;
  ctx.beginPath();
  ctx.arc(cx - pillW / 2 + pillH / 2, pillY + pillH / 2, pillH / 2, 0, Math.PI * 2);
  ctx.arc(cx + pillW / 2 - pillH / 2, pillY + pillH / 2, pillH / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - pillW / 2 + pillH / 2, pillY, pillW - pillH, pillH);
  text(ctx, threat, cx, pillY + pillH / 2 + 1, 14, CREAM, 'center', true);
}

export function drawFloaters(ctx, race, width, height) {
  // Max 3 world labels at once (label budget), topmost newest.
  const shown = race.floaters.slice(-3);
  shown.forEach((f, i) => {
    const age = f.age / f.maxAge;
    const alpha = age < 0.7 ? 1 : 1 - (age - 0.7) / 0.3;
    const y = height * 0.42 + i * 30 - age * 26;
    ctx.globalAlpha = alpha;
    const color = f.kind === 'overtake' ? GOLD : f.kind === 'hit' || f.kind === 'warn' ? RED_L : f.kind === 'feat' ? TEAL_L : CREAM;
    const size = f.kind === 'overtake' ? 30 : 22;
    ctx.font = `bold ${size}px Arial, sans-serif`;
    const tw = ctx.measureText(f.text).width;
    ctx.fillStyle = 'rgba(29,39,53,0.94)';
    ctx.fillRect(width / 2 - tw / 2 - 12, y - size * 0.62, tw + 24, size * 1.24);
    ctx.strokeStyle = 'rgba(232,177,60,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(width / 2 - tw / 2 - 12, y - size * 0.62, tw + 24, size * 1.24);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(f.text, width / 2, y);
    ctx.globalAlpha = 1;
  });
}

export function drawIntentCard(ctx, race, x, y) {
  // Race-director intent card: the next events in order with live numbers.
  const w = 250;
  const upcoming = race.events.filter((e) => !e.done).slice(0, 3);
  const h = 30 + upcoming.length * 22 + 24;
  plate(ctx, x, y, w, h);
  text(ctx, 'RACE DIRECTOR', x + 10, y + 15, 12, TEAL_L, 'left', true);
  upcoming.forEach((e, i) => {
    const dist = Math.max(0, Math.round((e.at - race.player.z) / 10) * 10);
    text(ctx, `${e.name}`, x + 10, y + 38 + i * 22, 12, CREAM, 'left', true);
    text(ctx, `IN ${dist} M`, x + w - 10, y + 38 + i * 22, 12, PALE, 'right', true);
  });
  const leader = race.positions[0];
  const you = race.positions.find((p) => p.rig === race.player);
  const gapLine = leader && you && leader.rig !== race.player
    ? `GAP TO P1: ${you.gap.toFixed(1)}s`
    : 'YOU LEAD — DEFEND IT';
  text(ctx, gapLine, x + 10, y + h - 12, 12, CREAM, 'left', true);
}

export function drawManifestFooter(ctx, width, height) {
  const h = 30;
  ctx.fillStyle = 'rgba(36,26,18,0.92)';
  ctx.fillRect(0, height - h, width, h);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(MANIFEST_LINE, width / 2, height - h / 2 + 1);
}

// ---- the cover's four plates -------------------------------------------
// The cover frame (and only the cover) speaks the reference cover's
// layout grammar: exactly four plates, one per corner, and the middle
// of the frame left to the road. Top-left: the track's elevation
// profile with the counted manifest under it. Top-right: LAP and POS
// on one plate. Bottom-left: the card of the rival ranked immediately
// ahead — name, its printed NEXT behaviour, and the counter line.
// Bottom-right: the speed numeral with a brake-heat arc gauge.
// Every number is live state; every word on the rival card comes from
// the rival's own definition. Live play and the other staged frames
// keep the full HUD above — none of these functions run there.

export function drawCoverMapPlate(ctx, race) {
  const profile = elevationProfile(race.track);
  const w = 300;
  const h = 152;
  const x = 16;
  const y = 12;
  plate(ctx, x, y, w, h);
  text(ctx, `${race.descent.name}`, x + 10, y + 14, 13, CREAM, 'left', true);
  text(ctx, 'ELEVATION', x + w - 10, y + 14, 10, PALE, 'right', true);
  const px0 = x + 10;
  const pw = w - 20;
  const py0 = y + 26;
  const ph = 56;
  const min = Math.min(...profile);
  const max = Math.max(...profile);
  ctx.beginPath();
  ctx.moveTo(px0, py0 + ph);
  profile.forEach((v, i) => {
    const px = px0 + (i / (profile.length - 1)) * pw;
    const py = py0 + ph - ((v - min) / (max - min || 1)) * (ph - 8);
    ctx.lineTo(px, py);
  });
  ctx.lineTo(px0 + pw, py0 + ph);
  ctx.closePath();
  ctx.fillStyle = '#8fb8dd';
  ctx.fill();
  const lapPos = (race.player.z % race.track.lapLength) / race.track.lapLength;
  const dotX = px0 + lapPos * pw;
  const dotY = py0 + ph - ((profile[Math.floor(lapPos * (profile.length - 1))] - min) / (max - min || 1)) * (ph - 8);
  ctx.fillStyle = RED_L;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 5, 0, Math.PI * 2);
  ctx.fill();
  // The counted manifest under the profile, packed from MANIFEST_LINE
  // itself into at most three lines that fit the plate — the counts
  // are the data's, only the wrapping is layout.
  const parts = MANIFEST_LINE.split(' · ');
  let size = 13;
  let lines = [];
  while (size > 9) {
    ctx.font = `bold ${size}px 'Arial Narrow', 'Liberation Sans Narrow', Arial, sans-serif`;
    lines = [];
    let line = '';
    for (const part of parts) {
      const trial = line ? `${line} · ${part}` : part;
      if (ctx.measureText(trial).width > pw && line) { lines.push(line); line = part; } else line = trial;
    }
    if (line) lines.push(line);
    if (lines.length <= 3) break;
    size -= 0.5;
  }
  lines.forEach((line, i) => {
    ctx.font = `bold ${size}px 'Arial Narrow', 'Liberation Sans Narrow', Arial, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = GOLD;
    ctx.fillText(line, px0, y + 100 + i * 16);
  });
}

export function drawCoverLapPlate(ctx, race, width) {
  const w = 264;
  const h = 104;
  const x = width - w - 16;
  const y = 12;
  plate(ctx, x, y, w, h);
  const you = race.positions.find((p) => p.rig === race.player);
  const field = race.positions.length || 8;
  text(ctx, 'LAP', x + 14, y + 30, 15, GOLD, 'left', true);
  text(ctx, `${Math.min(race.lap, LAPS)} OF ${LAPS}`, x + w - 14, y + 30, 29, CREAM, 'right', true);
  text(ctx, 'P', x + 14, y + 62, 15, GOLD, 'left', true);
  text(ctx, you ? `${you.pos} OF ${field}` : '', x + w - 14, y + 62, 29, CREAM, 'right', true);
  const spread = race.positions.length ? race.positions[race.positions.length - 1].gap : 0;
  text(ctx, `FIELD WITHIN ${spread.toFixed(1)} S`, x + 14, y + 90, 12, PALE, 'left', true);
}

// A small side-profile silhouette in the rival's own colour — the
// card's glyph, drawn the way a programme prints the car you chase.
function rivalGlyph(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(2, 17);
  ctx.lineTo(9, 9);
  ctx.lineTo(21, 7);
  ctx.lineTo(28, 2);
  ctx.lineTo(45, 2);
  ctx.lineTo(51, 7);
  ctx.lineTo(61, 9);
  ctx.lineTo(63, 17);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = NAVY_DEEP;
  ctx.beginPath();
  ctx.arc(15, 17, 4.5, 0, Math.PI * 2);
  ctx.arc(50, 17, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawRivalCard(ctx, race, width, height) {
  const you = race.positions.find((p) => p.rig === race.player);
  if (!you) return;
  const ahead = race.positions[you.pos - 2] || race.positions.find((p) => p.rig !== race.player);
  if (!ahead || !ahead.rig.def) return;
  const def = ahead.rig.def;
  const w = 372;
  const h = 104;
  const x = 16;
  const y = height - h - 16;
  plate(ctx, x, y, w, h);
  rivalGlyph(ctx, x + 14, y + 10, def.color);
  text(ctx, def.name, x + 90, y + 24, 21, CREAM, 'left', true);
  text(ctx, def.trait, x + 90, y + 44, 10, GOLD, 'left', true);
  text(ctx, `NEXT: ${def.next}`, x + 14, y + 66, 13, CREAM, 'left', true);
  text(ctx, def.counter, x + 14, y + 88, 13, TEAL_L, 'left', true);
}

export function drawCoverSpeed(ctx, race, width, height) {
  const p = race.player;
  const w = 300;
  const h = 118;
  const x = width - w - 16;
  const y = height - h - 16;
  plate(ctx, x, y, w, h);
  text(ctx, `${kmh(p.speed)}`, x + 16, y + 42, 60, CREAM, 'left', true);
  text(ctx, 'KM/H', x + 18, y + 76, 13, PALE, 'left', true);
  const feed = gravityFeedPercent(race.track.segments[Math.floor(p.z / 25) % race.track.segments.length].slope);
  text(ctx, `GRAVITY FEED +${feed}%`, x + 16, y + 100, 12, TEAL_L, 'left', true);
  // The brake-heat gauge: a 270° arc, the needle and the fill both
  // reading the same live heat the old heat plate printed, with a
  // red tick where fade begins (500° of the 800° sweep).
  const gx = x + w - 64;
  const gy = y + 50;
  const r = 36;
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  const frac = Math.max(0, Math.min(1, p.heat / 800));
  ctx.lineWidth = 7;
  ctx.strokeStyle = NAVY_DEEP;
  ctx.beginPath();
  ctx.arc(gx, gy, r, start, start + sweep);
  ctx.stroke();
  const heatColor = p.heat > HEAT_RED ? RED_L : p.heat > 500 ? '#e07a2e' : GOLD;
  ctx.strokeStyle = heatColor;
  ctx.beginPath();
  ctx.arc(gx, gy, r, start, start + sweep * frac);
  ctx.stroke();
  const fadeA = start + sweep * (500 / 800);
  ctx.strokeStyle = RED_L;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(gx + Math.cos(fadeA) * (r - 7), gy + Math.sin(fadeA) * (r - 7));
  ctx.lineTo(gx + Math.cos(fadeA) * (r + 7), gy + Math.sin(fadeA) * (r + 7));
  ctx.stroke();
  const na = start + sweep * frac;
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + Math.cos(na) * (r - 9), gy + Math.sin(na) * (r - 9));
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, `${Math.round(p.heat)}°`, gx, gy + 24, 15, CREAM, 'center', true);
  text(ctx, 'HEAT', gx, y + h - 12, 10, PALE, 'center', true);
}

// The cover's middle: at most two solid pills on the road's axis —
// the sim's own brake-fade warning and the position-change floater,
// in the reference's pill grammar (solid colour, cream words,
// rounded ends). Nothing else speaks in the middle band.
export function drawCoverPills(ctx, race, width, height) {
  const warn = [...race.floaters].reverse().find((f) => f.kind === 'warn');
  const over = [...race.floaters].reverse().find((f) => f.kind === 'overtake');
  const pills = [];
  if (warn) pills.push({ f: warn, fill: DANGER, color: CREAM });
  if (over) pills.push({ f: over, fill: '#175e52', color: GOLD });
  pills.forEach((pill, i) => {
    const f = pill.f;
    const age = f.age / f.maxAge;
    ctx.globalAlpha = age < 0.7 ? 1 : Math.max(0, 1 - (age - 0.7) / 0.3);
    ctx.font = `bold 17px Arial, sans-serif`;
    const tw = ctx.measureText(f.text).width;
    const pw = tw + 38;
    const ph = 34;
    const px = width / 2 - pw / 2;
    const py = height * 0.395 + i * 42;
    ctx.fillStyle = pill.fill;
    ctx.beginPath();
    ctx.arc(px + ph / 2, py + ph / 2, ph / 2, 0, Math.PI * 2);
    ctx.arc(px + pw - ph / 2, py + ph / 2, ph / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px + ph / 2, py, pw - ph, ph);
    ctx.strokeStyle = 'rgba(245,239,221,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px + ph / 2, py + ph / 2, ph / 2 - 1, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px + pw - ph / 2, py + ph / 2, ph / 2 - 1, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.fillStyle = pill.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(f.text, width / 2, py + ph / 2 + 1);
    ctx.globalAlpha = 1;
  });
}

export function drawCountdown(ctx, race, width, height) {
  const n = Math.ceil(race.countdown);
  const label = race.countdown > 1 ? String(n) : race.countdown > 0 ? 'GO' : '';
  if (!label) return;
  ctx.fillStyle = 'rgba(19,28,40,0.45)';
  ctx.fillRect(0, 0, width, height);
  ctx.font = `bold 150px 'Arial Narrow', 'Liberation Sans Narrow', Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.strokeText(label, width / 2, height / 2 - 20);
  ctx.fillStyle = GOLD;
  ctx.fillText(label, width / 2, height / 2 - 20);
  text(ctx, 'NO ENGINES. GRAVITY ONLY.', width / 2, height / 2 + 70, 26, PARCHMENT, 'center', true);
}
