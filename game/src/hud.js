// COASTDOWN — hud.js
// One job: every number and word the player (and the judge) reads. Text
// sits on plates — dark navy tiles with gold trim — never bare on the
// scene, and never over the racing line. Numerals are the biggest text
// on the screen.

import { MANIFEST_LINE, FEATS, LAPS, RIGS, DESCENTS, RIVALS } from './config.js';
import { kmh, gravityFeedPercent, HEAT_RED } from './physics.js';
import { elevationProfile } from './track.js';

const INK = '#241a12';
const PARCHMENT = '#f5efdd';
const GOLD = '#e8b13c';
// The one condensed stack every headline in the game is set in.
const COND = "'Arial Narrow', 'Liberation Sans Narrow', Arial, sans-serif";
const RED = '#c93b2e';
const TEAL = '#1f7a6d';

// The race view's plate grammar: dark navy plates, thin gold
// trim, cream headlines, pale-gold secondary text, teal for
// info, hot red for danger. (The document screens keep their
// parchment; the race view speaks navy.)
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

// The creed: the game's whole difference in one glance, printed
// from live state. There is no engine and nothing to burn for
// boost — gravity feeds the speed, and brake heat is only ever a
// threat with one answer: vent, or fade. The headline stands
// BARE on the sky — heavy condensed caps, cream, a thick dark
// outline, no plate — and the threat rides a solid red pill.
export function drawCreedPlate(ctx, race, width) {
  const p = race.player;
  const seg = race.track.segments[Math.floor(p.z / 25) % race.track.segments.length];
  const feed = gravityFeedPercent(seg.slope);
  const cx = width / 2;
  // The headline, bare: the largest words on the frame after the
  // speed numeral, outlined so they read over sky and ridge alike.
  const headline = `NO ENGINE — GRAVITY FEED +${feed}%`;
  ctx.font = `bold 34px ${COND}`;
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

// ---- the staged frames' strip grammar -------------------------------
// The staged race frames (cover + shadow): a thin top strip
// (LAP · POS · FIELD WITHIN left, a short counted manifest
// centre, the next event's countdown right) and a bottom strip
// (the rival line as bare text left, speed numeral + heat gauge
// right) — no corner plates. The shadow frame swaps the rival
// line for the boss card (medallion, phase line, the shadow's
// rule in teal). Live play keeps the plate HUD; these never run
// there.

const STRIP_TOP = 62;
const STRIP_BOT = 84;

function stripBand(ctx, width, y, h) {
  ctx.fillStyle = 'rgba(17,23,33,0.88)';
  ctx.fillRect(0, y, width, h);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, y === 0 ? h - 2 : y, width, 2);
}

