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
  const sky = descent.sky;
  ctx.fillStyle = sky[0];
  ctx.fillRect(0, 0, width, horizonY * 0.45);
  ctx.fillStyle = sky[1];
  ctx.fillRect(0, horizonY * 0.45, width, horizonY * 0.32);
  ctx.fillStyle = sky[2];
  ctx.fillRect(0, horizonY * 0.77, width, horizonY * 0.23 + 2);
  // Sun: two flat discs — a pale halo and a solid core.
  const sunX = width * 0.78;
  const sunY = (view ? horizonY - height * 0.30 : height * 0.16) + Math.sin(raceTime * 0.05) * 4;
  ctx.fillStyle = 'rgba(255,214,130,0.35)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffedb8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 36, 0, Math.PI * 2);
  ctx.fill();
  if (shadowOn) {
    // The terminator wall: dusk-violet pressing down from the top in two
    // flat bands with a hard lower edge — the shadow you are outrunning.
    ctx.fillStyle = 'rgba(38,24,72,0.62)';
    ctx.fillRect(0, 0, width, height * 0.30);
    ctx.fillStyle = 'rgba(38,24,72,0.34)';
    ctx.fillRect(0, height * 0.30, width, height * 0.12);
    // The sun, half-eaten by the wall.
    ctx.fillStyle = 'rgba(38,24,72,0.6)';
    ctx.beginPath();
    ctx.arc(sunX, sunY - 26, 46, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawMountains(ctx, width, height, descent, offsetX, horizonY) {
  // Two ridges: far (pale) and near (dark). Peaks from the segment hash,
  // so the range is the same every lap.
  for (let layer = 0; layer < 2; layer++) {
    const base = horizonY + layer * 26;
    const amp = layer === 0 ? 120 : 70;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 40);
    const step = 46;
    for (let x = 0; x <= width + step; x += step) {
      const h = hash01(Math.floor((x + offsetX * (layer + 1) * 0.35) / step) + layer * 977);
      ctx.lineTo(x, base - h * amp - layer * 14);
    }
    ctx.lineTo(width, horizonY + 40);
    ctx.closePath();
    ctx.fillStyle = layer === 0 ? shade(descent.rock, 1.35) : shade(descent.rock, 0.9);
    ctx.fill();
    // Snow caps on the far ridge — same hash as the ridge itself, so the
    // cap sits on its own peak instead of floating above it.
    if (layer === 0) {
      ctx.fillStyle = 'rgba(255,250,240,0.85)';
      for (let x = 0; x <= width; x += 46) {
        const h = hash01(Math.floor((x + offsetX * 0.35) / 46) + layer * 977);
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
  const proj = []; // one screen projection per drawn segment, for sprites

  // Ground strips, back to front.
  for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
    const seg = segs[(baseIndex + n) % segs.length];
    const segZ1 = playerZ + n * SEGMENT_LENGTH - (playerZ % SEGMENT_LENGTH);
    const segZ2 = segZ1 + SEGMENT_LENGTH;
    const y1 = seg.y;
    const y2 = segs[(baseIndex + n + 1) % segs.length].y;
    const p1 = project({ x: x, y: y1, z: segZ1 }, cameraZ, cameraX, cameraY, width, height, horizonY);
    const p2 = project({ x: x + dx * 2, y: y2, z: segZ2 }, cameraZ, cameraX, cameraY, width, height, horizonY);
    proj[DRAW_DISTANCE - 1 - n] = { x: p1.x, y: p1.y, w: p1.w, scale: p1.scale };
    const grassAlt = ((baseIndex + n) % 2 === 0);
    const grass = grassAlt ? track.descent.ground : shade(track.descent.ground, 0.88);
    // Ground band for this strip.
    ctx.fillStyle = fog && n > 30 ? 'rgba(210,220,230,0.75)' : grass;
    ctx.fillRect(0, p2.y, width, Math.max(1, p1.y - p2.y + 1));
    // Road trapezoid.
    const roadAlt = ((baseIndex + n) % 2 === 0);
    ctx.fillStyle = roadAlt ? '#4a4642' : '#45413d';
    ctx.beginPath();
    ctx.moveTo(p1.x - p1.w, p1.y);
    ctx.lineTo(p1.x + p1.w, p1.y);
    ctx.lineTo(p2.x + p2.w, p2.y);
    ctx.lineTo(p2.x - p2.w, p2.y);
    ctx.closePath();
    ctx.fill();
    // Rumble strips on the edges (red/white on sharp corners).
    const sharp = Math.abs(seg.curve) >= 4;
    const rum = sharp ? (roadAlt ? '#c93b2e' : '#f2ede2') : (roadAlt ? '#d8d2c4' : '#b9b2a2');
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
    // Centre dashes.
    if (roadAlt) {
      ctx.fillStyle = '#e8d44f';
      const dashW = Math.max(1, p1.w * 0.03);
      ctx.beginPath();
      ctx.moveTo(p1.x - dashW, p1.y);
      ctx.lineTo(p1.x + dashW, p1.y);
      ctx.lineTo(p2.x + dashW, p2.y);
      ctx.lineTo(p2.x - dashW, p2.y);
      ctx.closePath();
      ctx.fill();
    }
    // Cliff barrier posts on the hairpin side.
    if (sharp && hash01(baseIndex + n) > 0.45) {
      const side = seg.curve > 0 ? -1 : 1;
      const bx = p1.x + side * p1.w * 1.12;
      ctx.fillStyle = '#e8e2d4';
      ctx.fillRect(bx - 3, p1.y - Math.max(4, p1.w * 0.06), 6, Math.max(4, p1.w * 0.06));
    }
    // Roadside trees on gentle stretches.
    if (Math.abs(seg.curve) < 2 && hash01(baseIndex + n + 5000) > 0.72) {
      const side = hash01(baseIndex + n + 9000) > 0.5 ? -1 : 1;
      const tx = p1.x + side * p1.w * (1.5 + hash01(baseIndex + n) * 0.8);
      const th = Math.max(3, p1.w * 0.35);
      ctx.fillStyle = '#2e5d33';
      ctx.beginPath();
      ctx.moveTo(tx, p1.y - th);
      ctx.lineTo(tx - th * 0.5, p1.y);
      ctx.lineTo(tx + th * 0.5, p1.y);
      ctx.closePath();
      ctx.fill();
    }
    x += dx;
    dx += seg.curve * 0.9;
  }
  proj.reverse();
  return { cameraZ, cameraX, cameraY, horizonY, proj, baseIndex };
}

// A gravity rig from behind, three-quarter shade: a bold flat wedge in
// two tones — bright deck, dark diffuser — with a canopy humped to the
// left, the right flank in shade, a full-width tail-light bar, spoiler
// endplates, glowing brake discs and the number plate.
export function drawRig(ctx, x, y, scale, rig, opts) {
  const w = 190 * scale;
  const h = 105 * scale;
  const heat = opts.heat || 0;
  const braking = !!opts.braking;
  const main = rig.color || '#c94f3d';
  const dark = rig.dark || '#333';
  ctx.save();
  ctx.translate(x, y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.42, w * 0.52, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Diffuser: the dark lower mass the body sits on.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-w * 0.52, h * 0.4);
  ctx.lineTo(-w * 0.46, h * 0.05);
  ctx.lineTo(w * 0.46, h * 0.05);
  ctx.lineTo(w * 0.52, h * 0.4);
  ctx.closePath();
  ctx.fill();
  // Body: low wedge in the livery colour.
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, h * 0.38);
  ctx.lineTo(-w * 0.42, -h * 0.18);
  ctx.lineTo(-w * 0.3, -h * 0.42);
  ctx.lineTo(w * 0.3, -h * 0.42);
  ctx.lineTo(w * 0.42, -h * 0.18);
  ctx.lineTo(w * 0.5, h * 0.38);
  ctx.closePath();
  ctx.fill();
  // Right flank in shade — the three-quarter cue: one flat darker mass
  // over the body's right third, following the wedge.
  ctx.fillStyle = 'rgba(20,12,8,0.28)';
  ctx.beginPath();
  ctx.moveTo(w * 0.08, -h * 0.42);
  ctx.lineTo(w * 0.3, -h * 0.42);
  ctx.lineTo(w * 0.42, -h * 0.18);
  ctx.lineTo(w * 0.5, h * 0.38);
  ctx.lineTo(w * 0.16, h * 0.38);
  ctx.closePath();
  ctx.fill();
  // Canopy: a dark hump offset left of centre, pale rim light on its
  // left edge — the driver sits here, the car turns away to the right.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-w * 0.30, -h * 0.40);
  ctx.lineTo(-w * 0.24, -h * 0.58);
  ctx.lineTo(w * 0.02, -h * 0.58);
  ctx.lineTo(w * 0.10, -h * 0.40);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,246,220,0.75)';
  ctx.fillRect(-w * 0.245, -h * 0.575, w * 0.035, h * 0.16);
  // Rear wing with endplates.
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.48, -h * 0.52, w * 0.96, h * 0.12);
  ctx.fillRect(-w * 0.44, -h * 0.42, w * 0.08, h * 0.14);
  ctx.fillRect(w * 0.36, -h * 0.42, w * 0.08, h * 0.14);
  ctx.fillRect(-w * 0.50, -h * 0.60, w * 0.045, h * 0.24);
  ctx.fillRect(w * 0.455, -h * 0.60, w * 0.045, h * 0.24);
  // Livery stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-w * 0.06, -h * 0.42, w * 0.12, h * 0.8);
  // Tail-light bar: two bright blocks on a dark-red strip — the lights
  // every chase view reads first.
  ctx.fillStyle = '#5e130d';
  ctx.fillRect(-w * 0.44, -h * 0.13, w * 0.88, h * 0.13);
  ctx.fillStyle = '#ff4a3c';
  ctx.fillRect(-w * 0.42, -h * 0.115, w * 0.24, h * 0.10);
  ctx.fillRect(w * 0.18, -h * 0.115, w * 0.24, h * 0.10);
  ctx.fillStyle = '#ff9a80';
  ctx.fillRect(-w * 0.42, -h * 0.115, w * 0.24, h * 0.035);
  ctx.fillRect(w * 0.18, -h * 0.115, w * 0.24, h * 0.035);
  // Brake discs: glow orange-red with heat, brighter while braking.
  const glow = Math.max(0, (heat - 300) / 500) + (braking ? 0.35 : 0);
  if (glow > 0.05) {
    const gc = `rgba(255,${Math.round(140 - glow * 60)},20,${Math.min(1, glow)})`;
    ctx.fillStyle = gc;
    ctx.beginPath();
    ctx.arc(-w * 0.3, h * 0.18, w * 0.09 * (1 + glow * 0.4), 0, Math.PI * 2);
    ctx.arc(w * 0.3, h * 0.18, w * 0.09 * (1 + glow * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#1c1a18';
  ctx.fillRect(-w * 0.52, h * 0.1, w * 0.14, h * 0.3);
  ctx.fillRect(w * 0.38, h * 0.1, w * 0.14, h * 0.3);
  // Number plate.
  ctx.fillStyle = '#f5efdd';
  ctx.fillRect(-w * 0.16, -h * 0.05, w * 0.32, h * 0.22);
  ctx.fillStyle = '#1c1a18';
  ctx.font = `bold ${Math.max(8, h * 0.2)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.number || '1', 0, h * 0.06);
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
    });
    // Name label above the rival (label budget: rivals carry names).
    const label = r.name || (r.def && r.def.name) || 'RIVAL';
    ctx.font = `bold ${Math.max(10, Math.round(15 * s))}px Arial, sans-serif`;
    const tw = ctx.measureText(label).width;
    const labelY = screenY - 105 * s - 26;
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
