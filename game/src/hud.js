// hud.js — everything the judge reads: POS tower, LAP + clock, SPEED + GRAVITY FEED,
// brake-heat bar with the VENT/HOLD choice slip, elevation ribbon, event telegraph
// with its counter, the race-director intent card, and the counted manifest footer.
// HUD lives in the corners only — the road is never covered.
import { CANVAS_H, CANVAS_W, MANIFEST } from './config.js';
import { elevationProfile } from './track.js';
import { gravityFeed, kmh } from './physics.js';

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 800} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, fill, alpha) {
  ctx.globalAlpha = alpha === undefined ? 0.88 : alpha;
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

/** POS tower, left edge: P1–P8 with gaps, player row highlighted. */
export function drawPosTower(ctx, race) {
  const rows = race.gaps.length ? race.gaps : [];
  panel(ctx, 16, 120, 210, 30 + rows.length * 26, '#14100c', 0.82);
  text(ctx, 'POS', 30, 128, 16, '#ffd94a');
  rows.forEach((row, i) => {
    const y = 152 + i * 26;
    const isPlayer = row.driver === race.player;
    if (isPlayer) { ctx.fillStyle = 'rgba(255,217,74,0.25)'; ctx.fillRect(20, y - 2, 202, 24); }
    const name = isPlayer ? 'YOU' : race.rivals.find((r) => r.driver === row.driver).name;
    text(ctx, 'P' + row.pos, 30, y, 15, isPlayer ? '#ffd94a' : '#ffffff');
    text(ctx, name, 64, y, 12, isPlayer ? '#ffd94a' : '#e8e8e8');
    text(ctx, row.pos === 1 ? 'LEAD' : '+' + row.gap.toFixed(1) + 's', 214, y, 12, '#b8b8b8', 'right');
  });
}

/** LAP + race clock, top centre. */
export function drawLapClock(ctx, race) {
  panel(ctx, CANVAS_W / 2 - 170, 14, 340, 56, '#14100c', 0.82);
  text(ctx, 'LAP ' + Math.min(race.player.lap, 3) + '/3', CANVAS_W / 2 - 150, 24, 26, '#ffffff');
  text(ctx, fmtTime(race.time), CANVAS_W / 2 + 20, 26, 22, '#7ae0ff');
  text(ctx, 'BEST ' + fmtTime(race.player.bestLap) + '  LAST ' + fmtTime(race.player.lastLap), CANVAS_W / 2, 52, 12, '#b8b8b8', 'center');
}

/** Elevation ribbon + minimap, top right: the track shape you remember. */
export function drawElevation(ctx, race) {
  const profile = elevationProfile(race.track, 90);
  const x0 = CANVAS_W - 250, y0 = 20, w = 230, h = 64;
  panel(ctx, x0 - 8, y0 - 6, w + 16, h + 26, '#14100c', 0.82);
  const min = Math.min(...profile), max = Math.max(...profile);
  ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 3; ctx.beginPath();
  profile.forEach((v, i) => {
    const x = x0 + (i / (profile.length - 1)) * w;
    const y = y0 + h - ((v - min) / Math.max(1, max - min)) * h;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  // player dot on the ribbon
  const frac = ((race.player.z % race.track.total) + race.track.total) % race.track.total / race.track.total;
  const px = x0 + frac * w;
  const py = y0 + h - ((profile[Math.floor(frac * (profile.length - 1))] - min) / Math.max(1, max - min)) * h;
  ctx.fillStyle = '#ff5a2e'; ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
  text(ctx, race.track.def.name + ' · ' + race.track.def.corner, x0, y0 + h + 6, 12, '#ffffff');
}

/** Big speed readout + GRAVITY FEED, bottom right. */
export function drawSpeed(ctx, race) {
  const p = race.player;
  panel(ctx, CANVAS_W - 250, CANVAS_H - 128, 234, 112, '#14100c', 0.82);
  text(ctx, String(kmh(p.speed)), CANVAS_W - 236, CANVAS_H - 122, 56, '#ffffff');
  text(ctx, 'KM/H', CANVAS_W - 96, CANVAS_H - 96, 20, '#b8b8b8');
  const feed = gravityFeed(race.track, p.z);
  text(ctx, 'GRAVITY FEED +' + feed + '%', CANVAS_W - 236, CANVAS_H - 58, 18, feed > 50 ? '#7dff8a' : '#ffd94a');
  text(ctx, 'NO ENGINE · SLOPE IS THE MOTOR', CANVAS_W - 236, CANVAS_H - 34, 11, '#b8b8b8');
}

/** Brake-heat bar, bottom left, with the VENT vs HOLD choice slip at scarcity. */
export function drawHeat(ctx, race) {
  const p = race.player;
  const heatPct = Math.min(1, p.heat / 750);
  panel(ctx, 16, CANVAS_H - 128, 300, 112, '#14100c', 0.82);
  text(ctx, 'BRAKE HEAT', 30, CANVAS_H - 120, 16, '#ffffff');
  const barX = 30, barY = CANVAS_H - 94, barW = 272, barH = 20;
  ctx.fillStyle = '#2a2a30'; ctx.fillRect(barX, barY, barW, barH);
  const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  grad.addColorStop(0, '#2e9ec3'); grad.addColorStop(0.55, '#ffd94a'); grad.addColorStop(1, '#ff3a1e');
  ctx.fillStyle = grad; ctx.fillRect(barX, barY, barW * heatPct, barH);
  // fade line at 500°
  ctx.fillStyle = '#ffffff'; ctx.fillRect(barX + barW * (500 / 750), barY - 3, 2, barH + 6);
  text(ctx, Math.round(p.heat) + '°' + (p.heat > 500 ? ' — FADING!' : ' — COOL'), 30, CANVAS_H - 66, 16, p.heat > 500 ? '#ff6a4a' : '#7ae0ff');
  // The two-use choice slip, printed at scarcity (addendum item 9).
  if (p.heat > 420) {
    text(ctx, 'VENT [Q]: −40° heat, −12 km/h', 30, CANVAS_H - 44, 12, '#7dff8a');
    text(ctx, 'HOLD: fade risk ahead', 30, CANVAS_H - 26, 12, '#ff6a4a');
  } else {
    text(ctx, 'VENT [Q] cools discs · HOLD keeps speed', 30, CANVAS_H - 40, 12, '#b8b8b8');
  }
}

/** Event telegraph banner, top centre under the lap bar: name + counter in words. */
export function drawTelegraph(ctx, race) {
  const t = race.telegraph;
  if (!t) return;
  const ev = t.event;
  panel(ctx, CANVAS_W / 2 - 260, 78, 520, 54, '#3a1e00', 0.9);
  text(ctx, '⚠ ' + ev.name, CANVAS_W / 2, 84, 22, '#ffd94a', 'center');
  text(ctx, ev.counter, CANVAS_W / 2, 110, 15, '#ffffff', 'center');
}

/** Race-director intent card (addendum item 4): next events in order with live numbers. */
export function drawIntentCard(ctx, race) {
  const upcoming = race.events.slice(race.eventIndex, race.eventIndex + 3);
  // Gap to the car directly ahead of the player (not the leader's gap).
  const myIdx = race.gaps.findIndex((row) => row.driver === race.player);
  const gapAhead = myIdx > 0 ? Math.max(0, race.gaps[myIdx].gap - race.gaps[myIdx - 1].gap) : 0;
  const hasShadow = race.shadowZ !== null;
  panel(ctx, 16, 372, 230, 118 + (hasShadow ? 22 : 0), '#14100c', 0.82);
  text(ctx, 'RACE DIRECTOR', 30, 380, 15, '#ffd94a');
  text(ctx, 'GAP TO P' + Math.max(1, race.pos - 1) + ': ' + gapAhead.toFixed(1) + 's', 30, 404, 14, '#ffffff');
  upcoming.forEach((ev, i) => {
    text(ctx, '▸ ' + ev.name, 30, 426 + i * 20, 13, '#e8e8e8');
  });
  if (hasShadow) {
    const dist = Math.max(0, Math.round((race.player.z + (race.player.lap - 1) * race.track.total) - race.shadowZ));
    text(ctx, 'SHADOW ' + dist + ' M', 30, 426 + upcoming.length * 20, 14, '#b48cff');
  }
}

/** Counted manifest footer strip (kiencx grammar, on every staged frame). */
export function drawManifest(ctx, y) {
  panel(ctx, CANVAS_W / 2 - 330, y, 660, 34, '#14100c', 0.9);
  text(ctx, MANIFEST, CANVAS_W / 2, y + 8, 17, '#ffd94a', 'center');
}

/** Full race HUD: corners only, road never covered. */
export function drawHUD(ctx, race) {
  drawPosTower(ctx, race);
  drawLapClock(ctx, race);
  drawElevation(ctx, race);
  drawSpeed(ctx, race);
  drawHeat(ctx, race);
  drawTelegraph(ctx, race);
  drawIntentCard(ctx, race);
}