// Bold condensed text, shrunk from size to min until it fits
// maxW — fitted, never clipped. Shared with the document
// screens (screens.js), whose headlines fit the same way.
export function fitText(ctx, str, x, y, size, min, maxW, color, align) {
  let s = size;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  while (s > min) {
    ctx.font = `bold ${s}px ${COND}`;
    if (ctx.measureText(str).width <= maxW) break;
    s -= 1;
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  return s;
}

export function drawTopStrip(ctx, race, width, mode) {
  stripBand(ctx, width, 0, STRIP_TOP);
  const cy = STRIP_TOP / 2 + 1;
  // Left cluster: small gold labels, big cream numerals.
  const you = race.positions.find((p) => p.rig === race.player);
  const field = race.positions.length || 8;
  const spread = race.positions.length ? race.positions[race.positions.length - 1].gap : 0;
  const segs = [
    ['LAP', `${Math.min(race.lap, LAPS)} OF ${LAPS}`],
    ['P', you ? `${you.pos} OF ${field}` : ''],
    ['FIELD WITHIN', `${spread.toFixed(1)} S`],
  ];
  let x = 18;
  ctx.textBaseline = 'middle';
  segs.forEach(([label, value], i) => {
    if (i > 0) { text(ctx, '·', x + 2, cy, 20, PALE, 'left', true); x += 16; }
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.fillText(label, x, cy - 1);
    x += ctx.measureText(label).width + 7;
    ctx.font = `bold 26px ${COND}`;
    ctx.fillStyle = CREAM;
    ctx.fillText(value, x, cy);
    x += ctx.measureText(value).width + 14;
  });
  // Centre: a short counted manifest — three of our counts, the
  // way his centre strip prints three of his.
  text(ctx, `${RIGS.length} RIGS · ${DESCENTS.length} DESCENTS · ${RIVALS.length} RIVALS`,
    width / 2, cy, 17, CREAM, 'center', true);
  // Right: the countdown — the next event's distance on the
  // cover, the shadow's own distance on the boss frame.
  let right;
  if (mode === 'shadow') {
    right = `THE SHADOW ${Math.round(race.shadow.distance)} M BACK`;
  } else {
    const ev = race.events.find((e) => !e.done && e.at > race.player.z);
    right = ev
      ? `${ev.name} IN ${(Math.round((ev.at - race.player.z) / 10) * 10).toLocaleString('en-US')} M`
      : race.descent.corner;
  }
  fitText(ctx, right, width - 18, cy, 20, 13, width * 0.3, CREAM, 'right');
}

// The strip's right cluster, shared by both race frames: the
// huge speed numeral, KM/H over the gravity feed (his GEAR slot
// is our feed — there is no engine and nothing to shift), and
// the brake-heat arc gauge with its number inside.
function drawStripSpeed(ctx, race, width, height) {
  const p = race.player;
  const y0 = height - STRIP_BOT;
  const gx = width - 58;
  const gy = y0 + 36;
  const r = 27;
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  const frac = Math.max(0, Math.min(1, p.heat / 800));
  ctx.lineWidth = 6;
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
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(gx + Math.cos(fadeA) * (r - 6), gy + Math.sin(fadeA) * (r - 6));
  ctx.lineTo(gx + Math.cos(fadeA) * (r + 6), gy + Math.sin(fadeA) * (r + 6));
  ctx.stroke();
  const na = start + sweep * frac;
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + Math.cos(na) * (r - 8), gy + Math.sin(na) * (r - 8));
  ctx.stroke();
  text(ctx, `${Math.round(p.heat)}°`, gx, gy + 26, 13, CREAM, 'center', true);
  text(ctx, 'HEAT', gx, y0 + STRIP_BOT - 10, 9, PALE, 'center', true);
  const seg = race.track.segments[Math.floor(p.z / 25) % race.track.segments.length];
  const feed = gravityFeedPercent(seg.slope);
  text(ctx, `${kmh(p.speed)}`, gx - 128, y0 + STRIP_BOT / 2, 56, CREAM, 'right', true);
  text(ctx, 'KM/H', gx - 116, y0 + 27, 14, PALE, 'left', true);
  text(ctx, `FEED +${feed}%`, gx - 116, y0 + 53, 13, TEAL_L, 'left', true);
}

export function drawBottomStripRace(ctx, race, width, height) {
  stripBand(ctx, width, height - STRIP_BOT, STRIP_BOT);
  const y0 = height - STRIP_BOT;
  // The rival line as bare text on the strip: the chase target —
  // the leader, or the chaser when you lead. Name and the printed
  // NEXT behaviour in cream, the counter in teal with its arrow.
  let target = race.positions[0];
  if (!target || target.rig === race.player) target = race.positions[1];
  if (target && target.rig.def) {
    const def = target.rig.def;
    fitText(ctx, `${def.name} · NEXT: ${def.next}`, 18, y0 + 28, 20, 13, width - 430, CREAM, 'left');
    fitText(ctx, `→ ${def.counter}`, 18, y0 + 58, 17, 12, width - 430, TEAL_L, 'left');
  }
  drawStripSpeed(ctx, race, width, height);
}

// The shadow's phase, from its real distance: the terminator is
// a line on the mountain while it is far, comes down as it
// closes, and is at your heels inside eighty metres.
function shadowPhase(distance) {
  if (distance > 160) return { n: 1, name: 'A LINE ON THE MOUNTAIN' };
  if (distance > 80) return { n: 2, name: 'THE DARK COMES DOWN' };
  return { n: 3, name: 'AT YOUR HEELS' };
}

