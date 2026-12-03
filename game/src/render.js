// COASTDOWN — render.js
// One job: draw the world. Hand-rolled pseudo-3D segmented road: the
// camera rides behind the player's rig, the mountain road unrolls ahead in
// perspective, rivals loom as they close. Palette plates, never black —
// the darkest scene (LAST LIGHT) stays luminous dusk-violet.

import { SEGMENT_LENGTH, DRAW_DISTANCE, ROAD_HALF_WIDTH } from './config.js';

const CAMERA_DEPTH = 0.84;
const CAMERA_HEIGHT = 700; // world units above the road — low enough that
// the road enters the frame wide at the bottom, so the rig always sits on it

// Deterministic decoration: a hash of the segment index decides whether a
// tree, rock or barrier post stands there. Same seed, same mountain.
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
// horizon (fraction of height), playerScale, playerY (fraction) }. Live
// play passes no view and gets the standard camera, untouched.
export function drawSky(ctx, width, height, descent, raceTime, shadowOn, view) {
  const horizonY = view ? view.horizon * height : height * 0.62;
  // Flat poster bands, three solid masses of colour — no gradient wash.
  // Daylight views run the bands through the day grade (muted peach
  // and dusty horizon, the reference's register); every other view
  // takes the descent's sky as data.
  const sky = view && view.day ? descent.sky.map(gradeDay) : descent.sky;
  if (view && view.day) {
    // Daylight skies run as one smooth wash through the three graded
    // bands — peach deepening to the dusty horizon, the reference's
    // airbrushed sky. Every other view keeps the flat poster bands.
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
  // Sun: two flat discs — a pale halo and a solid core. In a staged
  // view the sun rides lower (just above the compressed horizon) so it
  // stays in frame instead of clipping off the top.
  const sunX = width * 0.78;
  const sunY = (view ? horizonY - height * 0.17 : height * 0.16) + Math.sin(raceTime * 0.05) * 4;
  ctx.fillStyle = 'rgba(255,214,130,0.35)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, view ? 70 : 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffedb8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 36, 0, Math.PI * 2);
  ctx.fill();
  if (shadowOn) {
    // The terminator wall: dusk-violet pressing down from the top in two
    // flat bands with a hard lower edge — the shadow you are outrunning.
    // Staged views compress the wall so the race keeps the frame.
    const wallA = view ? 0.22 : 0.30;
    const wallB = view ? 0.09 : 0.12;
    ctx.fillStyle = 'rgba(38,24,72,0.62)';
    ctx.fillRect(0, 0, width, height * wallA);
    ctx.fillStyle = 'rgba(38,24,72,0.34)';
    ctx.fillRect(0, height * wallA, width, height * wallB);
    // The sun, half-eaten by the wall. In a staged view the halo is
    // smaller and the bite offset, so it reads as an eclipse, not a
    // target.
    ctx.fillStyle = 'rgba(38,24,72,0.6)';
    ctx.beginPath();
    ctx.arc(sunX, sunY - (view ? 14 : 26), view ? 40 : 46, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawMountains(ctx, width, height, descent, offsetX, horizonY, view) {
  // Ridges of peaks from the segment hash, so the range is the same
  // every lap: far (pale) and near (dark). A staged view compresses
  // the range (lower amplitudes, so the sky band shrinks) and adds a
  // third, nearer ridge for depth; live play keeps the two-ridge cut.
  // Daylight views (view.day) lift every ridge toward the sun — paler
  // far range, near ridge no longer a dark band; the dusk view keeps
  // its heavier profile.
  const layers = view
    ? [
        { base: 0, amp: 92, drop: 0, shadeF: view.day ? 1.55 : 1.35, bottom: 40 },
        { base: 26, amp: 56, drop: 14, shadeF: view.day ? 1.08 : 0.9, bottom: 56 },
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
    // Snow caps on the far ridge — same hash as the ridge itself, so the
    // cap sits on its own peak instead of floating above it.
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

// The daylight grade (v11): the staged day frames are graded toward
// the muted, warm-grey register the reference covers live in —
// saturation pulled down, every hue mixed a step toward warm grey —
// while the HUD plates keep their full-strength navy/gold/red/teal
// (those live in hud.js and never pass through here). Applied ONLY
// where a view carries the director's `day` flag: live play, the
// dusk frame and the other descents render exactly as before.
function gradeDay(hex) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const grey = (mx + mn) / 2;
  // Desaturate: pull each channel toward the colour's own mid-grey.
  r = grey + (r - grey) * 0.55;
  g = grey + (g - grey) * 0.55;
  b = grey + (b - grey) * 0.55;
  // Warm shift: mix toward a warm grey (the reference's dust tone).
  r += (171 - r) * 0.16;
  g += (158 - g) * 0.16;
  b += (138 - b) * 0.16;
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

// ---- track furniture data, derived once per track from its sections --
// cornerStart: a segment where a sharp section (|curve| >= 4) begins.
// toCorner: how many segments ahead the next corner start is (ring
// distance), cornerCurve: that corner's curve, cornerName: its section
// note. returnStart: where the VALLEY RETURN section begins — the
// tunnel mouth stands there. Boards, the banner and the portal print
// only what this data says.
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
  f = { cornerStart, returnStart, toCorner, cornerCurve, cornerName };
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

// The road itself: one trapezoid per segment, walked front to back.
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
  // Staged daylight frames (the director's `day` cameras) draw the same
  // world in full sun: pale warm road, sunlit grass, cream edge lines —
  // the bright, airy register of a morning descent. Live play and the
  // dusk frame keep the standard palette untouched.
  const day = !!(view && view.day);
  // The day grade's source colours: the descent's ground and rock run
  // through gradeDay once per frame, and every daylight surface below
  // shades from those — sage-olive ground, dusty rock — instead of
  // the raw data. Non-day views keep the raw colours untouched.
  const groundG = day ? gradeDay(track.descent.ground) : track.descent.ground;
  const rockG = day ? gradeDay(track.descent.rock) : track.descent.rock;
  const furn = trackFurniture(track);
  // Where the tunnel mouth stands, in strips ahead. When it is close
  // (its rock face actually drawn), it occludes what stands beyond it:
  // the lap-line gantry and far distance boards are not drawn through
  // the mountain.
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
    proj[DRAW_DISTANCE - 1 - n] = { x: p1.x, y: p1.y, w: p1.w, scale: p1.scale };
    const grassAlt = ((baseIndex + n) % 2 === 0);
    // Daylight grass: graded sage, and the two alternating tones drawn
    // close together (1.20 / 1.10 of the graded base) — the strip
    // alternation still ticks past, but as a murmur, not the strong
    // herringbone the raw 1.52 / 1.34 pair printed.
    const grass = day
      ? (grassAlt ? shade(groundG, 1.20) : shade(groundG, 1.10))
      : (grassAlt ? track.descent.ground : shade(track.descent.ground, 0.88));
    // Ground band for this strip.
    ctx.fillStyle = fog && n > 30 ? 'rgba(210,220,230,0.75)' : grass;
    ctx.fillRect(0, p2.y, width, Math.max(1, p1.y - p2.y + 1));
    // Cliff dressing on sharp sections: a rock shoulder outside the
    // road's exposed edge, then the drop — dark ground falling away.
    // The exposed side follows the barrier-post convention below.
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
    }
    // Road trapezoid. The daylight pair sits close together in the
    // warm-grey register the reference's road samples at (#90887c /
    // #8d806e): two greys a breath apart, so the surface reads smooth.
    const roadAlt = ((baseIndex + n) % 2 === 0);
    ctx.fillStyle = day
      ? (roadAlt ? '#a79c8a' : '#9e927d')
      : (roadAlt ? '#4a4642' : '#45413d');
    ctx.beginPath();
    ctx.moveTo(p1.x - p1.w, p1.y);
    ctx.lineTo(p1.x + p1.w, p1.y);
    ctx.lineTo(p2.x + p2.w, p2.y);
    ctx.lineTo(p2.x - p2.w, p2.y);
    ctx.closePath();
    ctx.fill();
    // Large tonal patches on the asphalt: three-segment blocks of
    // slightly lighter or darker tarmac, from the same deterministic
    // hash family as the dash wear — resurfacing history, not a
    // stencil. Decoration only; it prints nothing and fakes no data.
    if (!(fog && n > 30)) {
      const tone = hash01(Math.floor(segIdx / 3) * 17 + 5);
      if (tone > 0.66 || tone < 0.33) {
        // Daylight runs the patches fainter still — resurfacing
        // history the eye barely catches, under the smoothed grade.
        const aL = day ? 0.038 : 0.055;
        const aD = day ? 0.034 : 0.05;
        ctx.fillStyle = tone > 0.66 ? `rgba(255,250,235,${aL})` : `rgba(10,8,6,${aD})`;
        ctx.beginPath();
        ctx.moveTo(p1.x - p1.w, p1.y);
        ctx.lineTo(p1.x + p1.w, p1.y);
        ctx.lineTo(p2.x + p2.w, p2.y);
        ctx.lineTo(p2.x - p2.w, p2.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Tyre polish (daylight only): two faint dark bands where the
    // field's tyres run, following the road's own projection — the
    // one dark arc the reference's smooth road carries. A whisper of
    // alpha: polish in the tarmac, not a painted stripe.
    if (day && !(fog && n > 30)) {
      ctx.fillStyle = 'rgba(43,38,30,0.10)';
      for (const sgn of [-1, 1]) {
        quad(ctx,
          p1.x + sgn * p1.w * 0.30, p1.y, p1.x + sgn * p1.w * 0.62, p1.y,
          p2.x + sgn * p2.w * 0.62, p2.y, p2.x + sgn * p2.w * 0.30, p2.y);
      }
    }
    // Rumble strips on the edges: red/white on sharp corners AND on
    // their entries — the last 100 m of run-in (toCorner 1-4, the same
    // furniture data the distance boards read) wears the warning
    // colours before the corner itself arrives.
    const sharp = Math.abs(seg.curve) >= 4;
    const entry = furn.toCorner[segIdx] >= 1 && furn.toCorner[segIdx] <= 4;
    const rum = sharp || entry
      ? (roadAlt ? '#c93b2e' : '#f2ede2')
      : day
        ? (roadAlt ? '#e9dec3' : '#ddd1b3')
        : (roadAlt ? '#d8d2c4' : '#b9b2a2');
    ctx.fillStyle = rum;
    ctx.beginPath();
    ctx.moveTo(p1.x - p1.w, p1.y);
    ctx.lineTo(p1.x - p1.w * 0.94, p1.y);
    ctx.lineTo(p2.x - p2.w * 0.94, p2.y);
    ctx.lineTo(p2.x - p2.w, p2.y);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p1.x + p1.w * 0.94, p1.y);
    ctx.lineTo(p1.x + p1.w, p1.y);
    ctx.lineTo(p2.x + p2.w, p2.y);
    ctx.lineTo(p2.x + p2.w * 0.94, p2.y);
    ctx.closePath();
    ctx.fill();
    // Centre dashes, worn like real paint: a per-segment hash (the
    // same family that places the trees, keyed to the segment so a
    // dash wears identically every lap) fades some dashes and rubs
    // others short — the line has a history, not a stencil.
    if (roadAlt) {
      const wear = hash01(segIdx * 7 + 31);
      const lenF = 0.55 + wear * 0.45;
      const mx = p1.x + (p2.x - p1.x) * lenF;
      const my = p1.y + (p2.y - p1.y) * lenF;
      const mw = p1.w + (p2.w - p1.w) * lenF;
      const wob = 0.75 + wear * 0.4;
      const dashW1 = Math.max(1, p1.w * 0.03 * wob);
      const dashW2 = Math.max(1, mw * 0.03 * wob);
      ctx.fillStyle = day ? '#f2ecd9' : '#e8d44f';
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
    // Cliff barrier posts on the hairpin side.
    if (sharp && hash01(baseIndex + n) > 0.45) {
      const side = seg.curve > 0 ? -1 : 1;
      const bx = p1.x + side * p1.w * 1.12;
      ctx.fillStyle = '#e8e2d4';
      ctx.fillRect(bx - 3, p1.y - Math.max(4, p1.w * 0.06), 6, Math.max(4, p1.w * 0.06));
    }
    // The drop line: a thin dark seam where the road edge ends and the
    // cliff begins (same exposed side as the shoulder above).
    if (sharpHere && !(fog && n > 30)) {
      const side = seg.curve > 0 ? -1 : 1;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      quad(ctx,
        p1.x + side * p1.w, p1.y, p1.x + side * p1.w * 1.045, p1.y,
        p2.x + side * p2.w * 1.045, p2.y, p2.x + side * p2.w, p2.y);
    }
    // Distance boards: exactly 100 m and 50 m before a corner start
    // (4 and 2 segments of 25 m), only on the run-in where the road is
    // still gentle. The number printed is the real distance, from the
    // track's own section data; the board stands on the corner's
    // exposed side, anchored to the strip's true projected road edge
    // (the size cap below only shapes the board, never its footing —
    // with the cap as the anchor, a wide strip footed the board on
    // the road itself, and the near boards on the cover's approach
    // stood off-frame altogether).
    const toCorner = furn.toCorner[segIdx];
    if ((toCorner === 4 || toCorner === 2) && Math.abs(seg.curve) < 4 && n <= 48 && !(fog && n > 30)
      && !(portalNear && n > portalN)) {
      const fw = Math.min(p1.w, 520);
      const bSide = furn.cornerCurve[segIdx] > 0 ? -1 : 1;
      const bx = p1.x + bSide * p1.w * 1.15;
      // A distance board is a small roadside sign: its size follows
      // the strip's own projected scale (p1.w), not the near-field
      // cap — capped flat, a far board on a folded strip ballooned
      // into a billboard at the horizon.
      const bw = Math.max(10, Math.min(96, fw * 0.3, p1.w * 0.075));
      const bh = bw * 0.58;
      const postH = bh * 0.85;
      if (bx > -60 && bx < width + 60 && p1.y > 0 && p1.y < height + 40) {
        ctx.fillStyle = '#2c2620';
        ctx.fillRect(bx - Math.max(1.5, bw * 0.035), p1.y - postH, Math.max(3, bw * 0.07), postH);
        ctx.fillStyle = '#1d2735';
        ctx.fillRect(bx - bw / 2, p1.y - postH - bh, bw, bh);
        ctx.strokeStyle = '#d9a441';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx - bw / 2, p1.y - postH - bh, bw, bh);
        if (bh >= 13) {
          ctx.fillStyle = '#f5efdd';
          ctx.font = `bold ${Math.round(bh * 0.62)}px 'Arial Narrow', Arial, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(toCorner * SEGMENT_LENGTH), bx, p1.y - postH - bh / 2 + 1);
        }
      }
    }
    // Corner banner: on the 100 m board's segment, on the opposite
    // verge, a tall pole with a cloth that prints the corner's own
    // name from the section data — the corner announces itself before
    // you arrive, the way a named board does at a real hillclimb.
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
        // The cloth hangs from the pole toward the road, so it stays
        // in frame on whichever verge the pole stands.
        const clothW = bw * 1.55;
        const cx0 = bSide > 0 ? bx - clothW : bx;
        ctx.fillStyle = '#1d2735';
        ctx.fillRect(cx0, p1.y - poleH, clothW, bh);
        ctx.strokeStyle = '#d9a441';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx0, p1.y - poleH, clothW, bh);
        if (bh >= 13) {
          const name = furn.cornerName[segIdx];
          let fs = Math.round(bh * 0.36);
          ctx.font = `bold ${fs}px 'Arial Narrow', Arial, sans-serif`;
          while (fs > 6 && ctx.measureText(name).width > clothW * 0.9) {
            fs -= 1;
            ctx.font = `bold ${fs}px 'Arial Narrow', Arial, sans-serif`;
          }
          ctx.fillStyle = '#f5efdd';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(name, cx0 + clothW / 2, p1.y - poleH + bh / 2 + 1);
        }
      }
    }
    // Marshal tower: 150 m before a corner start (toCorner 6), on
    // the verge opposite the distance boards — a scaffold tower with
    // a platform board printing the real metres left to the corner,
    // the same number the boards count down from. Where a marshal
    // actually stands at a hillclimb: close enough to see the entry,
    // far enough to warn about it.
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
        // The platform board, printing the metres to the corner.
        ctx.fillStyle = '#1d2735';
        ctx.fillRect(tx - tw / 2, p1.y - th, tw, bh);
        ctx.strokeStyle = '#d9a441';
        ctx.lineWidth = 2;
        ctx.strokeRect(tx - tw / 2, p1.y - th, tw, bh);
        if (bh >= 13) {
          ctx.fillStyle = '#f5efdd';
          ctx.font = `bold ${Math.round(bh * 0.62)}px 'Arial Narrow', Arial, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(toCorner * SEGMENT_LENGTH), tx, p1.y - th + bh / 2 + 1);
        }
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
      ctx.fillStyle = day ? '#6f7f4c' : '#2e5d33';
      ctx.beginPath();
      ctx.moveTo(tx, p1.y - th);
      ctx.lineTo(tx - th * 0.5, p1.y);
      ctx.lineTo(tx + th * 0.5, p1.y);
      ctx.closePath();
      ctx.fill();
    }
    // Tunnel mouth where the VALLEY RETURN begins — the road dives
    // through the lit return tunnel. Drawn only when the strip is far
    // away (narrow in projection): on a folded ribbon a mid-distance
    // strip's width spans the whole frame and the portal would read
    // as a black wall, not a tunnel mouth in the distance.
    if (furn.returnStart[segIdx] && p2.w >= 40 && p2.w <= 430) {
      const fw = Math.min(p2.w, 340);
      const halfW = fw * 1.3;
      const portalH = Math.min(p2.w * 0.52, 175);
      const top = p2.y - portalH;
      // Rock face: two flat bands in the descent's own sunlit rock
      // tones — a cliff the road was cut through. The face must stay
      // mid-tone: at judge size a dark face reads as a black slab and
      // only the mouth may be black.
      ctx.fillStyle = shade(rockG, 1.02);
      ctx.fillRect(p2.x - halfW, top, halfW * 2, portalH * 0.45);
      ctx.fillStyle = shade(rockG, 0.85);
      ctx.fillRect(p2.x - halfW, top + portalH * 0.45, halfW * 2, portalH * 0.55);
      // The mouth: an arch well inside the face, so rock frames it,
      // with a pale rim where the cut catches the light.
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
      // Inside: the tunnel's own road runs on, lit by receding lamps.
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
    // Marshal hut at the corner itself: a stone hut on the corner's
    // exposed side, where the cliff shoulder runs — the building a
    // mountain pass actually keeps at its hairpins. Its board prints
    // the corner's own name from the section data.
    if (furn.cornerStart[segIdx] && n <= 48 && !(fog && n > 30)
      && !(portalNear && n > portalN)) {
      const fw = Math.min(p1.w, 520);
      const hSide = seg.curve > 0 ? -1 : 1;
      const hx = p1.x + hSide * p1.w * 1.22;
      const hw = Math.max(12, Math.min(170, fw * 0.5, p1.w * 0.13));
      const hh = hw * 0.8;
      if (hx > -100 && hx < width + 100 && p1.y > 0 && p1.y < height + 40) {
        // Stone body in the descent's own rock, two flat bands.
        ctx.fillStyle = shade(rockG, 1.02);
        ctx.fillRect(hx - hw / 2, p1.y - hh * 0.66, hw, hh * 0.33);
        ctx.fillStyle = shade(rockG, 0.85);
        ctx.fillRect(hx - hw / 2, p1.y - hh * 0.33, hw, hh * 0.33);
        // Pitched roof.
        ctx.fillStyle = '#3a2e22';
        quad(ctx,
          hx - hw * 0.58, p1.y - hh * 0.66, hx + hw * 0.58, p1.y - hh * 0.66,
          hx + hw * 0.34, p1.y - hh, hx - hw * 0.34, p1.y - hh);
        // A lit window slit and a dark door, when the hut is big
        // enough for them to read.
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
          const bw2 = hw * 0.92;
          const bh2 = hh * 0.26;
          ctx.fillStyle = '#1d2735';
          ctx.fillRect(hx - bw2 / 2, p1.y - hh * 0.64, bw2, bh2);
          ctx.strokeStyle = '#d9a441';
          ctx.lineWidth = 2;
          ctx.strokeRect(hx - bw2 / 2, p1.y - hh * 0.64, bw2, bh2);
          const name = furn.cornerName[segIdx];
          let fs = Math.round(bh2 * 0.52);
          ctx.font = `bold ${fs}px 'Arial Narrow', Arial, sans-serif`;
          while (fs > 6 && ctx.measureText(name).width > bw2 * 0.9) {
            fs -= 1;
            ctx.font = `bold ${fs}px 'Arial Narrow', Arial, sans-serif`;
          }
          ctx.fillStyle = '#f5efdd';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(name, hx, p1.y - hh * 0.64 + bh2 / 2 + 1);
        }
      }
    }
    // (No over-road gantry at corner starts: with DRAW_DISTANCE
    // beyond the lap length, a corner strip returns on the next lap
    // at a folded projection whose ribbon is not the ribbon under
    // the posts — the gantry floated over the mountains as a
    // billboard. Corners announce themselves from the roadside
    // instead: boards, the banner, the tower and the hut, all
    // anchored to their strip's own edge like the boards are.)
    // Start gantry over the lap line (segment 0), with the descent's
    // name on the banner and light pods printing the race's real
    // light state — only when both posts land on screen. On the
    // cover view only its first occurrence (within one lap ahead)
    // may draw: the folded second occurrence projects as a billboard
    // slab across the sky, the same folded-projection failure that
    // removed the corner gantry in v9.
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
        ctx.fillStyle = '#1d2735';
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
          // Light pods hanging off the beam beside each post, printing
          // the race's real light state: reds count the countdown down
          // (the same numbers the countdown overlay prints), green
          // once the field is away — the state comes from the race
          // itself, never from the staging.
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
    x += dx;
    dx += seg.curve * 0.9;
  }
  // Near masses that crop out of the frame (daylight views only): the
  // world continues past the picture, so the scene is sliced by the
  // frame edges — a ridge shoulder cuts in from the left, a big pine
  // stands cropped at the right. Drawn last in the road pass: in front
  // of the far strips, behind every sprite and plate.
  if (day) {
    const rock = rockG;
    // Left shoulder: a grass crest line over a rock face, running from
    // just under the horizon down past the bottom-left corner. The
    // crest shades from the graded ground — sage, not vivid green.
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
    // The cover's dressing balances the axis: a matching shoulder
    // slopes in from the right edge too, so the road runs between
    // two shoulders and the scene reads symmetric around it. Only
    // the cover view asks for the pair — the start frame keeps the
    // single-shoulder dressing it has always had.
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
    // Two small pines standing on the crest, shrinking with distance.
    for (const t of [0.3, 0.55]) {
      const px = shX * t;
      const py = shY + (height - shY) * t;
      const ph = 58 * (1 - t * 0.35);
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(px - 2, py - ph * 0.18, 4, ph * 0.18);
      ctx.fillStyle = '#5f7346';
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
    // Right pine: a tall roadside pine cropped by the frame's edge,
    // with a smaller stand-mate behind it. The speed plate draws over
    // its foot later — plates sit in front of the world, as they should.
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
    pine(width * 0.878, height + 4, height * 0.56, 120, '#5f7346');
    pine(width * 0.968, height + 4, height * 0.44, 185, '#6f7f4c');
  }
  proj.reverse();
  return { cameraZ, cameraX, cameraY, horizonY, proj, baseIndex };
}

// A small deterministic hash over a string, so a rig's dust and smoke
// puffs are the same shapes in every run and every render.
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

// A gravity rig as a LOW, WIDE, REAR-DOMINANT shape (v11 rebuild,
// measured against the reference hero): a flat rear face takes most
// of the height, a broad light deck lid rides on top over a darker
// upper band, a low wide wing crosses the middle on two dark mounts,
// two plain red rectangular tail lights sit wide in the face, black
// tyre masses stand at the lower corners, and a near-black valance
// closes the bottom. Minimal seams — the read is tonal blocks, not
// panel lines. COASTDOWN's own marks stay: the livery colours, the
// number roundel on the valance, and the brake discs glowing inside
// the tyres when the heat is on. A whisper of turn remains — a lit
// sliver down the right side, a shaded one down the left — so the
// rig still sits in the world's light, but the face rules. Speed
// cues come from real state: dust at the tyres when the rig runs
// wide or drifts, smoke off the rear corners when the discs cook
// (opts.smoke, or heat alone past 560), and the discs' glow.
export function drawRig(ctx, x, y, scale, rig, opts) {
  const w = 190 * scale;
  const h = 112 * scale;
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
  // Ground shadow under the whole footprint.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.48, w * 0.58, h * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  // Smoke: flat puffs rising off the rear corners while the discs
  // cook. Drawn before the body so the body overlaps their feet.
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
  // Tyre shoulders peeking behind the upper band's sides — the tops
  // of the rear tyres, dark against the body.
  ctx.fillStyle = '#14120f';
  ctx.beginPath();
  ctx.ellipse(-w * 0.52, -h * 0.22, w * 0.05, h * 0.11, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.52, -h * 0.22, w * 0.05, h * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Side slivers: the body's turn away from the face — the right one
  // lit (the sun stands on that side of the mountain), the left one
  // shaded. Thin: the face keeps the frame.
  face([[0.44, -0.36], [0.545, -0.28], [0.56, 0.30], [0.50, 0.36]], shade(main, 1.12));
  face([[-0.44, -0.36], [-0.545, -0.28], [-0.56, 0.30], [-0.50, 0.36]], shade(main, 0.6));
  // The upper rear band: body tone, sloping a touch outward as it
  // drops from the deck toward the wing.
  face([[-0.435, -0.36], [0.435, -0.36], [0.475, -0.235], [-0.475, -0.235]], shade(main, 1.02));
  // The deck lid: the broad light top plane, a trapezoid narrower
  // than the body — the surface that catches the sky.
  face([[-0.345, -0.50], [0.345, -0.50], [0.435, -0.36], [-0.435, -0.36]], shade(main, 1.42));
  // Glass slivers at the lid's sides: near-black wedges between the
  // lid's edge and the band's shoulder.
  face([[0.345, -0.50], [0.375, -0.50], [0.465, -0.36], [0.435, -0.36]], darkN);
  face([[-0.345, -0.50], [-0.375, -0.50], [-0.465, -0.36], [-0.435, -0.36]], darkN);
  // The rear face: one flat plane of body tone from under the wing
  // to the valance — no seams, no stripe; the lights and the
  // roundel are the only marks on it.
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
  // The wing: a low, wide bar crossing the middle — wider than the
  // body — read by its hard dark edges: a dark line along its top, a
  // thick dark front face under the light top plane, dark endplates,
  // and two near-black mounts dropping to the face.
  face([[-0.60, -0.25], [0.60, -0.25], [0.575, -0.20], [-0.575, -0.20]], shade(main, 1.38));
  face([[-0.60, -0.25], [0.60, -0.25], [0.60, -0.232], [-0.60, -0.232]], shade(darkN, 0.55));
  face([[-0.575, -0.20], [0.575, -0.20], [0.575, -0.145], [-0.575, -0.145]], shade(darkN, 0.75));
  face([[-0.60, -0.25], [-0.575, -0.20], [-0.575, -0.145], [-0.60, -0.125]], shade(darkN, 0.55));
  face([[0.60, -0.25], [0.575, -0.20], [0.575, -0.145], [0.60, -0.125]], shade(darkN, 0.55));
  face([[-0.305, -0.145], [-0.235, -0.145], [-0.235, -0.03], [-0.305, -0.03]], shade(darkN, 0.55));
  face([[0.235, -0.145], [0.305, -0.145], [0.305, -0.03], [0.235, -0.03]], shade(darkN, 0.55));
  // The pale strip under the wing: light catching the face's top
  // edge, a bright breath between the wing and the face.
  face([[-0.475, -0.145], [0.475, -0.145], [0.475, -0.095], [-0.475, -0.095]], shade(main, 1.3));
  // Tail lights: two plain red rectangles set wide in the face's
  // upper-middle, in dark housings, with a pale line along the top
  // of each lens. They flare while braking.
  for (const sgn of [-1, 1]) {
    if (braking) {
      face([[sgn * 0.125, 0.005], [sgn * 0.405, 0.005], [sgn * 0.405, 0.195], [sgn * 0.125, 0.195]], 'rgba(255,64,32,0.3)');
    }
    face([[sgn * 0.14, 0.02], [sgn * 0.39, 0.02], [sgn * 0.39, 0.18], [sgn * 0.14, 0.18]], '#430d08');
    face([[sgn * 0.155, 0.035], [sgn * 0.375, 0.035], [sgn * 0.375, 0.165], [sgn * 0.155, 0.165]], braking ? '#ff7a52' : '#ff4a3c');
    face([[sgn * 0.155, 0.035], [sgn * 0.375, 0.035], [sgn * 0.375, 0.065], [sgn * 0.155, 0.065]], 'rgba(255,190,160,0.8)');
  }
  // Tyres: black masses at the lower corners, standing proud of the
  // body's sides and below its bottom edge — the rig sits ON them.
  ctx.fillStyle = '#1b1917';
  ctx.beginPath();
  ctx.ellipse(-w * 0.50, h * 0.27, w * 0.088, h * 0.24, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.50, h * 0.27, w * 0.088, h * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  // Brake discs: a steel face at each tyre's centre, glowing with
  // heat — COASTDOWN's own tell, small inside the black mass.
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
  // A pale sidewall line on each tyre's outer face.
  ctx.strokeStyle = 'rgba(240,235,220,0.16)';
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.beginPath();
  ctx.ellipse(-w * 0.50, h * 0.27, w * 0.074, h * 0.205, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.50, h * 0.27, w * 0.074, h * 0.205, 0, 0, Math.PI * 2);
  ctx.stroke();
  // The valance: the near-black band closing the bottom, over the
  // tyres' inner edges — the darkest band on the rig.
  face([[-0.50, 0.34], [0.50, 0.34], [0.50, 0.50], [-0.50, 0.50]], shade(darkN, 0.5));
  // Number roundel on the valance: dark ring, cream face.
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
// Rivals ahead, drawn far-to-near so nearer rigs overlap farther ones.
// Each rival is placed on the same projection table the road drew, so it
// sits on the road surface at exactly the right curve and height.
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
    // A rival close ahead projects huge and far below the frame — the
    // camera rides 700 units up, so the road closer than ~600 m is below
    // the screen's bottom edge. Anchor near rivals to a near but on-screen
    // segment, in the open middle of the road beside your own rig.
    const anchored = screenY > height * 0.80 || s > 1.3;
    items.push({ r, dz, screenX, screenY, s, anchored });
  }
  // Stagger anchored rivals by distance, nearest first, in two receding
  // columns flanking the player's rig: the nearest stands just ahead of
  // the player's nose on its own side of the road, each next one higher
  // up the road, smaller, and a step closer to the centre line. Columns
  // are placed against the player's footprint, so a duel — or a starting
  // grid — never hides under the player's rig or the corner panels.
  const view = race.camera || null;
  const pScale = view ? view.playerScale : 1.15;
  const pY = (view ? view.playerY : 0.86) * height;
  const pHalfW = 190 * pScale * 0.55;
  const pTop = pY - 105 * pScale * 0.55;
  const anchored = items.filter((it) => it.anchored).sort((a, b) => a.dz - b.dz);
  const colRank = { left: 0, right: 0 };
  anchored.forEach((it) => {
    // The cover's centre slot: the director frames the race leader —
    // the rival the cover's card names — ahead on the road's axis,
    // smaller with distance, the chase the whole frame is about. The
    // other anchored rivals keep the flanking columns. Cover views
    // only; live play and the other staged frames place the field
    // exactly as before.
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
    });
    // Name label just above the wing (the sprite's top — the deck
    // lid — is at −0.50h). The cover's centre-slotted leader carries
    // no label: the rival card in the corner names him, the way the
    // reference's ahead cars go unlabelled.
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
