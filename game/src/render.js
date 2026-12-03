// COASTDOWN — render.js
// One job: draw the world. Hand-rolled pseudo-3D segmented road;
// palette plates, never black — LAST LIGHT stays luminous dusk-violet.

import { SEGMENT_LENGTH, DRAW_DISTANCE, ROAD_HALF_WIDTH } from './config.js';

const CAMERA_DEPTH = 0.84;
const CAMERA_HEIGHT = 700; // world units up — low, so the road enters wide

// Deterministic decoration hash over the segment index: same seed, same mountain.
function hash01(n) {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function project(p, cameraZ, cameraX, cameraY, width, height, horizonY) {
  const dz = p.z - cameraZ;
  const scale = CAMERA_DEPTH / Math.max(1, dz);
  return {
    x: width / 2 + scale * (p.x - cameraX) * (width / 2),
    y: (horizonY ?? height / 2) - scale * (p.y - cameraY) * (height / 2),
    w: scale * ROAD_HALF_WIDTH * (width / 2),
    scale,
  };
}

// A view is the director's camera for a staged frame: { cameraHeight,
// horizon, playerScale, playerY }. Live play passes none: standard camera.
export function drawSky(ctx, width, height, descent, raceTime, shadowOn, view) {
  const horizonY = view ? view.horizon * height : height * 0.62;
  // Flat poster bands; daylight views grade them (synthwave
  // register), others take the descent's sky as data. The coast
  // view runs bright maritime daylight.
  const coast = !!(view && view.coast);
  const sky = coast ? ['#1c64c8', '#5ea9e6', '#d8f0f6'] : (view && view.day ? descent.sky.map(gradeDay) : descent.sky);
  if (view && view.day) {
    // Daylight: one smooth wash through the graded bands; others keep flat bands.
    const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 2);
    grad.addColorStop(0, sky[0]);
    grad.addColorStop(0.55, sky[1]);
    grad.addColorStop(1, sky[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, horizonY + 2);
  } else {
    ctx.fillStyle = sky[0];
    ctx.fillRect(0, 0, width, horizonY * 0.45);
    ctx.fillStyle = sky[1];
    ctx.fillRect(0, horizonY * 0.45, width, horizonY * 0.32);
    ctx.fillStyle = sky[2];
    ctx.fillRect(0, horizonY * 0.77, width, horizonY * 0.23 + 2);
  }
  // Sun: a radial glow (hot gold heart, pink rim), then the core.
  const sunX = width * 0.78;
  const sunY = (view ? horizonY - height * 0.17 : height * 0.16) + Math.sin(raceTime * 0.05) * 4;
  const glowR = view ? 200 : 240;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, glowR);
  glow.addColorStop(0, 'rgba(255,196,120,0.55)');
  glow.addColorStop(0.35, 'rgba(255,120,190,0.26)');
  glow.addColorStop(1, 'rgba(255,120,190,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - glowR, sunY - glowR, glowR * 2, glowR * 2);
  ctx.fillStyle = '#ffedb8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 36, 0, Math.PI * 2);
  ctx.fill();
  // Cloud bands: soft veils, hash-strung, drifting a breath with
  // time — weather, not wallpaper. Pink in the grade, white at sea.
  ctx.fillStyle = coast ? 'rgba(255,255,255,0.5)' : 'rgba(255,190,220,0.15)';
  for (let i = 0; i < 4; i++) {
    const cw = width * (0.26 + hash01(i * 7 + 3) * 0.22);
    const cx = ((hash01(i * 13 + 5) * width * 1.3 + raceTime * (2 + i)) % (width + cw)) - cw / 2;
    ctx.beginPath();
    ctx.ellipse(cx, horizonY * (0.15 + i * 0.18) + hash01(i * 29 + 1) * 14, cw / 2, 7 + hash01(i * 41 + 2) * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (shadowOn) {
    // The terminator wall: two flat dusk-violet bands, hard lower
    // edge; staged views compress it so the race keeps the frame.
    const wallA = view ? 0.22 : 0.30;
    const wallB = view ? 0.09 : 0.12;
    ctx.fillStyle = 'rgba(26,10,58,0.62)';
    ctx.fillRect(0, 0, width, height * wallA);
    ctx.fillStyle = 'rgba(26,10,58,0.34)';
    ctx.fillRect(0, height * wallA, width, height * wallB);
    // The sun half-eaten by the wall; staged views shrink/offset the bite (eclipse).
    ctx.fillStyle = 'rgba(26,10,58,0.6)';
    ctx.beginPath();
    ctx.arc(sunX, sunY - (view ? 14 : 26), view ? 40 : 46, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawMountains(ctx, width, height, descent, offsetX, horizonY, view) {
  // Peak ridges from the segment hash (same range every lap);
  // staged views compress the range and add ridges.
  const layers = view
    ? [
        { base: -22, amp: 128, drop: -6, shadeF: view.day ? 1.52 : 1.6, bottom: 24 },
        { base: 0, amp: 92, drop: 0, shadeF: view.day ? 1.28 : 1.35, bottom: 40 },
        { base: 26, amp: 56, drop: 14, shadeF: view.day ? 1.02 : 0.9, bottom: 56 },
        { base: 54, amp: 36, drop: 28, shadeF: view.day ? 0.85 : 0.62, bottom: 76 },
      ]
    : [
        { base: 0, amp: 120, drop: 0, shadeF: 1.35, bottom: 40 },
        { base: 26, amp: 70, drop: 14, shadeF: 0.9, bottom: 40 },
      ];
  // The coast view trades the rock for hazy maritime hills: blue,
  // lower, no snow — headlands behind a city, not an alpine wall.
  const coast = !!(view && view.coast);
  const rock = coast ? '#7f9cc9' : (view && view.day ? gradeDay(descent.rock) : descent.rock);
  const haze = coast ? '#d8f0f6' : (view && view.day ? gradeDay(descent.sky[1]) : descent.sky[1]);
  for (let layer = 0; layer < layers.length; layer++) {
    const L = layers[layer];
    const base = horizonY + L.base;
    const amp = coast ? L.amp * 0.7 : L.amp;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + L.bottom);
    const step = 46;
    for (let x = 0; x <= width + step; x += step) {
      const h = hash01(Math.floor((x + offsetX * (layer + 1) * 0.35) / step) + layer * 977);
      ctx.lineTo(x, base - h * amp - L.drop);
    }
    ctx.lineTo(width, horizonY + L.bottom);
    ctx.closePath();
    ctx.fillStyle = shade(rock, L.shadeF);
    ctx.fill();
    // Haze veil at the ridge's foot: the ranges recede, not stack.
    if (layer < layers.length - 1) {
      ctx.globalAlpha = 0.20 - layer * 0.045;
      ctx.fillStyle = haze;
      ctx.fillRect(0, horizonY + L.bottom - 30, width, 30);
      ctx.globalAlpha = 1;
    }
    // Snow caps share the ridge's hash; the second range caps
    // only its highest teeth. Maritime hills carry none.
    if (layer <= 1 && !coast) {
      const capW = layer === 0 ? 14 : 9;
      ctx.fillStyle = 'rgba(255,250,240,0.85)';
      for (let x = 0; x <= width; x += step) {
        const h = hash01(Math.floor((x + offsetX * (layer + 1) * 0.35) / step) + layer * 977);
        if (h > (layer === 0 ? 0.62 : 0.78)) {
          ctx.beginPath();
          ctx.moveTo(x - capW, base - h * amp);
          ctx.lineTo(x, base - h * amp - capW * 1.15);
          ctx.lineTo(x + capW, base - h * amp);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

// Speed plume from real pace: wisps from 30 m/s, full at 75.
// Render-only; the sim never reads it.
export function plumeOf(speed) {
  return Math.max(0, Math.min(1, (speed - 30) / 45));
}

// The daylight grade (v13, the user's colour direction): vibrant
// synthwave — channels pushed from mid-grey. Day views only.
function gradeDay(hex) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const grey = (mx + mn) / 2;
  // Vibrance: push each channel away from the colour's mid-grey.
  r = grey + (r - grey) * 1.5;
  g = grey + (g - grey) * 1.5;
  b = grey + (b - grey) * 1.5;
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * 1.03))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

// ---- track furniture, derived once per track (cached) ----
// cornerStart: a sharp section (|curve| >= 4) begins. toCorner/
// cornerCurve/cornerName: the next corner start, its curve, note.
// returnStart: the VALLEY RETURN begins (tunnel mouth).
const furnitureCache = new WeakMap();
function trackFurniture(track) {
  let f = furnitureCache.get(track);
  if (f) return f;
  const segs = track.segments;
  const len = segs.length;
  const cornerStart = new Array(len).fill(false);
  const returnStart = new Array(len).fill(false);
  for (let i = 0; i < len; i++) {
    const prev = segs[(i + len - 1) % len];
    if (segs[i].note !== prev.note) {
      if (Math.abs(segs[i].curve) >= 4) cornerStart[i] = true;
      if (segs[i].note === 'VALLEY RETURN') returnStart[i] = true;
    }
  }
  const toCorner = new Array(len).fill(Infinity);
  const cornerCurve = new Array(len).fill(0);
  const cornerName = new Array(len).fill('');
  let d = Infinity;
  let cc = 0;
  let cn = '';
  for (let i = 2 * len - 1; i >= 0; i--) {
    const idx = ((i % len) + len) % len;
    if (cornerStart[idx]) { d = 0; cc = segs[idx].curve; cn = segs[idx].note; } else if (d !== Infinity) d++;
    if (i < len) { toCorner[idx] = d; cornerCurve[idx] = cc; cornerName[idx] = cn; }
  }
  // The racing line: the curve smoothed over the corner's arc
  // (6 back, 10 ahead) as a lateral offset — the AI's inside too.
  const lineOff = new Array(len).fill(0);
  for (let i = 0; i < len; i++) {
    let s = 0;
    for (let k = -6; k <= 10; k++) s += segs[(i + k + len * 2) % len].curve;
    lineOff[i] = Math.max(-0.5, Math.min(0.5, -(s / 17) * 0.1));
  }
  f = { cornerStart, returnStart, toCorner, cornerCurve, cornerName, lineOff };
  furnitureCache.set(track, f);
  return f;
}

function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

// A roadside plate: indigo board, gold trim, one fitted line of cream
// text (callers pass '' to leave the board blank below reading size).
function signPlate(ctx, cx, top, w, h, str, fs) {
  ctx.fillStyle = '#251448';
  ctx.fillRect(cx - w / 2, top, w, h);
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - w / 2, top, w, h);
  if (!str) return;
  ctx.font = `bold ${fs}px 'Arial Narrow', Arial, sans-serif`;
  while (fs > 6 && ctx.measureText(str).width > w * 0.9) {
    fs -= 1;
    ctx.font = `bold ${fs}px 'Arial Narrow', Arial, sans-serif`;
  }
  ctx.fillStyle = '#f5efdd';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, cx, top + h / 2 + 1);
}

// A stone house in the descent's rock: two flat bands, a pitched
// roof — marshal hut and finish lodges share it. bf: body fraction.
function stoneHouse(ctx, cx, baseY, w, h, rock, bf) {
  ctx.fillStyle = shade(rock, 1.02);
  ctx.fillRect(cx - w / 2, baseY - h * bf, w, h * bf * 0.5);
  ctx.fillStyle = shade(rock, 0.85);
  ctx.fillRect(cx - w / 2, baseY - h * bf * 0.5, w, h * bf * 0.5);
  ctx.fillStyle = '#3a2e22';
  quad(ctx,
    cx - w * 0.58, baseY - h * bf, cx + w * 0.58, baseY - h * bf,
    cx + w * 0.34, baseY - h, cx - w * 0.34, baseY - h);
}

// A road-surface quad between lateral fractions f1..f2 of one strip.
function trap(ctx, p1, p2, f1, f2) {
  ctx.beginPath();
  ctx.moveTo(p1.x + f1 * p1.w, p1.y);
  ctx.lineTo(p1.x + f2 * p1.w, p1.y);
  ctx.lineTo(p2.x + f2 * p2.w, p2.y);
  ctx.lineTo(p2.x + f1 * p2.w, p2.y);
  ctx.closePath();
  ctx.fill();
}

// The road: one trapezoid per segment, walked front to back.
export function drawRoad(ctx, race, width, height, view) {
  const track = race.track;
  const segs = track.segments;
  const playerZ = race.player.z;
  const baseIndex = Math.floor(playerZ / SEGMENT_LENGTH) % segs.length;
  const basePercent = (playerZ % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSeg = segs[baseIndex];
  const playerY = playerSeg.y + playerSeg.slope * basePercent;
  const cameraZ = playerZ - 0;
  const cameraX = race.player.x * ROAD_HALF_WIDTH * 0.9;
  const cameraY = playerY + (view ? view.cameraHeight : CAMERA_HEIGHT);

  let x = 0;
  let dx = -(segs[baseIndex].curve * basePercent);
  const horizonY = view ? view.horizon * height : height * 0.52;
  const fog = race.activeEvent && race.activeEvent.id === 'fog';
  // Staged daylight frames (view.day) draw this world under the synthwave
  // grade; live play and dusk keep the standard palette.
  const day = !!(view && view.day);
  // SUMMIT DROP is re-themed a coastal causeway (v17, render
  // layer only — name, sections, corners untouched).
  const coast = track.descent.id === 'summit';
  // Daylight surfaces shade from gradeDay(ground/rock), computed once here.
  const groundG = day ? gradeDay(track.descent.ground) : track.descent.ground;
  const rockG = day ? gradeDay(track.descent.rock) : track.descent.rock;
  // Coastal rock and stone read blue-grey, not violet.
  const rockC = coast ? '#7186ab' : rockG;
  const furn = trackFurniture(track);
  // The tunnel mouth's strip ahead: when close, it occludes the gantry and
  // far boards beyond it.
  let portalN = 0;
  for (let n = 1; n < DRAW_DISTANCE; n++) {
    if (furn.returnStart[(baseIndex + n) % segs.length]) { portalN = n; break; }
  }
  const portalNear = portalN > 0 && portalN <= 24;
  const proj = []; // one screen projection per drawn segment, for sprites

  // Ground strips, back to front.
  for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
    const segIdx = (baseIndex + n) % segs.length;
    const seg = segs[segIdx];
    const segZ1 = playerZ + n * SEGMENT_LENGTH - (playerZ % SEGMENT_LENGTH);
    const segZ2 = segZ1 + SEGMENT_LENGTH;
    const y1 = seg.y;
    const y2 = segs[(baseIndex + n + 1) % segs.length].y;
    const p1 = project({ x: x, y: y1, z: segZ1 }, cameraZ, cameraX, cameraY, width, height, horizonY);
    const p2 = project({ x: x + dx * 2, y: y2, z: segZ2 }, cameraZ, cameraX, cameraY, width, height, horizonY);
    // Seam-softened far edge for the surface traps: extended a
    // breath AWAY from the viewer, over the base coat's bleed row
    // at the boundary, so the edge lands on its own tone (v18).
    const p2s = { x: p2.x, y: p2.y - Math.min(2, Math.max(1, (p1.y - p2.y) * 0.3)), w: p2.w, scale: p2.scale };
    proj[DRAW_DISTANCE - 1 - n] = { x: p1.x, y: p1.y, w: p1.w, scale: p1.scale };
    // Per-strip shorthands: capped strip width + the two occlusion
    // tests (fog wall, tunnel portal) the furniture blocks share.
    const fw = Math.min(p1.w, 520);
    const noFog = !(fog && n > 30);
    const clear = noFog && !(portalNear && n > portalN);
    const grassAlt = ((baseIndex + n) % 2 === 0);
    // Daylight ground: ONE tone — an alternating band bleeds
    // through the surface traps' seams as striping (v18).
    const grass = day
      ? shade(groundG, 1.15)
      : (grassAlt ? track.descent.ground : shade(track.descent.ground, 0.88));
    // Ground band.
    ctx.fillStyle = fog && n > 30 ? 'rgba(200,180,240,0.75)' : grass;
    ctx.fillRect(0, p2.y, width, Math.max(1, p1.y - p2.y + 1));
    // The causeway's base coat (coast): promenade beige left of
    // the axis, sea blue right — so the shear slivers between
    // verge quads show verge colours, not grass.
    if (coast && noFog) {
      ctx.fillStyle = '#c4bba9';
      ctx.fillRect(0, p2.y, p1.x, Math.max(1, p1.y - p2.y + 1));
      ctx.fillStyle = n > 40 ? '#57b4de' : '#2b90c2';
      ctx.fillRect(p1.x, p2.y, width - p1.x, Math.max(1, p1.y - p2.y + 1));
    }
    // The causeway's two verges over the ground band: pavement
    // on the city side, open sea (two tones, hash sparkle) right.
    if (coast && noFog) {
      ctx.fillStyle = '#c4bba9';
      trap(ctx, p1, p2s, -3.6, -0.98);
      ctx.fillStyle = n > 40 ? '#57b4de' : '#2b90c2';
      trap(ctx, p1, p2s, 0.98, 3.8);
      if (segIdx % 3 === 0 && n <= 64) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        for (let k = 0; k < 2; k++) {
          const fx = 1.6 + hash01(segIdx * 13 + k * 7) * 1.9;
          ctx.fillRect(p1.x + fx * p1.w, p1.y - Math.max(1, p1.w * 0.01), Math.max(2, Math.min(7, p1.w * 0.012)), Math.max(1, Math.min(3, p1.w * 0.004)));
        }
      }
    }
    // Cliff dressing on sharp sections: rock shoulder outside the
    // exposed edge, dark ground falling away beyond it.
    const sharpHere = Math.abs(seg.curve) >= 4;
    if (sharpHere && noFog) {
      const side = seg.curve > 0 ? -1 : 1;
      ctx.fillStyle = shade(rockC, 0.8);
      trap(ctx, p1, p2s, side, side * 1.5);
      ctx.fillStyle = shade(groundG, 0.42);
      trap(ctx, p1, p2s, side * 1.5, side * 3.4);
      // Retaining wall on the inside: coursed stone holding the road up.
      ctx.fillStyle = shade(rockC, 0.95);
      quad(ctx,
        p1.x - side * p1.w, p1.y, p1.x - side * p1.w, p1.y - p1.w * 0.09,
        p2.x - side * p2.w, p2s.y - p2.w * 0.09, p2.x - side * p2.w, p2s.y);
    }
    // Road surface: ONE tone per view — no per-segment alternation
    // (it sawed at the edges). Features: line, marks, camber, falloff.
    ctx.fillStyle = day ? (coast ? '#75808d' : '#9585a9') : '#484440';
    trap(ctx, p1, p2s, -1, 1);
    // Rumble proximity for this strip (sharp corner or its entry).
    const sharp = Math.abs(seg.curve) >= 4;
    const entry = furn.toCorner[segIdx] >= 1 && furn.toCorner[segIdx] <= 4;
    // The plain edge goes down NOW, in the road's own tone, widened
    // to ±1.05 so strip-shear wedges land on road tone, not verge.
    if (!sharp && !entry) trap(ctx, p1, p2s, -1.05, 1.05);
    if (noFog) {
      // Camber: inside third shades down, outside catches light.
      if (Math.abs(seg.curve) >= 2) {
        const inS = seg.curve > 0 ? -1 : 1;
        ctx.fillStyle = 'rgba(24,10,44,0.10)';
        trap(ctx, p1, p2, Math.min(inS, inS * 0.3), Math.max(inS, inS * 0.3));
        ctx.fillStyle = 'rgba(255,240,210,0.05)';
        trap(ctx, p1, p2, Math.min(-inS, -inS * 0.3), Math.max(-inS, -inS * 0.3));
      }
      // Sun falloff (day): right shoulder lighter, left in violet shade.
      if (day) {
        ctx.fillStyle = 'rgba(255,214,150,0.05)';
        trap(ctx, p1, p2, 0.35, 1.05);
        ctx.fillStyle = 'rgba(26,10,52,0.07)';
        trap(ctx, p1, p2, -1.05, -0.45);
      }
      // The racing line: twin tyre tracks on the smoothed offset.
      const lo1 = furn.lineOff[segIdx];
      const lo2 = furn.lineOff[(segIdx + 1) % segs.length];
      const la = (day ? 0.13 : 0.2) + Math.abs(lo1) * 0.12;
      ctx.fillStyle = day ? `rgba(30,10,50,${la})` : `rgba(8,6,10,${la})`;
      for (const sgn of [-1, 1]) {
        quad(ctx,
          p1.x + (lo1 + sgn * 0.15) * p1.w, p1.y, p1.x + (lo1 + sgn * 0.33) * p1.w, p1.y,
          p2.x + (lo2 + sgn * 0.33) * p2.w, p2.y, p2.x + (lo2 + sgn * 0.15) * p2.w, p2.y);
      }
      // The line's polish: a narrow sheen riding the sun side of
      // the rubber — the groove the field has buffed bright.
      ctx.fillStyle = `rgba(255,240,220,${day ? 0.05 : 0.03})`;
      quad(ctx,
        p1.x + (lo1 + 0.02) * p1.w, p1.y, p1.x + (lo1 + 0.13) * p1.w, p1.y,
        p2.x + (lo2 + 0.13) * p2.w, p2.y, p2.x + (lo2 + 0.02) * p2.w, p2.y);
      // Centre wear (day views + the causeway): the lane the whole
      // field polishes pale between the two tyre tracks.
      if (day || coast) {
        ctx.fillStyle = 'rgba(255,250,235,0.05)';
        trap(ctx, p1, p2, -0.3, 0.3);
      }
      // Brake marks (race.marks, from updateRace): each end projects
      // at its true z — strip 0 starts behind the camera plane, so
      // the near end clips ahead of it.
      const mk = race.marks ? race.marks.get(segIdx) : null;
      if (mk) {
        const rd = playerZ - (playerZ % SEGMENT_LENGTH) + n * SEGMENT_LENGTH;
        for (const m of mk) {
          const tail = rd + m.f1 * SEGMENT_LENGTH;
          if (tail < playerZ - 40 || rd + m.f0 * SEGMENT_LENGTH > playerZ + 420) continue;
          const f0 = Math.max(m.f0, (playerZ + 2 - rd) / SEGMENT_LENGTH);
          if (f0 >= m.f1) continue;
          const fade = Math.max(0.25, 1 - Math.max(0, playerZ - tail) / 260);
          ctx.fillStyle = `rgba(16,10,18,${((coast ? 0.3 : 0.5) * m.s * fade).toFixed(3)})`;
          const pa = project({ x: x + dx * 2 * f0, y: seg.y + seg.slope * f0, z: rd + f0 * SEGMENT_LENGTH }, cameraZ, cameraX, cameraY, width, height, horizonY);
          const pb = project({ x: x + dx * 2 * m.f1, y: seg.y + seg.slope * m.f1, z: rd + m.f1 * SEGMENT_LENGTH }, cameraZ, cameraX, cameraY, width, height, horizonY);
          for (const sgn of [-1, 1]) {
            const off = m.x * 0.9 + sgn * 0.24;
            quad(ctx,
              pa.x + (off - 0.07) * pa.w, pa.y, pa.x + (off + 0.07) * pa.w, pa.y,
              pb.x + (off + 0.07) * pb.w, pb.y, pb.x + (off - 0.07) * pb.w, pb.y);
          }
        }
      }
    }
    // Edge strips: red/white rumble on sharp corners and entries,
    // over the features. Straights' edges went down with the road.
    if (sharp || entry) {
      ctx.fillStyle = segIdx % 2 === 0 ? '#c93b2e' : '#f2ede2';
      trap(ctx, p1, p2, -1, -0.94);
      trap(ctx, p1, p2, 0.94, 1);
    }
    // The edge glow (day views): a thin luminous seam where road
    // meets verge — painted light, stepped like all road paint.
    // The causeway wears guard rails instead.
    if (day && !coast && !sharp && !entry) {
      ctx.fillStyle = 'rgba(255,150,205,0.28)';
      trap(ctx, p1, p2, -1.0, -0.975);
      trap(ctx, p1, p2, 0.975, 1.0);
    }
    // Guard rails (coast): a pale steel band on posts, both edges.
    if (coast && noFog) {
      ctx.fillStyle = '#dde5ea';
      trap(ctx, p1, p2, -1.10, -1.035);
      trap(ctx, p1, p2, 1.035, 1.10);
      if (segIdx % 2 === 0) {
        ctx.fillStyle = '#5a6672';
        const postH = Math.min(9, Math.max(2, p1.w * 0.028));
        for (const sgn of [-1, 1]) {
          ctx.fillRect(p1.x + sgn * p1.w * 1.067 - 1, p1.y - postH, 2, postH);
        }
      }
    }
    // Centre dashes worn by a per-segment hash — same wear every lap.
    if (segIdx % 2 === 0) {
      const wear = hash01(segIdx * 7 + 31);
      const lenF = 0.55 + wear * 0.45;
      const mx = p1.x + (p2.x - p1.x) * lenF;
      const my = p1.y + (p2.y - p1.y) * lenF;
      const mw = p1.w + (p2.w - p1.w) * lenF;
      const wob = 0.75 + wear * 0.4;
      const dashW1 = Math.max(1, p1.w * 0.03 * wob);
      const dashW2 = Math.max(1, mw * 0.03 * wob);
      ctx.fillStyle = day ? '#fdf6e0' : '#e8d44f';
      ctx.globalAlpha = 0.55 + wear * 0.45;
      ctx.beginPath();
      ctx.moveTo(p1.x - dashW1, p1.y);
      ctx.lineTo(p1.x + dashW1, p1.y);
      ctx.lineTo(mx + dashW2, my);
      ctx.lineTo(mx - dashW2, my);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Reflector studs along both edges every fourth segment.
    if (segIdx % 4 === 0 && noFog && n <= 60) {
      ctx.fillStyle = 'rgba(255,244,200,0.85)';
      for (const sgn of [-1, 1]) {
        const sw = Math.min(9, Math.max(1.5, p1.w * 0.012));
        ctx.fillRect(p1.x + sgn * p1.w * 0.93 - sw / 2, p1.y - sw, sw, sw);
      }
    }
    // Cliff barrier posts on the hairpin side.
    if (sharp && hash01(baseIndex + n) > 0.45) {
      const side = seg.curve > 0 ? -1 : 1;
      const bx = p1.x + side * p1.w * 1.12;
      ctx.fillStyle = '#e8e2d4';
      ctx.fillRect(bx - 3, p1.y - Math.max(4, p1.w * 0.06), 6, Math.max(4, p1.w * 0.06));
    }
    // Drop line: thin dark seam where the road edge meets the cliff.
    if (sharpHere && noFog) {
      const side = seg.curve > 0 ? -1 : 1;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      trap(ctx, p1, p2, side, side * 1.045);
    }
    // Distance boards: 100 m / 50 m before a corner start (toCorner
    // 4 / 2), gentle run-in only; the number is real section data.
    const toCorner = furn.toCorner[segIdx];
    if ((toCorner === 4 || toCorner === 2) && Math.abs(seg.curve) < 4 && n <= 48 && clear) {
      const bSide = furn.cornerCurve[segIdx] > 0 ? -1 : 1;
      const bx = p1.x + bSide * p1.w * 1.15;
      // Board size follows the strip's scale, capped (fold guard).
      const bw = Math.max(10, Math.min(96, fw * 0.3, p1.w * 0.075));
      const bh = bw * 0.58;
      const postH = bh * 0.85;
      if (bx > 0 && bx < width && p1.y > 0 && p1.y < height + 40) {
        ctx.fillStyle = '#2e1c58';
        ctx.fillRect(bx - Math.max(1.5, bw * 0.035), p1.y - postH, Math.max(3, bw * 0.07), postH);
        signPlate(ctx, bx, p1.y - postH - bh, bw, bh,
          bh >= 13 ? String(toCorner * SEGMENT_LENGTH) : '', Math.round(bh * 0.62));
      }
    }
    // Corner banner on the 100 m board's segment, opposite verge:
    // a pole and cloth printing the corner's own name.
    if (toCorner === 4 && Math.abs(seg.curve) < 4 && n <= 48 && clear) {
      const bSide = furn.cornerCurve[segIdx] > 0 ? 1 : -1;
      const bx = p1.x + bSide * p1.w * 1.15;
      const bw = Math.max(10, Math.min(110, fw * 0.3));
      const bh = bw * 0.58;
      const poleH = bh * 2.7;
      if (bx > -60 && bx < width + 60 && p1.y > 0 && p1.y < height + 40) {
        ctx.fillStyle = '#2e1c58';
        ctx.fillRect(bx - Math.max(1.5, bw * 0.035), p1.y - poleH, Math.max(3, bw * 0.07), poleH);
        // The cloth hangs from the pole toward the road, in frame either side.
        const clothW = bw * 1.55;
        const cx0 = bSide > 0 ? bx - clothW : bx;
        signPlate(ctx, cx0 + clothW / 2, p1.y - poleH, clothW, bh,
          bh >= 13 ? furn.cornerName[segIdx] : '', Math.round(bh * 0.36));
      }
    }
    // Marshal tower: 150 m out (toCorner 6), opposite the boards.
    if (toCorner === 6 && Math.abs(seg.curve) < 4 && n <= 48 && clear) {
      const tSide = furn.cornerCurve[segIdx] > 0 ? 1 : -1;
      const tx = p1.x + tSide * p1.w * 1.18;
      const tw = Math.max(12, Math.min(150, fw * 0.42, p1.w * 0.11));
      const th = tw * 1.9;
      const bh = tw * 0.52;
      if (tx > -80 && tx < width + 80 && p1.y > 0 && p1.y < height + 40) {
        const legW = Math.max(2, tw * 0.07);
        ctx.fillStyle = '#2e1c58';
        ctx.fillRect(tx - tw * 0.32, p1.y - th + bh, legW, th - bh);
        ctx.fillRect(tx + tw * 0.32 - legW, p1.y - th + bh, legW, th - bh);
        ctx.fillRect(tx - tw * 0.32, p1.y - th * 0.45, tw * 0.64, legW);
        signPlate(ctx, tx, p1.y - th, tw, bh,
          bh >= 13 ? String(toCorner * SEGMENT_LENGTH) : '', Math.round(bh * 0.62));
        // A pitched roof over the platform.
        ctx.fillStyle = '#3a2e22';
        quad(ctx,
          tx - tw * 0.58, p1.y - th, tx + tw * 0.58, p1.y - th,
          tx + tw * 0.38, p1.y - th - tw * 0.2, tx - tw * 0.38, p1.y - th - tw * 0.2);
      }
    }
    // Roadside pines on gentle stretches: two tiers, hash sizes.
    if (Math.abs(seg.curve) < 2 && noFog) {
      const th1 = hash01(baseIndex + n + 5000);
      if (th1 > 0.66) {
        const side = hash01(baseIndex + n + 9000) > 0.5 ? -1 : 1;
        const off = 1.5 + hash01(baseIndex + n) * 0.8;
        ctx.fillStyle = day ? '#4a3488' : '#2e2a5e';
        const pine = (po, ps) => {
          const tx = p1.x + side * p1.w * po;
          const th = Math.max(3, p1.w * 0.35 * ps);
          for (let t = 0; t < 2; t++) {
            ctx.beginPath();
            ctx.moveTo(tx, p1.y - th * (0.62 + t * 0.38));
            ctx.lineTo(tx - th * (0.46 - t * 0.16), p1.y - th * t * 0.38);
            ctx.lineTo(tx + th * (0.46 - t * 0.16), p1.y - th * t * 0.38);
            ctx.closePath();
            ctx.fill();
          }
        };
        // The causeway grows palms on the same sites; on the sea
        // side they root at the sea wall, just behind the rail.
        const palm = (po, ps) => {
          const th = Math.max(4, p1.w * 0.5 * ps);
          palmAt(ctx, p1.x + side * p1.w * po, p1.y, th, side * th * 0.14,
            th1 * 3, Math.max(1.5, th * 0.045), Math.max(1.2, th * 0.03), 0.34);
        };
        if (coast) {
          palm(side > 0 ? 1.18 : off, 0.85 + th1 * 0.5);
          if (th1 > 0.88 && side < 0) palm(off + 0.45, 0.6);
        } else {
          pine(off, 0.85 + th1 * 0.5);
          if (th1 > 0.88) pine(off + 0.38, 0.55);
        }
      }
    }
    // Banner poles on the straights: descent colours, gold-banded.
    if (segIdx % 16 === 8 && Math.abs(seg.curve) < 2 && n <= 44 && clear) {
      const bSide = hash01(segIdx) > 0.5 ? -1 : 1;
      const bx = p1.x + bSide * p1.w * 1.28;
      const bw = Math.max(6, Math.min(44, fw * 0.14));
      const bh = bw * 2.1;
      if (bx > -50 && bx < width + 50 && p1.y > 0 && p1.y < height + 40) {
        const cx0 = bSide > 0 ? bx : bx - bw;
        ctx.fillStyle = '#2e1c58';
        ctx.fillRect(bx - Math.max(1.5, bw * 0.08), p1.y - bh, Math.max(3, bw * 0.16), bh);
        ctx.fillStyle = shade(rockC, 1.25);
        ctx.fillRect(cx0, p1.y - bh, bw, bh * 0.78);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(cx0, p1.y - bh * 0.30, bw, Math.max(1.5, bh * 0.05));
        ctx.fillStyle = '#f5efdd';
        ctx.fillRect(cx0, p1.y - bh * 0.92, bw, Math.max(1.5, bh * 0.05));
      }
    }
    // Seafront blocks (coast): flat commercial buildings on the
    // city verge — window grid, lit panes hashed per block.
    if (coast && segIdx % 16 === 10 && n <= 64 && clear) {
      const bh1 = hash01(segIdx * 3 + 11);
      const bx = p1.x - p1.w * (1.30 + bh1 * 0.22);
      const bw = Math.max(12, Math.min(190, fw * 0.5));
      const bh = Math.min(150, bw * (0.95 + bh1 * 0.65));
      if (bx > -160 && bx < width + 140 && p1.y > 0 && p1.y < height + 40) {
        ctx.fillStyle = ['#e9e5db', '#dde8f2', '#f2e4cf'][Math.floor(bh1 * 7) % 3];
        ctx.fillRect(bx - bw / 2, p1.y - bh, bw, bh);
        ctx.fillStyle = 'rgba(40,60,90,0.35)';
        ctx.fillRect(bx - bw / 2, p1.y - bh, bw, Math.max(2, bh * 0.05));
        if (bw >= 30) {
          const cols = Math.max(2, Math.round(bw / 16));
          const rows = Math.max(2, Math.round(bh / 20));
          for (let wi = 0; wi < cols; wi++) {
            for (let wj = 0; wj < rows; wj++) {
              ctx.fillStyle = hash01(segIdx * 31 + wi * 7 + wj * 13) > 0.72 ? '#ffd9a0' : 'rgba(70,110,150,0.75)';
              ctx.fillRect(bx - bw / 2 + (wi + 0.5) * (bw / cols) - bw * 0.045, p1.y - bh + (wj + 0.55) * (bh / rows), bw * 0.09, bh * 0.11);
            }
          }
        }
      }
    }
    // Tunnel mouth where the VALLEY RETURN begins, only when the
    // strip reads at a distance. Cover views add a crush guard:
    // folded into the horizon the face needs real strip height.
    if (furn.returnStart[segIdx] && p2.w >= 40 && p2.w <= 430
      && !(view && view.cover && p1.y - p2.y < 6)) {
      const fw = Math.min(p2.w, 340);
      const halfW = fw * 1.3;
      const portalH = Math.min(p2.w * 0.52, 175);
      const top = p2.y - portalH;
      // Rock face in sunlit rock; only the mouth may be black.
      ctx.fillStyle = shade(rockC, 1.02);
      ctx.fillRect(p2.x - halfW, top, halfW * 2, portalH * 0.45);
      ctx.fillStyle = shade(rockC, 0.85);
      ctx.fillRect(p2.x - halfW, top + portalH * 0.45, halfW * 2, portalH * 0.55);
      // The mouth: an arch inside the face, pale rim. One path.
      const oh = fw * 0.94;
      const archY = top + portalH * 0.2;
      ctx.beginPath();
      ctx.moveTo(p2.x - oh, p2.y);
      ctx.lineTo(p2.x - oh, archY);
      ctx.ellipse(p2.x, archY, oh, portalH * 0.2, 0, Math.PI, 0);
      ctx.lineTo(p2.x + oh, p2.y);
      ctx.closePath();
      ctx.fillStyle = '#14100c';
      ctx.fill();
      ctx.strokeStyle = shade(rockC, 1.3);
      ctx.lineWidth = Math.max(2, fw * 0.012);
      ctx.stroke();
      // Inside: the tunnel road runs on, lit by receding lamps.
      ctx.fillStyle = '#2a241d';
      ctx.beginPath();
      ctx.moveTo(p2.x - oh * 0.92, p2.y);
      ctx.lineTo(p2.x + oh * 0.92, p2.y);
      ctx.lineTo(p2.x + oh * 0.3, archY + portalH * 0.18);
      ctx.lineTo(p2.x - oh * 0.3, archY + portalH * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd9a0';
      const lw = Math.max(2, fw * 0.02);
      // Lamp specs: [lateral, height, width, drop] — pairs receding.
      for (const [ox, oy, sw, sh] of [[-0.7, 0.34, 1, 1.6], [0.7, 0.34, 1, 1.6], [-0.42, 0.26, 0.8, 1.3], [0.42, 0.26, 0.8, 1.3], [0, 0.2, 0.7, 1.1]]) {
        ctx.fillRect(p2.x + ox * oh - lw * sw / 2, top + portalH * oy, lw * sw, lw * sh);
      }
    }
    // Marshal hut at the corner itself, on the exposed side.
    if (furn.cornerStart[segIdx] && n <= 48 && clear) {
      const hSide = seg.curve > 0 ? -1 : 1;
      const hx = p1.x + hSide * p1.w * 1.22;
      const hw = Math.max(12, Math.min(170, fw * 0.5, p1.w * 0.13));
      const hh = hw * 0.8;
      if (hx > -100 && hx < width + 100 && p1.y > 0 && p1.y < height + 40) {
        stoneHouse(ctx, hx, p1.y, hw, hh, rockC, 0.66);
        // Lit window slit and dark door, when big enough to read.
        if (hw >= 26) {
          ctx.fillStyle = '#ffd9a0';
          ctx.fillRect(hx + hw * 0.16, p1.y - hh * 0.48, hw * 0.15, hh * 0.18);
        }
        if (hw >= 40) {
          ctx.fillStyle = '#241c14';
          ctx.fillRect(hx - hw * 0.38, p1.y - hh * 0.34, hw * 0.18, hh * 0.34);
        }
        // The board on its face, printing the corner's name —
        // only when the board's centre is in frame to read.
        if (hw >= 55 && hx > 0) {
          signPlate(ctx, hx, p1.y - hh * 0.64, hw * 0.92, hh * 0.26,
            furn.cornerName[segIdx], Math.round(hh * 0.26 * 0.52));
        }
      }
    }
    // (The chevron gantry is drawn in the post-pass below, from
    // the projection table — one gantry per frame.)
    // The finish lodges: three stone lodges on the left verge just
    // before the lap line (segment 62) — windows lit at any hour.
    if (segIdx === 62 && n <= 40 && clear) {
      const specs = [[1.45, 0.34], [1.95, 0.26], [2.5, 0.19]];
      for (const [off, sc] of specs) {
        const lx = p1.x - p1.w * off;
        const lw2 = Math.max(10, Math.min(190, p1.w * sc));
        const lh = lw2 * 0.72;
        if (lx < -120 || lx > width + 120 || p1.y < 0 || p1.y > height + 40) continue;
        stoneHouse(ctx, lx, p1.y, lw2, lh, rockC, 0.62);
        if (lw2 >= 24) {
          ctx.fillStyle = '#ffd9a0';
          ctx.fillRect(lx - lw2 * 0.28, p1.y - lh * 0.44, lw2 * 0.13, lh * 0.16);
          ctx.fillRect(lx + lw2 * 0.14, p1.y - lh * 0.44, lw2 * 0.13, lh * 0.16);
        }
      }
    }
    // Start gantry over the lap line (segment 0): name on the cloth.
    if (segIdx === 0 && n > 0 && p2.w >= 60 && p2.w <= 700 && !(portalNear && portalN < n)
      && !(view && view.cover && n > 64)) {
      const postL = p2.x - p2.w * 1.03;
      const postR = p2.x + p2.w * 1.03;
      if (postL >= 4 && postR <= width - 4) {
        const beamH = Math.min(p2.w * 0.58, 300);
        const postTop = p2.y - beamH;
        const postW = Math.max(3, p2.w * 0.028);
        const beamT = Math.max(6, p2.w * 0.05);
        ctx.fillStyle = '#2e1c58';
        ctx.fillRect(postL - postW / 2, postTop, postW, beamH);
        ctx.fillRect(postR - postW / 2, postTop, postW, beamH);
        ctx.fillRect(postL, postTop, postR - postL, beamT);
        ctx.fillStyle = 'rgba(255,214,150,0.4)';
        ctx.fillRect(postL, postTop, postR - postL, Math.max(1, beamT * 0.18));
        const clothH = beamH * 0.42;
        ctx.fillStyle = '#251448';
        ctx.fillRect(p2.x - p2.w * 0.98, postTop + beamT, p2.w * 1.96, clothH);
        ctx.strokeStyle = '#d9a441';
        ctx.lineWidth = 2;
        ctx.strokeRect(p2.x - p2.w * 0.98, postTop + beamT, p2.w * 1.96, clothH);
        if (p2.w >= 150) {
          ctx.fillStyle = '#f5efdd';
          ctx.font = `bold ${Math.round(Math.min(clothH * 0.5, 40))}px 'Arial Narrow', Arial, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(track.descent.name, p2.x, postTop + beamT + clothH * 0.38);
          if (clothH >= 40) {
            ctx.fillStyle = '#c9b995';
            ctx.font = `bold ${Math.round(clothH * 0.2)}px 'Arial Narrow', Arial, sans-serif`;
            ctx.fillText('· START LINE ·', p2.x, postTop + beamT + clothH * 0.76);
          }
          // Pods print the race's real state: reds count the countdown down
          // (the overlay's own numbers), green once the field is away.
          const goState = race.phase !== 'countdown' || race.countdown <= 1;
          const litCount = goState ? 3 : Math.min(3, Math.ceil(race.countdown));
          const podR = Math.max(2.5, p2.w * 0.014);
          for (const px of [postL + postW + podR * 1.5, postR - postW - podR * 1.5]) {
            const podTop = postTop + beamT + 2;
            ctx.fillStyle = '#14100c';
            ctx.fillRect(px - podR * 1.2, podTop, podR * 2.4, podR * 6.8);
            for (let i = 0; i < 3; i++) {
              const cy = podTop + podR * (1.3 + i * 2.2);
              if (i < litCount) {
                puffAt(ctx, px, cy, podR * 1.5, podR * 1.5,
                  goState ? 'rgba(87,227,137,0.3)' : 'rgba(227,63,46,0.3)');
              }
              puffAt(ctx, px, cy, podR * 0.8, podR * 0.8,
                i < litCount ? (goState ? '#57e389' : '#e33f2e') : '#3a3733');
            }
          }
        }
      }
    }
    // The start-light pillar beside the grid (segment 3, left
    // verge): its lamps run the sim's real start sequence.
    if (segIdx === 3 && n > 0 && noFog && !(portalNear && portalN < n)) {
      const px = p1.x - p1.w * 1.14;
      const ph = fw * 0.42;
      if (px > -40 && px < width + 40 && p1.y > 0 && p1.y < height + 60) {
        ctx.fillStyle = '#2e1c58';
        ctx.fillRect(px - Math.max(1.5, fw * 0.012), p1.y - ph, Math.max(3, fw * 0.024), ph);
        const hw2 = Math.max(8, fw * 0.075);
        const hh2 = ph * 0.52;
        ctx.fillStyle = '#1d1140';
        ctx.fillRect(px - hw2 / 2, p1.y - ph, hw2, hh2);
        ctx.fillStyle = 'rgba(255,214,150,0.45)';
        ctx.fillRect(px + hw2 / 2 - Math.max(1, hw2 * 0.1), p1.y - ph, Math.max(1, hw2 * 0.1), hh2);
        const reds = race.phase === 'countdown' ? Math.min(3, Math.ceil(race.countdown)) : 0;
        const green = race.phase === 'racing' && race.raceTime < 2.5;
        for (let i = 0; i < 4; i++) {
          const cy = p1.y - ph + hh2 * (0.16 + i * 0.225);
          const lit = i < 3 ? i < reds : green;
          const lr = Math.max(1.5, hw2 * 0.30);
          puffAt(ctx, px, cy, lr, lr, lit ? (i < 3 ? '#e33f2e' : '#57e389') : '#3a3733');
        }
      }
    }
    x += dx;
    dx += seg.curve * 0.9;
  }
  // The causeway's backdrop (coast): a hazy city skyline across
  // the water, one sailboat on the horizon.
  if (coast) {
    const baseY = horizonY + height * 0.014;
    ctx.fillStyle = 'rgba(90,130,180,0.55)';
    for (let bx = width * 0.54, i = 0; bx < width; i++) {
      const bw2 = 20 + hash01(i * 17 + 3) * 30;
      const bh2 = 10 + hash01(i * 29 + 7) * (i % 5 === 2 ? 52 : 26);
      ctx.fillRect(bx, baseY - bh2, bw2, bh2);
      bx += bw2 + 3 + hash01(i * 41 + 1) * 12;
    }
    // The sailboat: dark hull, two white sails, a breath of bob.
    const boatX = width * 0.865;
    const boatY = baseY + height * 0.035 + Math.sin(race.raceTime * 0.5) * 1.5;
    ctx.fillStyle = '#2c3e55';
    ctx.beginPath();
    ctx.moveTo(boatX - 13, boatY);
    ctx.lineTo(boatX + 13, boatY);
    ctx.lineTo(boatX + 8, boatY + 5);
    ctx.lineTo(boatX - 8, boatY + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f6f9fb';
    ctx.beginPath();
    ctx.moveTo(boatX, boatY - 1);
    ctx.lineTo(boatX, boatY - 21);
    ctx.lineTo(boatX + 10, boatY - 1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(boatX - 2, boatY - 1);
    ctx.lineTo(boatX - 2, boatY - 15);
    ctx.lineTo(boatX - 10, boatY - 1);
    ctx.closePath();
    ctx.fill();
  }
  // Distance haze (day views): a veil of sky light over the far
  // strips, strongest at the horizon, gone by mid-frame.
  if (day) {
    const hz = ctx.createLinearGradient(0, horizonY - 30, 0, horizonY + height * 0.17);
    const hc = coast ? '207,238,248' : '255,170,215';
    hz.addColorStop(0, `rgba(${hc},0)`);
    hz.addColorStop(0.22, `rgba(${hc},0.30)`);
    hz.addColorStop(1, `rgba(${hc},0)`);
    ctx.fillStyle = hz;
    ctx.fillRect(0, horizonY - 30, width, height * 0.17 + 30);
  }
  proj.reverse();
  // Chevron gantry (coast): over the NEAREST corner start in
  // view, from the projection table — one gantry per frame, its
  // chevrons pointing the corner's real way.
  if (coast) {
    let pick = -1;
    for (let n = 8; n <= 64 && pick < 0; n++) {
      const si = (baseIndex + n) % segs.length;
      if (furn.cornerStart[si] && !(fog && n > 30) && proj[n].x <= width * 0.85) pick = n;
    }
    for (let n = 8; n <= 64 && pick < 0; n++) {
      const si = (baseIndex + n) % segs.length;
      if (furn.cornerStart[si] && !(fog && n > 30)) pick = n;
    }
    if (pick >= 0) {
      const si = (baseIndex + pick) % segs.length;
      const pr = proj[pick];
      const beamH = Math.min(pr.w * 0.42, 120);
      const top = pr.y - beamH;
      const postW = Math.max(3, pr.w * 0.030);
      const beamT = Math.min(24, Math.max(6, pr.w * 0.055));
      const gx = pr.w * 1.03;
      const faceH = beamT * 2.6;
      // Posts: two uprights, each with a diagonal brace.
      ctx.strokeStyle = '#2e4a72';
      ctx.lineWidth = postW;
      ctx.beginPath();
      for (const sgn of [-1, 1]) {
        const px = pr.x + sgn * gx;
        ctx.moveTo(px, top);
        ctx.lineTo(px, pr.y);
        ctx.moveTo(px, top + faceH);
        ctx.lineTo(px - sgn * postW * 3.2, pr.y);
      }
      ctx.stroke();
      // The beam: an OPEN truss — top and bottom chords with a
      // diagonal lattice between; sky and mountains show through.
      ctx.fillStyle = '#2e4a72';
      ctx.fillRect(pr.x - gx, top, gx * 2, beamT * 0.5);
      ctx.fillRect(pr.x - gx, top + faceH - beamT * 0.5, gx * 2, beamT * 0.5);
      ctx.strokeStyle = '#2e4a72';
      ctx.lineWidth = Math.max(1.5, beamT * 0.16);
      ctx.beginPath();
      for (let li = 0; li < 14; li++) {
        const lx0 = pr.x - gx + (li / 14) * gx * 2;
        const lx1 = pr.x - gx + ((li + 1) / 14) * gx * 2;
        ctx.moveTo(lx0, li % 2 ? top + beamT * 0.5 : top + faceH - beamT * 0.5);
        ctx.lineTo(lx1, li % 2 ? top + faceH - beamT * 0.5 : top + beamT * 0.5);
      }
      ctx.stroke();
      // Gold line under the bottom chord.
      ctx.strokeStyle = '#d9a441';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pr.x - gx, top + faceH);
      ctx.lineTo(pr.x + gx, top + faceH);
      ctx.stroke();
      // Chevrons LARGE on the face, pointing the corner's real way.
      const dir = segs[si].curve > 0 ? 1 : -1;
      const cw2 = faceH * 0.5;
      ctx.fillStyle = '#f5efdd';
      for (let ci = 0; ci < 3; ci++) {
        const cxm = pr.x + dir * (ci - 1) * faceH * 0.72;
        const cym = top + faceH / 2;
        ctx.beginPath();
        ctx.moveTo(cxm - dir * cw2 * 0.5, cym - cw2 * 0.55);
        ctx.lineTo(cxm + dir * cw2 * 0.5, cym);
        ctx.lineTo(cxm - dir * cw2 * 0.5, cym + cw2 * 0.55);
        ctx.lineTo(cxm - dir * cw2 * 0.18, cym);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#251448';
        ctx.lineWidth = Math.max(1.5, beamT * 0.09);
        ctx.stroke();
      }
    }
  }
  // The coast's near dressing (day views): two big palms cropped
  // by the frame edges — the promenade continues past the picture.
  if (day && coast) {
    palmAt(ctx, width * 0.045, height + 4, height * 0.70 + 4, 26, 0.4, 7, 4, 0.15);
    palmAt(ctx, width * 0.965, height + 4, height * 0.70 + 4, -30, 0.4, 7, 4, 0.15);
  }
  return { cameraZ, cameraX, cameraY, horizonY, proj, baseIndex };
}

// A string hash, so a rig's puffs are the same shapes every render.
function hashStr(s) {
  let n = 7;
  for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0;
  return n;
}

// One palm: curved trunk, crown of drooping fronds. (bx, by)
// is the root, th the trunk height, lean its bend, ff the
// fronds' reach as a fraction of th.
function palmAt(ctx, bx, by, th, lean, seed, tw, fw2, ff) {
  ctx.strokeStyle = '#7a5a3a';
  ctx.lineWidth = tw;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.quadraticCurveTo(bx + lean * 0.3, by - th * 0.6, bx + lean, by - th);
  ctx.stroke();
  ctx.strokeStyle = '#2f9e63';
  ctx.lineWidth = fw2;
  for (let fr = 0; fr < 6; fr++) {
    const a = (fr / 6) * Math.PI * 2 + seed;
    ctx.beginPath();
    ctx.moveTo(bx + lean, by - th);
    ctx.quadraticCurveTo(
      bx + lean + Math.cos(a) * th * ff * 0.65, by - th - th * 0.10,
      bx + lean + Math.cos(a) * th * ff, by - th + Math.sin(a) * th * 0.10 + th * ff * 0.47);
    ctx.stroke();
  }
}

// One soft ellipse of glow/smoke/dust, filled in the given style.
function puffAt(ctx, x, y, rx, ry, style) {
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// A gravity rig as a low, wide SPORTS COUPE, rear-dominant:
// deck, glasshouse, spoiler blade, haunches, light bar, gold
// trim, spoked wheels, discs glowing with heat.
export function drawRig(ctx, x, y, scale, rig, opts) {
  const w = 190 * scale;
  const h = 100 * scale;
  const heat = opts.heat || 0;
  const braking = !!opts.braking;
  const main = rig.color || '#c94f3d';
  const dark = rig.dark || '#333';
  // shade() needs a 6-digit hex; a rival's '#333' expands to '#333333'.
  const darkN = dark.length === 4
    ? `#${dark[1]}${dark[1]}${dark[2]}${dark[2]}${dark[3]}${dark[3]}` : dark;
  const glow = Math.min(1, Math.max(0, (heat - 300) / 500) + (braking ? 0.3 : 0));
  const puff = hash01(hashStr(String(opts.number || '1')));
  const face = (pts, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * w, pts[i][1] * h);
    ctx.closePath();
    ctx.fill();
  };
  ctx.save();
  ctx.translate(x, y);
  // Heat under-glow on the road when the discs are cooking.
  if (glow > 0.45) {
    puffAt(ctx, 0, h * 0.47, w * 0.46, h * 0.07, `rgba(255,90,20,${0.22 * glow})`);
  }
  // Ground shadow pooled under the footprint, thrown to the shade side.
  puffAt(ctx, -w * 0.03, h * 0.48, w * 0.58, h * 0.08, 'rgba(0,0,0,0.38)');
  // Speed plume off the rear tyres (opts.plume 0..1 from real
  // speed; dust-tinted when off-road).
  if (opts.plume > 0.05) {
    const pl = opts.plume;
    const tint = opts.dust ? '216,190,160' : '238,232,244';
    for (const sgn of [-1, 1]) {
      puffAt(ctx, sgn * w * (0.55 + puff * 0.03), h * 0.44, w * (0.07 + 0.05 * pl), h * (0.05 + 0.04 * pl), `rgba(${tint},${0.26 * pl})`);
      puffAt(ctx, sgn * w * (0.62 + puff * 0.04), h * 0.52, w * (0.11 + 0.07 * pl), h * (0.06 + 0.05 * pl), `rgba(${tint},${0.17 * pl})`);
    }
    puffAt(ctx, 0, h * 0.56, w * (0.2 + 0.16 * pl), h * 0.05, `rgba(${tint},${0.12 * pl})`);
  }
  // Smoke off the rear corners while the discs cook (body overlaps feet).
  if (opts.smoke || heat > 560) {
    const sa = 0.13 + 0.13 * Math.min(1, (heat - 420) / 380);
    puffAt(ctx, -w * (0.52 + puff * 0.03), -h * 0.02, w * 0.045, h * 0.075, `rgba(233,227,219,${sa})`);
    puffAt(ctx, w * (0.52 + puff * 0.02), -h * 0.02, w * 0.038, h * 0.065, `rgba(233,227,219,${sa})`);
    puffAt(ctx, -w * (0.56 + puff * 0.04), -h * 0.2, w * 0.06, h * 0.1, `rgba(233,227,219,${sa * 0.55})`);
    puffAt(ctx, w * (0.56 + puff * 0.03), -h * 0.16, w * 0.05, h * 0.09, `rgba(233,227,219,${sa * 0.55})`);
  }
  // Dust kicked up at the tyres (off-road or drifting, from state).
  if (opts.dust) {
    puffAt(ctx, -w * 0.52, h * 0.48, w * (0.09 + puff * 0.04), h * 0.05, 'rgba(216,201,170,0.5)');
    puffAt(ctx, w * 0.52, h * 0.48, w * (0.08 + puff * 0.03), h * 0.045, 'rgba(216,201,170,0.5)');
    puffAt(ctx, 0, h * 0.5, w * 0.17, h * 0.04, 'rgba(216,201,170,0.3)');
  }
  // Tyre shoulders peeking behind the band's sides.
  ctx.fillStyle = '#14120f';
  ctx.beginPath();
  ctx.ellipse(-w * 0.52, -h * 0.22, w * 0.05, h * 0.11, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.52, -h * 0.22, w * 0.05, h * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Side slivers: right lit, left shaded. Thin — the face keeps the frame.
  face([[0.44, -0.36], [0.545, -0.28], [0.56, 0.30], [0.50, 0.36]], shade(main, 1.12));
  face([[-0.44, -0.36], [-0.545, -0.28], [-0.56, 0.30], [-0.50, 0.36]], shade(main, 0.6));
  // Rim light: a hard pale edge down the lit flank — the low sun's line.
  ctx.strokeStyle = 'rgba(255,244,220,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.006);
  ctx.beginPath();
  ctx.moveTo(0.545 * w, -0.28 * h);
  ctx.lineTo(0.56 * w, 0.30 * h);
  ctx.stroke();
  // The upper rear band, sloping out to the wing.
  face([[-0.435, -0.36], [0.435, -0.36], [0.475, -0.235], [-0.475, -0.235]], shade(main, 1.02));
  // The deck lid: the broad light top plane.
  face([[-0.345, -0.50], [0.345, -0.50], [0.435, -0.36], [-0.435, -0.36]], shade(main, 1.42));
  // Top-light gradient, stepped: the lid falls from a bright
  // crown line toward its working tone in two pale bands.
  face([[-0.345, -0.50], [0.345, -0.50], [0.378, -0.445], [-0.378, -0.445]], 'rgba(255,250,238,0.28)');
  face([[-0.378, -0.445], [0.378, -0.445], [0.407, -0.40], [-0.407, -0.40]], 'rgba(255,250,238,0.12)');
  // Glass slivers at the lid's sides.
  face([[0.345, -0.50], [0.375, -0.50], [0.465, -0.36], [0.435, -0.36]], darkN);
  face([[-0.345, -0.50], [-0.375, -0.50], [-0.465, -0.36], [-0.435, -0.36]], darkN);
  // Gloss sweep across the lid: the grade is glossy — a raking highlight
  // from the lit side, and a bright rim where the deck meets the band.
  face([[-0.345, -0.50], [0.05, -0.50], [0.24, -0.36], [-0.16, -0.36]], 'rgba(255,246,230,0.30)');
  ctx.strokeStyle = 'rgba(255,248,235,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.006);
  ctx.beginPath();
  ctx.moveTo(-0.435 * w, -0.36 * h);
  ctx.lineTo(0.435 * w, -0.36 * h);
  ctx.stroke();
  // The glasshouse: dark glass inset from the body's sides, its
  // own raking highlight, a shut-line where it meets the deck.
  face([[-0.40, -0.35], [0.40, -0.35], [0.44, -0.085], [-0.44, -0.085]], '#2b2145');
  face([[-0.28, -0.35], [-0.02, -0.35], [0.15, -0.085], [-0.09, -0.085]], 'rgba(255,246,230,0.16)');
  ctx.strokeStyle = 'rgba(16,8,26,0.6)';
  ctx.lineWidth = Math.max(1, w * 0.007);
  ctx.beginPath();
  ctx.moveTo(-0.40 * w, -0.35 * h);
  ctx.lineTo(0.40 * w, -0.35 * h);
  ctx.stroke();
  // The rear face: one flat plane; lights and roundel are its only marks.
  face([[-0.475, -0.095], [0.475, -0.095], [0.50, 0.36], [-0.50, 0.36]], shade(main, 0.97));
  ctx.strokeStyle = 'rgba(30,18,12,0.45)';
  ctx.lineWidth = Math.max(1, w * 0.006);
  ctx.beginPath();
  ctx.moveTo(-0.475 * w, -0.095 * h);
  ctx.lineTo(0.475 * w, -0.095 * h);
  ctx.lineTo(0.50 * w, 0.36 * h);
  ctx.lineTo(-0.50 * w, 0.36 * h);
  ctx.closePath();
  ctx.stroke();
  // Lower-body shadow band above the valance.
  face([[-0.50, 0.20], [0.50, 0.20], [0.50, 0.345], [-0.50, 0.345]], 'rgba(24,10,30,0.16)');
  // Haunches: lit masses swelling over the rear wheels — shadow
  // below, light cap above, so the swell reads as volume.
  for (const sgn of [-1, 1]) {
    ctx.fillStyle = shade(main, 0.62);
    ctx.beginPath();
    ctx.ellipse(sgn * w * 0.45, h * 0.17, w * 0.145, h * 0.23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(main, 1.10);
    ctx.beginPath();
    ctx.ellipse(sgn * w * 0.44, h * 0.13, w * 0.13, h * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,246,230,0.16)';
    ctx.beginPath();
    ctx.ellipse(sgn * w * 0.42, h * 0.01, w * 0.085, h * 0.085, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The spoiler: a thin blade on two stands at the deck's rear
  // edge, endplates at its tips.
  face([[-0.30, -0.30], [-0.25, -0.30], [-0.25, -0.385], [-0.30, -0.385]], shade(darkN, 0.55));
  face([[0.25, -0.30], [0.30, -0.30], [0.30, -0.385], [0.25, -0.385]], shade(darkN, 0.55));
  face([[-0.62, -0.42], [0.62, -0.42], [0.60, -0.392], [-0.60, -0.392]], shade(main, 1.45));
  face([[-0.62, -0.42], [0.62, -0.42], [0.62, -0.385], [-0.62, -0.385]], shade(darkN, 0.6));
  face([[-0.62, -0.435], [-0.595, -0.435], [-0.595, -0.33], [-0.62, -0.33]], shade(darkN, 0.5));
  face([[0.595, -0.435], [0.62, -0.435], [0.62, -0.33], [0.595, -0.33]], shade(darkN, 0.5));
  // Pale strip under the blade: light on the face's top edge.
  face([[-0.475, -0.115], [0.475, -0.115], [0.475, -0.095], [-0.475, -0.095]], shade(main, 1.3));
  // Gold trim: a bright edge on the spoiler blade's leading
  // face, a pinstripe under the lights.
  ctx.strokeStyle = 'rgba(245,184,30,0.85)';
  ctx.lineWidth = Math.max(1, w * 0.007);
  ctx.beginPath();
  ctx.moveTo(-0.60 * w, -0.392 * h);
  ctx.lineTo(0.60 * w, -0.392 * h);
  ctx.moveTo(-0.475 * w, 0.215 * h);
  ctx.lineTo(0.475 * w, 0.215 * h);
  ctx.stroke();
  // Panel gaps: boot and fender shut-lines down the face.
  ctx.strokeStyle = 'rgba(30,18,12,0.35)';
  ctx.lineWidth = Math.max(1, w * 0.005);
  ctx.beginPath();
  for (const sgn of [-1, 1]) {
    ctx.moveTo(sgn * w * 0.30, -0.09 * h);
    ctx.lineTo(sgn * w * 0.315, 0.20 * h);
  }
  ctx.stroke();
  // A rival's livery stripe across the face's lower band.
  if (opts.stripe) {
    face([[-0.49, 0.22], [0.49, 0.22], [0.50, 0.31], [-0.50, 0.31]], shade(main, 1.32));
  }
  // The light bar's centre link joining the two lenses.
  face([[-0.14, 0.06], [0.14, 0.06], [0.14, 0.14], [-0.14, 0.14]], '#430d08');
  face([[-0.14, 0.065], [0.14, 0.065], [0.14, 0.135], [-0.14, 0.135]], braking ? '#e84a38' : '#c93327');
  // Tail lights: segmented LED bars in dark housings; they flare while braking.
  for (const sgn of [-1, 1]) {
    if (braking) {
      face([[sgn * 0.125, 0.005], [sgn * 0.405, 0.005], [sgn * 0.405, 0.195], [sgn * 0.125, 0.195]], 'rgba(255,64,32,0.3)');
    }
    face([[sgn * 0.14, 0.02], [sgn * 0.39, 0.02], [sgn * 0.39, 0.18], [sgn * 0.14, 0.18]], '#430d08');
    face([[sgn * 0.155, 0.035], [sgn * 0.375, 0.035], [sgn * 0.375, 0.165], [sgn * 0.155, 0.165]], braking ? '#ff7a52' : '#ff4a3c');
    face([[sgn * 0.155, 0.035], [sgn * 0.375, 0.035], [sgn * 0.375, 0.065], [sgn * 0.155, 0.065]], 'rgba(255,190,160,0.8)');
    // Segment dividers: the lens reads as LED cells, not a slab.
    for (let d = 1; d < 4; d++) {
      const dx = 0.155 + d * 0.055;
      face([[sgn * dx, 0.035], [sgn * (dx + 0.012), 0.035], [sgn * (dx + 0.012), 0.165], [sgn * dx, 0.165]], 'rgba(40,6,4,0.55)');
    }
  }
  // Wheels: perspective-true, seated in their arches. The body's
  // vanishing offset makes the right (lit, near) wheel larger,
  // lower and wider than the left (far) one: own contact shadow,
  // arch recess, flattened tyre, sidewall step, inset rim, and
  // an elliptical disc glowing behind ellipse-true spokes.
  const ellF = (cx, cy, rx, ry, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const sgn of [-1, 1]) {
    const near = sgn > 0;
    const rx = w * (near ? 0.096 : 0.083);
    const ry = h * (near ? 0.248 : 0.228);
    const cx = sgn * w * (near ? 0.478 : 0.470);
    const cy = (near ? 0.512 : 0.500) * h - ry * 0.88;
    // Contact patch: its own shadow pool under the tyre's flat.
    ellF(cx, h * (near ? 0.508 : 0.496), rx * 1.05, h * 0.017, 'rgba(0,0,0,0.42)');
    // Arch recess: a tight dark mouth the tyre tucks into — a
    // seam around the tyre, not a halo.
    ellF(cx, cy, rx * 1.07, ry * 1.04, '#0b0908');
    // Tyre, bottom flattened at the ground line: the path runs
    // the long way over the top and closes on the chord.
    ctx.fillStyle = '#17140f';
    ctx.beginPath();
    const ca = Math.asin(0.88);
    ctx.ellipse(cx, cy, rx, ry, 0, ca, Math.PI - ca, true);
    ctx.closePath();
    ctx.fill();
    // Sidewall step: the face inset toward the body, ringed pale.
    ellF(cx - sgn * rx * 0.10, cy - ry * 0.03, rx * 0.85, ry * 0.85, '#262019');
    ctx.strokeStyle = 'rgba(240,235,220,0.15)';
    ctx.lineWidth = Math.max(1, w * 0.007);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.93, ry * 0.93, 0, 0, Math.PI * 2);
    ctx.stroke();
    // The disc: an ellipse in the rim's own proportions, glowing
    // with heat — COASTDOWN's tell, behind the spokes.
    const dcx = cx - sgn * rx * 0.13;
    const dcy = cy - ry * 0.03;
    ellF(dcx, dcy, rx * 0.55, ry * 0.55, '#3a3733');
    if (glow > 0.05) {
      ellF(dcx, dcy, rx * 0.58, ry * 0.58,
        `rgba(255,${Math.round(150 - glow * 70)},20,${0.3 + 0.65 * glow})`);
    }
    // Rim inset into the tyre: a metallic ring on the ellipse,
    // five tapered spokes following it, bright hub — the glowing
    // disc shows through the gaps.
    ctx.strokeStyle = '#a7aeba';
    ctx.lineWidth = Math.max(1, rx * 0.13);
    ctx.beginPath();
    ctx.ellipse(dcx, dcy, rx * 0.60, ry * 0.60, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ccd1de';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.5;
      const c2 = Math.cos(a);
      const s2 = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(dcx - s2 * rx * 0.08, dcy + c2 * ry * 0.08);
      ctx.lineTo(dcx + (c2 - s2 * 0.34) * rx * 0.62, dcy + (s2 + c2 * 0.34) * ry * 0.62);
      ctx.lineTo(dcx + (c2 + s2 * 0.34) * rx * 0.62, dcy + (s2 - c2 * 0.34) * ry * 0.62);
      ctx.lineTo(dcx + s2 * rx * 0.08, dcy - c2 * ry * 0.08);
      ctx.closePath();
      ctx.fill();
    }
    ellF(dcx, dcy, rx * 0.18, ry * 0.18, '#e2e6ee');
    ellF(dcx, dcy, rx * 0.07, ry * 0.07, '#3c4048');
    // Fender lip: body colour over the tyre's top — the tyre
    // tucks UNDER the arch — with a dark seam at its edge.
    ctx.strokeStyle = shade(main, 1.07);
    ctx.lineWidth = Math.max(1.5, rx * 0.44);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 1.10, ry * 1.06, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(16,10,14,0.5)';
    ctx.lineWidth = Math.max(1, rx * 0.09);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 1.24, ry * 1.18, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  // The valance: near-black band closing the bottom.
  face([[-0.50, 0.34], [0.50, 0.34], [0.50, 0.50], [-0.50, 0.50]], shade(darkN, 0.5));
  // Exhaust pair: two bright-rimmed tips set into the valance.
  for (const sgn of [-1, 1]) {
    ctx.fillStyle = '#0d0b10';
    ctx.beginPath();
    ctx.ellipse(sgn * w * 0.31, h * 0.435, w * 0.045, h * 0.032, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(230,235,245,0.75)';
    ctx.beginPath();
    ctx.ellipse(sgn * w * 0.31, h * 0.435, w * 0.026, h * 0.017, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Number roundel on the valance.
  ctx.fillStyle = '#1c1a18';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.42, h * 0.085, h * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5efdd';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.42, h * 0.068, h * 0.073, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1a18';
  ctx.font = `bold ${Math.max(8, h * 0.125)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.number || '1', 0, h * 0.425);
  ctx.restore();
}
// Rivals ahead, far-to-near, placed on the road's own projection table.
export function drawRivals(ctx, race, width, height, cam) {
  const playerZ = race.player.z;
  const sorted = [...race.rivals].sort((a, b) => b.z - a.z);
  const items = [];
  for (const r of sorted) {
    const dz = r.z - playerZ;
    if (dz < 0 || dz > DRAW_DISTANCE * SEGMENT_LENGTH) continue;
    const n = Math.floor(dz / SEGMENT_LENGTH);
    const entry = cam.proj[n];
    if (!entry) continue;
    let screenX = entry.x + r.x * 0.9 * entry.w;
    let screenY = entry.y;
    let s = Math.max(0.08, (entry.w * 0.72) / 190);
    // A rival close ahead projects huge and below the frame (the camera rides
    // 700 up); anchor it to an on-screen segment beside your own rig.
    const anchored = screenY > height * 0.80 || s > 1.3;
    items.push({ r, dz, screenX, screenY, s, anchored });
  }
  // Anchored rivals stagger in two columns flanking the player's rig —
  // nearest ahead of the nose, each next higher, smaller, nearer centre.
  const view = race.camera || null;
  const pScale = view ? view.playerScale : 1.15;
  const pY = (view ? view.playerY : 0.86) * height;
  const pHalfW = 190 * pScale * 0.55;
  const pTop = pY - 105 * pScale * 0.55;
  const anchored = items.filter((it) => it.anchored).sort((a, b) => a.dz - b.dz);
  const colRank = { left: 0, right: 0 };
  anchored.forEach((it) => {
    // Cover centre slot: the race leader (the rival card's name) ahead on the
    // axis, smaller with distance. Cover views only.
    if (view && view.cover && race.positions[0] && race.positions[0].rig === it.r) {
      it.s = 0.8;
      it.screenX = width / 2 + it.r.x * width * 0.04;
      it.screenY = Math.max(height * 0.40, pTop - 62);
      it.centre = true;
      return;
    }
    const side = it.r.x < 0 ? 'left' : 'right';
    const rank = colRank[side]++;
    const s = Math.max(0.55, 1.12 * Math.pow(0.82, rank));
    const halfW = 190 * s * 0.58;
    const off = pHalfW * 0.58 + halfW + 12 - rank * 30;
    it.s = s;
    it.screenX = width / 2 + (side === 'left' ? -off : off);
    it.screenY = Math.max(height * 0.40, pTop - 34 - rank * 104);
  });
  // Draw far-to-near so nearer rigs overlap farther ones.
  for (const it of items) {
    const { r, screenX, screenY, s } = it;
    drawRig(ctx, screenX, screenY, s, { color: (r.rig && r.rig.color) || r.color || '#888', dark: '#333' }, {
      heat: r.heat,
      braking: r.heat > 400,
      number: String((race.positions.find((p) => p.rig === r) || {}).pos || '?'),
      smoke: r.heat > 520,
      stripe: true,
      dust: (r.offRoad || r.drifting) && r.speed > 15,
      plume: plumeOf(r.speed) * (r.offRoad || r.drifting ? 1.25 : 1),
    });
    // Name label above the wing; the cover's centre leader goes unlabelled —
    // the rival card names him.
    if (it.centre) continue;
    const label = r.name || (r.def && r.def.name) || 'RIVAL';
    ctx.font = `bold ${Math.max(10, Math.round(15 * s))}px Arial, sans-serif`;
    const tw = ctx.measureText(label).width;
    const labelY = screenY - 64 * s - 30;
    ctx.fillStyle = 'rgba(20,16,12,0.85)';
    ctx.fillRect(screenX - tw / 2 - 6, labelY, tw + 12, 20);
    ctx.fillStyle = '#f5efdd';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, screenX, labelY + 10);
  }
}

// Particles: smoke from braking/drifting, sparks from barrier scrapes.
export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    const a = Math.max(0, 1 - pt.age / pt.maxAge);
    if (pt.kind === 'smoke') {
      ctx.fillStyle = `rgba(235,230,220,${a * 0.55})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1 + pt.age * 2), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255,${Math.round(180 * a)},40,${a})`;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
  }
}

export function updateParticles(particles, dt) {
  for (const pt of particles) {
    pt.age += dt;
    pt.y -= pt.vy * dt;
    pt.x += pt.vx * dt;
  }
  return particles.filter((pt) => pt.age < pt.maxAge);
}

// Weather, only while the sim's event state carries it: mist
// (fog), dust streaks (crosswind), haze (gravel). Pure functions
// of raceTime — deterministic. (No rain event exists to draw.)
export function drawWeather(ctx, race, width, height) {
  const ev = race.activeEvent;
  if (!ev) return;
  const t = race.raceTime;
  if (ev.id === 'fog') {
    ctx.fillStyle = '#eef0f8';
    for (let i = 0; i < 5; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const bx = ((((t * 13 * dir + i * 431) % (width + 520)) + width + 520) % (width + 520)) - 260;
      const by = height * (0.36 + i * 0.085) + Math.sin(t * 0.4 + i * 1.7) * 7;
      ctx.globalAlpha = 0.13 - i * 0.012;
      ctx.beginPath();
      ctx.ellipse(bx, by, 300 - i * 22, 15 - i * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (ev.id === 'crosswind') {
    ctx.strokeStyle = 'rgba(219,192,148,0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const sx = (((i * 197 + t * 300) % (width + 220)) + width + 220) % (width + 220) - 110;
      const sy = height * 0.30 + ((i * 89) % 100) / 100 * height * 0.42;
      const len = 34 + (i % 4) * 12;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + len, sy - len * 0.14);
      ctx.stroke();
    }
  } else if (ev.id === 'gravel') {
    ctx.fillStyle = '#d9c096';
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const bx = ((((t * 9 * dir + i * 337) % (width + 420)) + width + 420) % (width + 420)) - 210;
      const by = height * (0.64 + (i % 3) * 0.07);
      ctx.globalAlpha = 0.10;
      ctx.beginPath();
      ctx.ellipse(bx, by, 210 - i * 14, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
