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
  // Flat poster bands; daylight views grade them (synthwave register),
  // other views take the descent's sky as data.
  const sky = view && view.day ? descent.sky.map(gradeDay) : descent.sky;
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
  // Sun: halo disc + solid core; staged views ride it lower, in frame.
  const sunX = width * 0.78;
  const sunY = (view ? horizonY - height * 0.17 : height * 0.16) + Math.sin(raceTime * 0.05) * 4;
  ctx.fillStyle = 'rgba(255,120,190,0.35)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, view ? 70 : 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffedb8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 36, 0, Math.PI * 2);
  ctx.fill();
  if (shadowOn) {
    // The terminator wall: two flat dusk-violet bands, hard lower edge;
    // staged views compress it so the race keeps the frame.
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
  // Peak ridges from the segment hash (same range every lap). Staged views
  // compress the range and add a third ridge; daylight lifts ridges sunward.
  const layers = view
    ? [
        { base: 0, amp: 92, drop: 0, shadeF: view.day ? 1.28 : 1.35, bottom: 40 },
        { base: 26, amp: 56, drop: 14, shadeF: view.day ? 1.02 : 0.9, bottom: 56 },
        { base: 54, amp: 36, drop: 28, shadeF: view.day ? 0.85 : 0.62, bottom: 76 },
      ]
    : [
        { base: 0, amp: 120, drop: 0, shadeF: 1.35, bottom: 40 },
        { base: 26, amp: 70, drop: 14, shadeF: 0.9, bottom: 40 },
      ];
  const rock = view && view.day ? gradeDay(descent.rock) : descent.rock;
  for (let layer = 0; layer < layers.length; layer++) {
    const L = layers[layer];
    const base = horizonY + L.base;
    const amp = L.amp;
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
    // Snow caps share the ridge's hash, so a cap sits on its own peak.
    if (layer === 0) {
      ctx.fillStyle = 'rgba(255,250,240,0.85)';
      for (let x = 0; x <= width; x += step) {
        const h = hash01(Math.floor((x + offsetX * 0.35) / step) + layer * 977);
        if (h > 0.62) {
          ctx.beginPath();
          ctx.moveTo(x - 14, base - h * amp);
          ctx.lineTo(x, base - h * amp - 16);
          ctx.lineTo(x + 14, base - h * amp);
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

// The daylight grade (v13, the user's colour direction): staged day
// frames run vibrant synthwave — channels pushed from mid-grey, a step
// toward the light. HUD plates never pass through here. Day views only.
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

// ---- track furniture, derived once per track from its sections ----
// cornerStart: a sharp section (|curve| >= 4) begins. toCorner/cornerCurve/
// cornerName: segments to the next corner start, its curve, its note.
// returnStart: the VALLEY RETURN begins (tunnel mouth). Cached per track.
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
  // The racing line: the curve smoothed over the corner's whole arc
  // (running in from 6 segments back, out to 10 ahead), turned into a
  // lateral offset — the line enters wide, clips the inside, exits wide.
  // The same inside the AI steers for (rivals.js: -curve * 0.1).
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

// A road-surface quad between lateral fractions f1..f2 of one strip
// (fractions of the strip's half-width; the road spans -1..1).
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
  // Daylight surfaces shade from gradeDay(ground/rock), computed once here.
  const groundG = day ? gradeDay(track.descent.ground) : track.descent.ground;
  const rockG = day ? gradeDay(track.descent.rock) : track.descent.rock;
  const furn = trackFurniture(track);
  // The tunnel mouth's strip ahead: when close, it occludes the gantry and
  // far boards beyond it.
  let portalN = 0;
  for (let n = 1; n < DRAW_DISTANCE; n++) {
    if (furn.returnStart[(baseIndex + n) % segs.length]) { portalN = n; break; }
  }
  const portalNear = portalN > 0 && portalN <= 24;
  const proj = []; // one screen projection per drawn segment, for sprites
  const liftTops = []; // cable-lift pylon tops, strung after the pass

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
    proj[DRAW_DISTANCE - 1 - n] = { x: p1.x, y: p1.y, w: p1.w, scale: p1.scale };
    const grassAlt = ((baseIndex + n) % 2 === 0);
    // Daylight grass: graded plum, tones close (1.20/1.10) — a murmur, not herringbone.
    const grass = day
      ? (grassAlt ? shade(groundG, 1.20) : shade(groundG, 1.10))
      : (grassAlt ? track.descent.ground : shade(track.descent.ground, 0.88));
    // Ground band.
    ctx.fillStyle = fog && n > 30 ? 'rgba(200,180,240,0.75)' : grass;
    ctx.fillRect(0, p2.y, width, Math.max(1, p1.y - p2.y + 1));
    // Cliff dressing on sharp sections: rock shoulder outside the exposed
    // edge, then dark ground falling away (side = barrier-post convention).
    const sharpHere = Math.abs(seg.curve) >= 4;
    if (sharpHere && !(fog && n > 30)) {
      const side = seg.curve > 0 ? -1 : 1;
      ctx.fillStyle = shade(rockG, 0.8);
      quad(ctx,
        p1.x + side * p1.w, p1.y, p1.x + side * p1.w * 1.5, p1.y,
        p2.x + side * p2.w * 1.5, p2.y, p2.x + side * p2.w, p2.y);
      ctx.fillStyle = shade(groundG, 0.42);
      quad(ctx,
        p1.x + side * p1.w * 1.5, p1.y, p1.x + side * p1.w * 3.4, p1.y,
        p2.x + side * p2.w * 3.4, p2.y, p2.x + side * p2.w * 1.5, p2.y);
      // Retaining wall on the inside: coursed stone holding the road up.
      ctx.fillStyle = shade(rockG, 0.95);
      quad(ctx,
        p1.x - side * p1.w, p1.y, p1.x - side * p1.w, p1.y - p1.w * 0.09,
        p2.x - side * p2.w, p2.y - p2.w * 0.09, p2.x - side * p2.w, p2.y);
    }
    // Road surface: ONE tone per view — no per-segment alternation, so
    // the ribbon reads as a single smooth sheet (the alternating pair
    // sawed at the edges on every curve). Slow resurfacing blocks (six
    // segments, faint) carry the surface's history instead.
    ctx.fillStyle = day ? '#9585a9' : '#484440';
    trap(ctx, p1, p2, -1, 1);
    if (!(fog && n > 30)) {
      const tone = hash01(Math.floor(segIdx / 6) * 17 + 5);
      if (tone > 0.66 || tone < 0.33) {
        const aL = day ? 0.03 : 0.05;
        const aD = day ? 0.028 : 0.045;
        ctx.fillStyle = tone > 0.66 ? `rgba(255,250,235,${aL})` : `rgba(10,8,6,${aD})`;
        trap(ctx, p1, p2, -1, 1);
      }
      // Camber: on a bend the surface tilts to its inside — the inside
      // third shades down, the outside third catches the light, so a
      // sweeper reads banked instead of flat.
      if (Math.abs(seg.curve) >= 2) {
        const inS = seg.curve > 0 ? -1 : 1;
        ctx.fillStyle = 'rgba(24,10,44,0.10)';
        trap(ctx, p1, p2, Math.min(inS, inS * 0.3), Math.max(inS, inS * 0.3));
        ctx.fillStyle = 'rgba(255,240,210,0.05)';
        trap(ctx, p1, p2, Math.min(-inS, -inS * 0.3), Math.max(-inS, -inS * 0.3));
      }
      // Sun falloff (day): the low sun stands right of frame — the road's
      // right shoulder runs lighter, its left falls into violet shade.
      if (day) {
        ctx.fillStyle = 'rgba(255,214,150,0.05)';
        trap(ctx, p1, p2, 0.35, 1);
        ctx.fillStyle = 'rgba(26,10,52,0.07)';
        trap(ctx, p1, p2, -1, -0.45);
      }
      // The racing line: two dark tyre tracks straddling the smoothed
      // line offset, continuous strip to strip — darkening where the
      // corner works them (|offset| grows into the apex).
      const lo1 = furn.lineOff[segIdx];
      const lo2 = furn.lineOff[(segIdx + 1) % segs.length];
      const la = (day ? 0.13 : 0.2) + Math.abs(lo1) * 0.12;
      ctx.fillStyle = day ? `rgba(30,10,50,${la})` : `rgba(8,6,10,${la})`;
      for (const sgn of [-1, 1]) {
        quad(ctx,
          p1.x + (lo1 + sgn * 0.15) * p1.w, p1.y, p1.x + (lo1 + sgn * 0.33) * p1.w, p1.y,
          p2.x + (lo2 + sgn * 0.33) * p2.w, p2.y, p2.x + (lo2 + sgn * 0.15) * p2.w, p2.y);
      }
      // Brake marks: dark twin streaks where a braking rig's heat
      // climbed (race.marks, laid by updateRace from the brake
      // state). Each end is projected at its true z — strip 0
      // starts behind the camera plane, so f-interpolated corners
      // would land off-frame; the near end clips ahead of it.
      const mk = race.marks ? race.marks.get(segIdx) : null;
      if (mk) {
        const rd = playerZ - (playerZ % SEGMENT_LENGTH) + n * SEGMENT_LENGTH;
        for (const m of mk) {
          const tail = rd + m.f1 * SEGMENT_LENGTH;
          if (tail < playerZ - 40 || rd + m.f0 * SEGMENT_LENGTH > playerZ + 420) continue;
          const f0 = Math.max(m.f0, (playerZ + 2 - rd) / SEGMENT_LENGTH);
          if (f0 >= m.f1) continue;
          const fade = Math.max(0.25, 1 - Math.max(0, playerZ - tail) / 260);
          ctx.fillStyle = `rgba(16,10,18,${(0.5 * m.s * fade).toFixed(3)})`;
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
    // Edge strips: red/white rumble on sharp corners and their entries
    // (alternating, as real rumble paint does); elsewhere ONE continuous
    // pale edge — no per-segment alternation to chevron the ribbon.
    const sharp = Math.abs(seg.curve) >= 4;
    const entry = furn.toCorner[segIdx] >= 1 && furn.toCorner[segIdx] <= 4;
    ctx.fillStyle = sharp || entry
      ? (segIdx % 2 === 0 ? '#c93b2e' : '#f2ede2')
      : day ? '#e0d0f0' : '#ccc5b4';
    trap(ctx, p1, p2, -1, -0.94);
    trap(ctx, p1, p2, 0.94, 1);
    // Centre dashes worn by a per-segment hash: some fade, some rub short —
    // the same wear every lap.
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
    // THE PLUNGE bridge (GOAT'S ELBOW, segments 40-47): stone
    // parapets on both edges, a lit coping line on top, and the
    // gorge's shade falling away below the right edge.
    if (track.descent.id === 'goat' && segIdx >= 40 && segIdx <= 47 && !(fog && n > 30)) {
      ctx.fillStyle = shade(rockG, 0.5);
      quad(ctx,
        p1.x + p1.w, p1.y, p1.x + p1.w * 2.6, p1.y + p1.w * 0.4,
        p2.x + p2.w * 2.6, p2.y + p2.w * 0.4, p2.x + p2.w, p2.y);
      for (const sgn of [-1, 1]) {
        ctx.fillStyle = shade(rockG, 0.95);
        quad(ctx,
          p1.x + sgn * p1.w, p1.y, p1.x + sgn * p1.w, p1.y - p1.w * 0.075,
          p2.x + sgn * p2.w, p2.y - p2.w * 0.075, p2.x + sgn * p2.w, p2.y);
        ctx.fillStyle = shade(rockG, 1.25);
        quad(ctx,
          p1.x + sgn * p1.w, p1.y - p1.w * 0.075, p1.x + sgn * p1.w, p1.y - p1.w * 0.095,
          p2.x + sgn * p2.w, p2.y - p2.w * 0.095, p2.x + sgn * p2.w, p2.y - p2.w * 0.075);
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
    if (sharpHere && !(fog && n > 30)) {
      const side = seg.curve > 0 ? -1 : 1;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      quad(ctx,
        p1.x + side * p1.w, p1.y, p1.x + side * p1.w * 1.045, p1.y,
        p2.x + side * p2.w * 1.045, p2.y, p2.x + side * p2.w, p2.y);
    }
    // Distance boards: 100 m / 50 m before a corner start (toCorner 4 / 2),
    // gentle run-in only; the number is real section data; anchored to the
    // strip's true edge (the size cap shapes the board, never its footing).
    const toCorner = furn.toCorner[segIdx];
    if ((toCorner === 4 || toCorner === 2) && Math.abs(seg.curve) < 4 && n <= 48 && !(fog && n > 30)
      && !(portalNear && n > portalN)) {
      const fw = Math.min(p1.w, 520);
      const bSide = furn.cornerCurve[segIdx] > 0 ? -1 : 1;
      const bx = p1.x + bSide * p1.w * 1.15;
      // Board size follows the strip's projected scale; capped flat, a far
      // board on a folded strip ballooned into a billboard.
      const bw = Math.max(10, Math.min(96, fw * 0.3, p1.w * 0.075));
      const bh = bw * 0.58;
      const postH = bh * 0.85;
      if (bx > -60 && bx < width + 60 && p1.y > 0 && p1.y < height + 40) {
        ctx.fillStyle = '#2c2620';
        ctx.fillRect(bx - Math.max(1.5, bw * 0.035), p1.y - postH, Math.max(3, bw * 0.07), postH);
        signPlate(ctx, bx, p1.y - postH - bh, bw, bh,
          bh >= 13 ? String(toCorner * SEGMENT_LENGTH) : '', Math.round(bh * 0.62));
      }
    }
    // Corner banner: on the 100 m board's segment, opposite verge — a pole
    // and cloth printing the corner's own name from the section data.
    if (toCorner === 4 && Math.abs(seg.curve) < 4 && n <= 48 && !(fog && n > 30)
      && !(portalNear && n > portalN)) {
      const fw = Math.min(p1.w, 520);
      const bSide = furn.cornerCurve[segIdx] > 0 ? 1 : -1;
      const bx = p1.x + bSide * p1.w * 1.15;
      const bw = Math.max(10, Math.min(110, fw * 0.3));
      const bh = bw * 0.58;
      const poleH = bh * 2.7;
      if (bx > -60 && bx < width + 60 && p1.y > 0 && p1.y < height + 40) {
        ctx.fillStyle = '#2c2620';
        ctx.fillRect(bx - Math.max(1.5, bw * 0.035), p1.y - poleH, Math.max(3, bw * 0.07), poleH);
        // The cloth hangs from the pole toward the road, in frame either side.
        const clothW = bw * 1.55;
        const cx0 = bSide > 0 ? bx - clothW : bx;
        signPlate(ctx, cx0 + clothW / 2, p1.y - poleH, clothW, bh,
          bh >= 13 ? furn.cornerName[segIdx] : '', Math.round(bh * 0.36));
      }
    }
    // Marshal tower: 150 m out (toCorner 6), opposite the boards — scaffold,
    // platform board printing the real metres to the corner.
    if (toCorner === 6 && Math.abs(seg.curve) < 4 && n <= 48 && !(fog && n > 30)
      && !(portalNear && n > portalN)) {
      const fw = Math.min(p1.w, 520);
      const tSide = furn.cornerCurve[segIdx] > 0 ? 1 : -1;
      const tx = p1.x + tSide * p1.w * 1.18;
      const tw = Math.max(12, Math.min(150, fw * 0.42, p1.w * 0.11));
      const th = tw * 1.9;
      const bh = tw * 0.52;
      if (tx > -80 && tx < width + 80 && p1.y > 0 && p1.y < height + 40) {
        const legW = Math.max(2, tw * 0.07);
        ctx.fillStyle = '#2c2620';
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
    // Roadside trees on gentle stretches.
    if (Math.abs(seg.curve) < 2 && hash01(baseIndex + n + 5000) > 0.72) {
      const side = hash01(baseIndex + n + 9000) > 0.5 ? -1 : 1;
      const tx = p1.x + side * p1.w * (1.5 + hash01(baseIndex + n) * 0.8);
      const th = Math.max(3, p1.w * 0.35);
      ctx.fillStyle = day ? '#4a3488' : '#2e2a5e';
      ctx.beginPath();
      ctx.moveTo(tx, p1.y - th);
      ctx.lineTo(tx - th * 0.5, p1.y);
      ctx.lineTo(tx + th * 0.5, p1.y);
      ctx.closePath();
      ctx.fill();
    }
    // Tunnel mouth where the VALLEY RETURN begins, only when the strip reads
    // at a distance: mid-range, its folded width spans the frame as a wall.
    if (furn.returnStart[segIdx] && p2.w >= 40 && p2.w <= 430) {
      const fw = Math.min(p2.w, 340);
      const halfW = fw * 1.3;
      const portalH = Math.min(p2.w * 0.52, 175);
      const top = p2.y - portalH;
      // Rock face in the descent's sunlit rock; only the mouth may be black —
      // a dark face reads as a black slab at judge size.
      ctx.fillStyle = shade(rockG, 1.02);
      ctx.fillRect(p2.x - halfW, top, halfW * 2, portalH * 0.45);
      ctx.fillStyle = shade(rockG, 0.85);
      ctx.fillRect(p2.x - halfW, top + portalH * 0.45, halfW * 2, portalH * 0.55);
      // The mouth: an arch inside the face, pale rim where the cut catches light.
      const oh = fw * 0.94;
      const archY = top + portalH * 0.2;
      ctx.fillStyle = '#14100c';
      ctx.beginPath();
      ctx.moveTo(p2.x - oh, p2.y);
      ctx.lineTo(p2.x - oh, archY);
      ctx.ellipse(p2.x, archY, oh, portalH * 0.2, 0, Math.PI, 0);
      ctx.lineTo(p2.x + oh, p2.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shade(rockG, 1.3);
      ctx.lineWidth = Math.max(2, fw * 0.012);
      ctx.beginPath();
      ctx.moveTo(p2.x - oh, p2.y);
      ctx.lineTo(p2.x - oh, archY);
      ctx.ellipse(p2.x, archY, oh, portalH * 0.2, 0, Math.PI, 0);
      ctx.lineTo(p2.x + oh, p2.y);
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
      ctx.fillRect(p2.x - oh * 0.7 - lw / 2, top + portalH * 0.34, lw, lw * 1.6);
      ctx.fillRect(p2.x + oh * 0.7 - lw / 2, top + portalH * 0.34, lw, lw * 1.6);
      ctx.fillRect(p2.x - oh * 0.42 - lw / 2, top + portalH * 0.26, lw * 0.8, lw * 1.3);
      ctx.fillRect(p2.x + oh * 0.42 - lw / 2, top + portalH * 0.26, lw * 0.8, lw * 1.3);
      ctx.fillRect(p2.x - lw / 2, top + portalH * 0.2, lw * 0.7, lw * 1.1);
    }
    // Marshal hut at the corner itself, on the exposed side; its board
    // prints the corner's own name.
    if (furn.cornerStart[segIdx] && n <= 48 && !(fog && n > 30)
      && !(portalNear && n > portalN)) {
      const fw = Math.min(p1.w, 520);
      const hSide = seg.curve > 0 ? -1 : 1;
      const hx = p1.x + hSide * p1.w * 1.22;
      const hw = Math.max(12, Math.min(170, fw * 0.5, p1.w * 0.13));
      const hh = hw * 0.8;
      if (hx > -100 && hx < width + 100 && p1.y > 0 && p1.y < height + 40) {
        // Stone body in the descent's rock, two flat bands.
        ctx.fillStyle = shade(rockG, 1.02);
        ctx.fillRect(hx - hw / 2, p1.y - hh * 0.66, hw, hh * 0.33);
        ctx.fillStyle = shade(rockG, 0.85);
        ctx.fillRect(hx - hw / 2, p1.y - hh * 0.33, hw, hh * 0.33);
        // Pitched roof.
        ctx.fillStyle = '#3a2e22';
        quad(ctx,
          hx - hw * 0.58, p1.y - hh * 0.66, hx + hw * 0.58, p1.y - hh * 0.66,
          hx + hw * 0.34, p1.y - hh, hx - hw * 0.34, p1.y - hh);
        // Lit window slit and dark door, when big enough to read.
        if (hw >= 26) {
          ctx.fillStyle = '#ffd9a0';
          ctx.fillRect(hx + hw * 0.16, p1.y - hh * 0.48, hw * 0.15, hh * 0.18);
        }
        if (hw >= 40) {
          ctx.fillStyle = '#241c14';
          ctx.fillRect(hx - hw * 0.38, p1.y - hh * 0.34, hw * 0.18, hh * 0.34);
        }
        // The board on its face, printing the corner's name.
        if (hw >= 55) {
          signPlate(ctx, hx, p1.y - hh * 0.64, hw * 0.92, hh * 0.26,
            furn.cornerName[segIdx], Math.round(hh * 0.26 * 0.52));
        }
      }
    }
    // Cable-lift pylons climbing beside SUMMIT DROP (every 8th
    // segment, on the exposed left verge — the side this renderer
    // can see): A-frame legs and a crossarm in indigo silhouette;
    // their tops are collected for the cable pass.
    if (track.descent.id === 'summit' && segIdx % 8 === 4 && n <= 60
      && !(fog && n > 30) && !(portalNear && n > portalN)) {
      const px = p1.x - p1.w * 1.35;
      const ph = Math.min(p1.w * 0.16, 120);
      if (ph >= 12 && px > -80 && px < width + 80 && p1.y > 0 && p1.y < height + 40) {
        const lw = Math.max(1.5, p1.w * 0.008);
        ctx.strokeStyle = '#251448';
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(px - p1.w * 0.06, p1.y);
        ctx.lineTo(px, p1.y - ph);
        ctx.lineTo(px + p1.w * 0.06, p1.y);
        ctx.moveTo(px - p1.w * 0.10, p1.y - ph);
        ctx.lineTo(px + p1.w * 0.10, p1.y - ph);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,214,150,0.55)';
        ctx.lineWidth = Math.max(1, lw * 0.4);
        ctx.beginPath();
        ctx.moveTo(px, p1.y - ph);
        ctx.lineTo(px + p1.w * 0.10, p1.y - ph);
        ctx.stroke();
        liftTops.push({ seg: segIdx, x: px, y: p1.y - ph });
      }
    }
    // The finish lodges: three stone lodges on the left verge just
    // before the lap line (anchored to segment 62's projection) —
    // the hamlet the descent ends in, windows lit at any hour.
    if (segIdx === 62 && n <= 40 && !(fog && n > 30)
      && !(portalNear && n > portalN)) {
      const specs = [[1.45, 0.34], [1.95, 0.26], [2.5, 0.19]];
      for (const [off, sc] of specs) {
        const lx = p1.x - p1.w * off;
        const lw2 = Math.max(10, Math.min(190, p1.w * sc));
        const lh = lw2 * 0.72;
        if (lx < -120 || lx > width + 120 || p1.y < 0 || p1.y > height + 40) continue;
        ctx.fillStyle = shade(rockG, 1.02);
        ctx.fillRect(lx - lw2 / 2, p1.y - lh * 0.62, lw2, lh * 0.31);
        ctx.fillStyle = shade(rockG, 0.85);
        ctx.fillRect(lx - lw2 / 2, p1.y - lh * 0.31, lw2, lh * 0.31);
        ctx.fillStyle = '#3a2e22';
        quad(ctx,
          lx - lw2 * 0.58, p1.y - lh * 0.62, lx + lw2 * 0.58, p1.y - lh * 0.62,
          lx + lw2 * 0.34, p1.y - lh, lx - lw2 * 0.34, p1.y - lh);
        if (lw2 >= 24) {
          ctx.fillStyle = '#ffd9a0';
          ctx.fillRect(lx - lw2 * 0.28, p1.y - lh * 0.44, lw2 * 0.13, lh * 0.16);
          ctx.fillRect(lx + lw2 * 0.14, p1.y - lh * 0.44, lw2 * 0.13, lh * 0.16);
        }
      }
    }
    // (No gantry at corner starts: on a folded ribbon it floated over the
    // mountains as a billboard — corners announce from the roadside.)
    // Start gantry over the lap line (segment 0): descent name on the cloth,
    // light pods printing the race's real light state. Cover view: only the
    // first occurrence (the folded second projects as a slab across the sky).
    if (segIdx === 0 && n > 0 && p2.w >= 60 && p2.w <= 700 && !(portalNear && portalN < n)
      && !(view && view.cover && n > 64)) {
      const postL = p2.x - p2.w * 1.03;
      const postR = p2.x + p2.w * 1.03;
      if (postL >= 4 && postR <= width - 4) {
        const beamH = Math.min(p2.w * 0.58, 300);
        const postTop = p2.y - beamH;
        const postW = Math.max(3, p2.w * 0.028);
        const beamT = Math.max(6, p2.w * 0.05);
        ctx.fillStyle = '#2c2620';
        ctx.fillRect(postL - postW / 2, postTop, postW, beamH);
        ctx.fillRect(postR - postW / 2, postTop, postW, beamH);
        ctx.fillRect(postL, postTop, postR - postL, beamT);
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
                ctx.fillStyle = goState ? 'rgba(87,227,137,0.3)' : 'rgba(227,63,46,0.3)';
                ctx.beginPath();
                ctx.arc(px, cy, podR * 1.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = goState ? '#57e389' : '#e33f2e';
              } else {
                ctx.fillStyle = '#3a3733';
              }
              ctx.beginPath();
              ctx.arc(px, cy, podR * 0.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
    }
    // The start-light pillar beside the grid (segment 3, left
    // verge, mid-grid): a trackside post whose lamps run the
    // sim's real start sequence — reds counting the countdown
    // down, green at GO, dark once the field is away. (The
    // over-road form is the gantry above, with the same state.)
    if (segIdx === 3 && n > 0 && !(fog && n > 30) && !(portalNear && portalN < n)) {
      const fw = Math.min(p1.w, 520);
      const px = p1.x - p1.w * 1.14;
      const ph = fw * 0.42;
      if (px > -40 && px < width + 40 && p1.y > 0 && p1.y < height + 60) {
        ctx.fillStyle = '#2c2620';
        ctx.fillRect(px - Math.max(1.5, fw * 0.012), p1.y - ph, Math.max(3, fw * 0.024), ph);
        const hw2 = Math.max(8, fw * 0.075);
        const hh2 = ph * 0.52;
        ctx.fillStyle = '#14100c';
        ctx.fillRect(px - hw2 / 2, p1.y - ph, hw2, hh2);
        const reds = race.phase === 'countdown' ? Math.min(3, Math.ceil(race.countdown)) : 0;
        const green = race.phase === 'racing' && race.raceTime < 2.5;
        for (let i = 0; i < 4; i++) {
          const cy = p1.y - ph + hh2 * (0.16 + i * 0.225);
          const lit = i < 3 ? i < reds : green;
          ctx.fillStyle = lit ? (i < 3 ? '#e33f2e' : '#57e389') : '#3a3733';
          ctx.beginPath();
          ctx.arc(px, cy, Math.max(1.5, hw2 * 0.30), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    x += dx;
    dx += seg.curve * 0.9;
  }
  // Near masses cropping out of frame (day views): the world continues past
  // the picture — a ridge shoulder left, a big pine right. Drawn last in
  // the road pass, behind every sprite and plate.
  if (day) {
    const rock = rockG;
    // Left shoulder: grass crest over a rock face, horizon to bottom corner.
    const shX = width * 0.225;
    const shY = horizonY + height * 0.028;
    ctx.fillStyle = shade(groundG, 1.18);
    ctx.beginPath();
    ctx.moveTo(0, shY);
    ctx.lineTo(shX, height + 4);
    ctx.lineTo(shX - 22, height + 4);
    ctx.lineTo(0, shY + 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade(rock, 0.95);
    ctx.beginPath();
    ctx.moveTo(0, shY + 20);
    ctx.lineTo(shX - 22, height + 4);
    ctx.lineTo(0, height + 4);
    ctx.closePath();
    ctx.fill();
    // The cover balances the axis with a matching right shoulder; the start
    // frame keeps the single shoulder.
    if (view.cover) {
      ctx.fillStyle = shade(groundG, 1.18);
      ctx.beginPath();
      ctx.moveTo(width, shY);
      ctx.lineTo(width - shX, height + 4);
      ctx.lineTo(width - shX + 22, height + 4);
      ctx.lineTo(width, shY + 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shade(rock, 0.95);
      ctx.beginPath();
      ctx.moveTo(width, shY + 20);
      ctx.lineTo(width - shX + 22, height + 4);
      ctx.lineTo(width, height + 4);
      ctx.closePath();
      ctx.fill();
    }
    // Two small pines on the crest, shrinking with distance.
    for (const t of [0.3, 0.55]) {
      const px = shX * t;
      const py = shY + (height - shY) * t;
      const ph = 58 * (1 - t * 0.35);
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(px - 2, py - ph * 0.18, 4, ph * 0.18);
      ctx.fillStyle = '#3c2a70';
      ctx.beginPath();
      ctx.moveTo(px, py - ph);
      ctx.lineTo(px - ph * 0.34, py - ph * 0.3);
      ctx.lineTo(px + ph * 0.34, py - ph * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px, py - ph * 0.78);
      ctx.lineTo(px - ph * 0.42, py - ph * 0.08);
      ctx.lineTo(px + ph * 0.42, py - ph * 0.08);
      ctx.closePath();
      ctx.fill();
    }
    // Right pines, cropped by the frame edge; plates draw over their feet.
    const pine = (cx, baseY, topY, wBase, fill) => {
      const tiers = 3;
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(cx - wBase * 0.03, baseY - (baseY - topY) * 0.16, wBase * 0.06, (baseY - topY) * 0.16);
      ctx.fillStyle = fill;
      for (let i = 0; i < tiers; i++) {
        const t0 = i / tiers;
        const t1 = (i + 0.92) / tiers;
        const yBot = baseY - (baseY - topY) * t0;
        const yTop = baseY - (baseY - topY) * t1;
        const wTier = wBase * (1 - t0 * 0.55);
        ctx.beginPath();
        ctx.moveTo(cx - wTier / 2, yBot);
        ctx.lineTo(cx, yTop);
        ctx.lineTo(cx + wTier / 2, yBot);
        ctx.closePath();
        ctx.fill();
      }
    };
    pine(width * 0.878, height + 4, height * 0.56, 120, '#3c2a70');
    pine(width * 0.968, height + 4, height * 0.44, 185, '#4a3488');
  }
  // The lift cable: strung between neighbouring pylon tops (8
  // segments apart, or 56 across the lap wrap), with gondola
  // cabins hanging from the two longest spans.
  if (liftTops.length > 1) {
    ctx.strokeStyle = 'rgba(24,12,44,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < liftTops.length; i++) {
      const t = liftTops[i];
      const d = i === 0 ? 0 : Math.abs(t.seg - liftTops[i - 1].seg);
      if (i === 0 || (d !== 8 && d !== 56)) ctx.moveTo(t.x, t.y);
      else ctx.lineTo(t.x, t.y);
    }
    ctx.stroke();
    const spans = [];
    for (let i = 1; i < liftTops.length; i++) {
      const a = liftTops[i - 1];
      const b = liftTops[i];
      const dd = Math.abs(b.seg - a.seg);
      if (dd === 8 || dd === 56) spans.push([a, b, Math.abs(b.x - a.x) + Math.abs(b.y - a.y)]);
    }
    spans.sort((p, q) => q[2] - p[2]);
    for (const [a, b] of spans.slice(0, 2)) {
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2 + Math.abs(b.x - a.x) * 0.04;
      const cw = Math.max(8, Math.abs(b.x - a.x) * 0.16);
      const ch = cw * 0.8;
      ctx.strokeStyle = 'rgba(24,12,44,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy + ch * 0.3);
      ctx.stroke();
      ctx.fillStyle = '#251448';
      ctx.fillRect(cx - cw / 2, cy + ch * 0.3, cw, ch * 0.7);
      ctx.fillStyle = '#ffd9a0';
      ctx.fillRect(cx - cw * 0.3, cy + ch * 0.45, cw * 0.6, ch * 0.25);
    }
  }
  proj.reverse();
  return { cameraZ, cameraX, cameraY, horizonY, proj, baseIndex };
}

// A string hash, so a rig's puffs are the same shapes every render.
function hashStr(s) {
  let n = 7;
  for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0;
  return n;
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

// A gravity rig as a low, wide SPORTS COUPE, rear-dominant: light deck
// over a darker band, a spoiler blade on stands, haunches over arched
// rear wheels, tail lights, exhausts. Marks: livery, number roundel,
// discs glowing with heat. Cues: dust when wide/drifting, smoke when
// the discs cook (>560), a speed plume at pace (drawn first).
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
    ctx.fillStyle = `rgba(255,90,20,${0.22 * glow})`;
    ctx.beginPath();
    ctx.ellipse(0, h * 0.47, w * 0.46, h * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground shadow pooled under the footprint, thrown to the shade side.
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(-w * 0.03, h * 0.48, w * 0.58, h * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speed plume: dust/smoke kicked off the rear tyres, growing with
  // pace (opts.plume 0..1 from real speed; dust-tinted when off-road).
  // Layered puffs trail down and out behind the tyres.
  if (opts.plume > 0.05) {
    const pl = opts.plume;
    const tint = opts.dust ? '216,190,160' : '238,232,244';
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = `rgba(${tint},${0.16 * pl})`;
      ctx.beginPath();
      ctx.ellipse(sgn * w * (0.55 + puff * 0.03), h * 0.44, w * (0.07 + 0.05 * pl), h * (0.05 + 0.04 * pl), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${tint},${0.10 * pl})`;
      ctx.beginPath();
      ctx.ellipse(sgn * w * (0.62 + puff * 0.04), h * 0.52, w * (0.11 + 0.07 * pl), h * (0.06 + 0.05 * pl), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(${tint},${0.07 * pl})`;
    ctx.beginPath();
    ctx.ellipse(0, h * 0.56, w * (0.2 + 0.16 * pl), h * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Smoke off the rear corners while the discs cook (body overlaps feet).
  if (opts.smoke || heat > 560) {
    const sa = 0.13 + 0.13 * Math.min(1, (heat - 420) / 380);
    ctx.fillStyle = `rgba(233,227,219,${sa})`;
    ctx.beginPath();
    ctx.ellipse(-w * (0.52 + puff * 0.03), -h * 0.02, w * 0.045, h * 0.075, 0, 0, Math.PI * 2);
    ctx.ellipse(w * (0.52 + puff * 0.02), -h * 0.02, w * 0.038, h * 0.065, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(233,227,219,${sa * 0.55})`;
    ctx.beginPath();
    ctx.ellipse(-w * (0.56 + puff * 0.04), -h * 0.2, w * 0.06, h * 0.1, 0, 0, Math.PI * 2);
    ctx.ellipse(w * (0.56 + puff * 0.03), -h * 0.16, w * 0.05, h * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Dust kicked up at the tyres (off-road or drifting, from state).
  if (opts.dust) {
    ctx.fillStyle = 'rgba(216,201,170,0.5)';
    ctx.beginPath();
    ctx.ellipse(-w * 0.52, h * 0.48, w * (0.09 + puff * 0.04), h * 0.05, 0, 0, Math.PI * 2);
    ctx.ellipse(w * 0.52, h * 0.48, w * (0.08 + puff * 0.03), h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(216,201,170,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.5, w * 0.17, h * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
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
  // Haunches: lit masses swelling over the rear wheels while the face
  // tapers between them — a coupe's hips, not a slab's corners.
  for (const sgn of [-1, 1]) {
    ctx.fillStyle = shade(main, 1.10);
    ctx.beginPath();
    ctx.ellipse(sgn * w * 0.44, h * 0.13, w * 0.13, h * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The spoiler: a thin blade on two short stands at the deck's rear
  // edge, endplates at its tips — its top edge catches the light.
  face([[-0.30, -0.30], [-0.25, -0.30], [-0.25, -0.385], [-0.30, -0.385]], shade(darkN, 0.55));
  face([[0.25, -0.30], [0.30, -0.30], [0.30, -0.385], [0.25, -0.385]], shade(darkN, 0.55));
  face([[-0.62, -0.42], [0.62, -0.42], [0.60, -0.392], [-0.60, -0.392]], shade(main, 1.45));
  face([[-0.62, -0.42], [0.62, -0.42], [0.62, -0.385], [-0.62, -0.385]], shade(darkN, 0.6));
  face([[-0.62, -0.435], [-0.595, -0.435], [-0.595, -0.33], [-0.62, -0.33]], shade(darkN, 0.5));
  face([[0.595, -0.435], [0.62, -0.435], [0.62, -0.33], [0.595, -0.33]], shade(darkN, 0.5));
  // Pale strip under the blade: light on the face's top edge.
  face([[-0.475, -0.115], [0.475, -0.115], [0.475, -0.095], [-0.475, -0.095]], shade(main, 1.3));
  // Tail lights: red rectangles in dark housings; they flare while braking.
  for (const sgn of [-1, 1]) {
    if (braking) {
      face([[sgn * 0.125, 0.005], [sgn * 0.405, 0.005], [sgn * 0.405, 0.195], [sgn * 0.125, 0.195]], 'rgba(255,64,32,0.3)');
    }
    face([[sgn * 0.14, 0.02], [sgn * 0.39, 0.02], [sgn * 0.39, 0.18], [sgn * 0.14, 0.18]], '#430d08');
    face([[sgn * 0.155, 0.035], [sgn * 0.375, 0.035], [sgn * 0.375, 0.165], [sgn * 0.155, 0.165]], braking ? '#ff7a52' : '#ff4a3c');
    face([[sgn * 0.155, 0.035], [sgn * 0.375, 0.035], [sgn * 0.375, 0.065], [sgn * 0.155, 0.065]], 'rgba(255,190,160,0.8)');
  }
  // Tyres: black masses at the lower corners — the rig sits ON them.
  ctx.fillStyle = '#1b1917';
  ctx.beginPath();
  ctx.ellipse(-w * 0.50, h * 0.27, w * 0.088, h * 0.24, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.50, h * 0.27, w * 0.088, h * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  // Brake discs at the tyre centres, glowing with heat — COASTDOWN's tell.
  ctx.fillStyle = '#3a3733';
  ctx.beginPath();
  ctx.arc(-w * 0.50, h * 0.27, w * 0.030, 0, Math.PI * 2);
  ctx.arc(w * 0.50, h * 0.27, w * 0.030, 0, Math.PI * 2);
  ctx.fill();
  if (glow > 0.05) {
    ctx.fillStyle = `rgba(255,${Math.round(150 - glow * 70)},20,${0.3 + 0.7 * glow})`;
    ctx.beginPath();
    ctx.arc(-w * 0.50, h * 0.27, w * 0.030 * (1 + glow * 0.3), 0, Math.PI * 2);
    ctx.arc(w * 0.50, h * 0.27, w * 0.030 * (1 + glow * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  // A pale sidewall line on each tyre.
  ctx.strokeStyle = 'rgba(240,235,220,0.16)';
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.beginPath();
  ctx.ellipse(-w * 0.50, h * 0.27, w * 0.074, h * 0.205, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.50, h * 0.27, w * 0.074, h * 0.205, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Wheel arches: a dark lip over each tyre — the tyre tucks under it.
  ctx.strokeStyle = 'rgba(16,10,14,0.85)';
  ctx.lineWidth = Math.max(1.5, w * 0.016);
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sgn * w * 0.50, h * 0.27, w * 0.098, h * 0.255, 0, Math.PI, Math.PI * 2);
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
    // Speed plume from real pace: thin wisps at cruise, full plumes
    // near the rig's top speed, dust-tinted when it runs wide.
    const plume = Math.max(0, Math.min(1, (r.speed - 60) / 170))
      * (Math.abs(r.x) > 1 ? 1.25 : 1);
    items.push({ r, dz, screenX, screenY, s, anchored, plume });
  }
  // Anchored rivals stagger by distance in two columns flanking the player's
  // rig: nearest just ahead of the nose, each next higher, smaller, a step
  // toward the centre — a duel or grid never hides under the player's rig.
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
      dust: (r.offRoad || r.drifting) && r.speed > 15,
      // Speed plume from real pace: wisps at cruise, full near top speed.
      plume: Math.max(0, Math.min(1, (r.speed - 60) / 170)) * (r.offRoad || r.drifting ? 1.25 : 1),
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

// Weather, drawn only while the sim's event state carries it
// (the same activeEvent the telegraphs print): mist bands for
// fog, dust streaks for crosswind, low haze for gravel. Pure
// functions of raceTime — deterministic. (No rain event exists
// in the field, so no rain is drawn.)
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