export function drawBottomStripShadow(ctx, race, width, height) {
  stripBand(ctx, width, height - STRIP_BOT, STRIP_BOT);
  const y0 = height - STRIP_BOT;
  const cy = y0 + STRIP_BOT / 2;
  // The boss card's medallion: a gold-ringed disc, half daylight,
  // half the dark that is coming down the mountain.
  const mx = 54;
  ctx.fillStyle = '#e8d9a8';
  ctx.beginPath();
  ctx.arc(mx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17121f';
  ctx.beginPath();
  ctx.moveTo(mx, cy - 30);
  ctx.arc(mx, cy, 30, -Math.PI / 2, Math.PI / 2, true);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = GOLD;
  ctx.beginPath();
  ctx.arc(mx, cy, 31, 0, Math.PI * 2);
  ctx.stroke();
  const ph = shadowPhase(race.shadow.distance);
  fitText(ctx, `THE SHADOW · PHASE ${ph.n} OF 3: ${ph.name}`, 102, y0 + 28, 20, 13, width - 530, CREAM, 'left');
  fitText(ctx, 'UNDER 108 KM/H THE DARK GAINS 4 M A SECOND → STAY IN THE LIGHT — VENT NOTHING',
    102, y0 + 58, 16, 11, width - 530, TEAL_L, 'left');
  drawStripSpeed(ctx, race, width, height);
}

// The boss frame's headline: the menace named, huge, bare on the
// dusk sky, with the phase effect and its numbers as the subline.
export function drawShadowHeadline(ctx, race, width) {
  const cx = width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = `bold 56px ${COND}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = INK;
  ctx.strokeText('THE SHADOW', cx, 118);
  ctx.fillStyle = CREAM;
  ctx.fillText('THE SHADOW', cx, 118);
  const sub = `ON LAP ${Math.min(race.lap, LAPS)} OF ${LAPS}: THE DARK GAINS 4 M A SECOND UNDER 108 KM/H`;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.strokeText(sub, cx, 154);
  ctx.fillStyle = CREAM;
  ctx.fillText(sub, cx, 154);
}

// The descent's elevation profile floating bare in the scene —
// our map, the way his track map floats: no plate, a dark
// under-stroke for legibility, the cream line, the red dot where
// you are on the lap.
export function drawStripMap(ctx, race, x, y, w, h) {
  const profile = elevationProfile(race.track);
  const min = Math.min(...profile);
  const max = Math.max(...profile);
  const pts = profile.map((v, i) => [
    x + (i / (profile.length - 1)) * w,
    y + h - ((v - min) / (max - min || 1)) * h,
  ]);
  for (const [lw, col] of [[5.5, 'rgba(20,16,12,0.75)'], [2.5, CREAM]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
  }
  const lapPos = (race.player.z % race.track.lapLength) / race.track.lapLength;
  const idx = Math.floor(lapPos * (profile.length - 1));
  ctx.fillStyle = RED_L;
  ctx.beginPath();
  ctx.arc(pts[idx][0], pts[idx][1], 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(pts[idx][0], pts[idx][1], 5.5, 0, Math.PI * 2);
  ctx.stroke();
}

// The staged frames' middle: at most two solid pills on the
// road's axis, and they are the sim's own floaters — the brake-
// fade warning first, then the overtake, then the shadow's own
// line. Nothing else speaks in the middle band.
export function drawStripPills(ctx, race, width, height) {
  const kinds = ['warn', 'overtake', 'shadow', 'hit', 'event', 'telegraph', 'feat', 'lap', 'vent', 'go', 'info'];
  const found = [];
  for (const kind of kinds) {
    const f = [...race.floaters].reverse().find((fl) => fl.kind === kind);
    if (f) found.push(f);
    if (found.length === 2) break;
  }
  found.forEach((f, i) => {
    const age = f.age / f.maxAge;
    ctx.globalAlpha = age < 0.7 ? 1 : Math.max(0, 1 - (age - 0.7) / 0.3);
    const fill = f.kind === 'warn' || f.kind === 'hit' ? DANGER
      : f.kind === 'overtake' ? '#175e52'
        : f.kind === 'shadow' ? '#3b2d5e' : NAVY;
    const color = f.kind === 'overtake' ? GOLD : CREAM;
    ctx.font = `bold 17px Arial, sans-serif`;
    const tw = ctx.measureText(f.text).width;
    const pw = tw + 38;
    const ph = 34;
    const px = width / 2 - pw / 2;
    const py = height * 0.395 + i * 42;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(px + ph / 2, py + ph / 2, ph / 2, 0, Math.PI * 2);
    ctx.arc(px + pw - ph / 2, py + ph / 2, ph / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px + ph / 2, py, pw - ph, ph);
    ctx.fillStyle = color;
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
  ctx.font = `bold 150px ${COND}`;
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
