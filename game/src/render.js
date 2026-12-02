// render.js — the hand-rolled pseudo-3D road renderer and every screen.
// No engine, no library: canvas polygons, projected segment by segment.
import { CANVAS_H, CANVAS_W, SEG_LEN } from './config.js';
import { segmentAt } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_GARAGE = 'garage';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';
export const SCREEN_CHAMPION = 'champion';

const DRAW_DIST = 160;
const ROAD_W = 2200;
const CAM_DEPTH = 0.84;

/** Project a world point into screen space. */
function project(p, camX, camY, camZ, width, height) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = (p.world.y || 0) - camY;
  p.camera.z = (p.world.z || 0) - camZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * height / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * width / 2);
  return p;
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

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
  ctx.globalAlpha = alpha === undefined ? 0.88 : alpha;
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
}

/** Draw one gravity rig from behind, at screen (x, y) with width w. Silhouette
 *  differs per shape; brake discs glow orange when `heat` is high. */
export function drawRig(ctx, x, y, w, shape, color, accent, heat, braking) {
  const h = w * 0.52;
  const glow = heat > 300 ? Math.min(1, (heat - 300) / 300) : 0;
  ctx.save();
  ctx.translate(x, y);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, h * 0.12, w * 0.48, h * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  // body by shape
  ctx.fillStyle = color;
  ctx.strokeStyle = '#14100c';
  ctx.lineWidth = Math.max(2, w * 0.02);
  ctx.beginPath();
  if (shape === 'luge') { ctx.moveTo(-w * 0.42, h * 0.08); ctx.lineTo(-w * 0.30, -h * 0.42); ctx.lineTo(w * 0.30, -h * 0.42); ctx.lineTo(w * 0.42, h * 0.08); }
  else if (shape === 'dart') { ctx.moveTo(-w * 0.46, h * 0.10); ctx.lineTo(-w * 0.18, -h * 0.50); ctx.lineTo(w * 0.18, -h * 0.50); ctx.lineTo(w * 0.46, h * 0.10); }
  else if (shape === 'anvil') { ctx.moveTo(-w * 0.48, h * 0.10); ctx.lineTo(-w * 0.44, -h * 0.30); ctx.lineTo(-w * 0.20, -h * 0.38); ctx.lineTo(w * 0.20, -h * 0.38); ctx.lineTo(w * 0.44, -h * 0.30); ctx.lineTo(w * 0.48, h * 0.10); }
  else { ctx.moveTo(-w * 0.46, h * 0.10); ctx.lineTo(-w * 0.36, -h * 0.40); ctx.lineTo(w * 0.36, -h * 0.40); ctx.lineTo(w * 0.46, h * 0.10); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // cockpit / driver
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.ellipse(0, -h * 0.30, w * 0.13, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  // rear wing
  ctx.fillStyle = accent;
  ctx.fillRect(-w * 0.48, -h * 0.46, w * 0.96, h * 0.07);
  // wheels
  ctx.fillStyle = '#14100c';
  ctx.fillRect(-w * 0.50, -h * 0.02, w * 0.10, h * 0.16);
  ctx.fillRect(w * 0.40, -h * 0.02, w * 0.10, h * 0.16);
  // brake discs: glow orange with heat, flare when braking
  const discR = w * 0.055 + glow * w * 0.03 + (braking ? w * 0.02 : 0);
  for (const sx of [-0.45, 0.45]) {
    ctx.beginPath(); ctx.arc(sx * w, h * 0.06, discR, 0, Math.PI * 2);
    ctx.fillStyle = glow > 0.05 ? `rgba(255,${Math.round(120 - glow * 60)},20,${0.5 + glow * 0.5})` : '#5a5a60';
    ctx.fill();
  }
  ctx.restore();
}

/** Roadside dressing: tree, rock, sign, flag, goat — drawn as flat bright shapes. */
function drawSprite(ctx, kind, x, y, scale, color) {
  const s = scale;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'tree') {
    ctx.fillStyle = '#2e6a2e'; ctx.beginPath(); ctx.moveTo(0, -46 * s); ctx.lineTo(-16 * s, -8 * s); ctx.lineTo(16 * s, -8 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a8a3a'; ctx.beginPath(); ctx.moveTo(0, -62 * s); ctx.lineTo(-12 * s, -28 * s); ctx.lineTo(12 * s, -28 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-3 * s, -10 * s, 6 * s, 10 * s);
  } else if (kind === 'rock') {
    ctx.fillStyle = '#8a8a92'; ctx.beginPath(); ctx.moveTo(-16 * s, 0); ctx.lineTo(-10 * s, -18 * s); ctx.lineTo(6 * s, -20 * s); ctx.lineTo(16 * s, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8a8b0'; ctx.beginPath(); ctx.moveTo(-10 * s, -18 * s); ctx.lineTo(6 * s, -20 * s); ctx.lineTo(2 * s, -6 * s); ctx.closePath(); ctx.fill();
  } else if (kind === 'sign') {
    ctx.fillStyle = '#5a4a3a'; ctx.fillRect(-2 * s, -30 * s, 4 * s, 30 * s);
    ctx.fillStyle = '#ffd94a'; ctx.fillRect(-18 * s, -52 * s, 36 * s, 22 * s);
    ctx.fillStyle = '#14100c'; ctx.font = `900 ${13 * s}px Arial`; ctx.textAlign = 'center'; ctx.fillText('!', 0, -50 * s);
  } else if (kind === 'flag') {
    ctx.fillStyle = '#5a4a3a'; ctx.fillRect(-2 * s, -44 * s, 4 * s, 44 * s);
    ctx.fillStyle = '#ff5a2e'; ctx.beginPath(); ctx.moveTo(0, -44 * s); ctx.lineTo(26 * s, -34 * s); ctx.lineTo(0, -24 * s); ctx.closePath(); ctx.fill();
  } else if (kind === 'goat') {
    ctx.fillStyle = '#f2efe6'; ctx.fillRect(-16 * s, -22 * s, 32 * s, 16 * s);
    ctx.fillRect(10 * s, -32 * s, 12 * s, 12 * s);
    ctx.fillStyle = '#14100c'; ctx.fillRect(-14 * s, -6 * s, 4 * s, 6 * s); ctx.fillRect(10 * s, -6 * s, 4 * s, 6 * s);
  }
  ctx.restore();
}

/** The race renderer: sky, hills, road, rivals, player rig, particles, shadow wall. */
export function drawRace(ctx, race, opts) {
  const W = CANVAS_W, H = CANVAS_H;
  const track = race.track;
  const def = track.def;
  const p = race.player;
  const fog = race.fogUntil > race.time;
  const glare = race.glareUntil > race.time;
  // Sky: palette plate (dusk for LAST LIGHT / shadow final, luminous never black).
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.55);
  if (def.dusk || race.roundDef.shadow) { sky.addColorStop(0, '#3a2a5e'); sky.addColorStop(0.6, '#ff9e5e'); sky.addColorStop(1, '#ffd9a0'); }
  else { sky.addColorStop(0, def.sky[0]); sky.addColorStop(1, def.sky[1]); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H * 0.62);
  // Sun (low-sun glare event whites it out).
  const sunX = W * 0.78, sunY = H * 0.16;
  ctx.fillStyle = glare ? 'rgba(255,255,220,0.95)' : '#fff3b0';
  ctx.beginPath(); ctx.arc(sunX, sunY, glare ? 90 : 46, 0, Math.PI * 2); ctx.fill();
  // Far hills.
  ctx.fillStyle = def.far;
  ctx.beginPath(); ctx.moveTo(0, H * 0.42);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, H * 0.42 - Math.sin(x * 0.008 + race.seed) * 46 - 20);
  ctx.lineTo(W, H * 0.62); ctx.lineTo(0, H * 0.62); ctx.closePath(); ctx.fill();
  // Ground.
  ctx.fillStyle = fog ? '#9ab09a' : def.ground;
  ctx.fillRect(0, H * 0.55, W, H * 0.45);

  // ---- road projection ----
  // The grid sits before the start line (negative z): normalise into loop coordinates.
  const pz = ((p.z % track.total) + track.total) % track.total;
  const baseSeg = segmentAt(track, pz);
  const basePct = (pz % 200) / 200;
  const playerSeg = baseSeg;
  const camY = playerSeg.y + 1050;
  let x = 0, dx = -(baseSeg.curve * basePct);
  const segs = [];
  for (let n = 0; n < DRAW_DIST; n += 1) {
    const seg = track.segments[(baseSeg.index + n) % track.count];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = fog;
    seg.clip = 0;
    const p1 = { world: { x: 0, y: seg.y, z: seg.index * 200 }, camera: {}, screen: {} };
    const p2 = { world: { x: 0, y: track.segments[(seg.index + 1) % track.count].y, z: (seg.index + 1) * 200 }, camera: {}, screen: {} };
    const camZ = pz - (seg.looped ? track.total : 0);
    project(p1, p.x * ROAD_W - x, camY, camZ, W, H);
    project(p2, p.x * ROAD_W - x - dx, camY, camZ, W, H);
    x += dx; dx += seg.curve;
    seg.p1 = p1; seg.p2 = p2;
    if (p1.camera.z <= CAM_DEPTH || p2.screen.y >= p1.screen.y || p2.screen.y >= H) continue;
    segs.push(seg);
  }
  // Draw far to near.
  for (let i = segs.length - 1; i >= 0; i -= 1) {
    const seg = segs[i];
    const grass = (Math.floor(seg.index / 3) % 2 === 0) ? def.ground : def.hill;
    const road = (Math.floor(seg.index / 3) % 2 === 0) ? '#4a4a52' : '#43434b';
    const edge = (Math.floor(seg.index / 3) % 2 === 0) ? '#e8e8e8' : '#ff5a2e';
    const p1 = seg.p1, p2 = seg.p2;
    // grass strip
    poly(ctx, 0, p1.screen.y, W, p1.screen.y, W, p2.screen.y, 0, p2.screen.y, grass);
    // road
    poly(ctx, p1.screen.x - p1.screen.w, p1.screen.y, p1.screen.x + p1.screen.w, p1.screen.y,
      p2.screen.x + p2.screen.w, p2.screen.y, p2.screen.x - p2.screen.w, p2.screen.y, road);
    // edges + centre line
    const e1 = Math.max(2, p1.screen.w * 0.03), e2 = Math.max(2, p2.screen.w * 0.03);
    poly(ctx, p1.screen.x - p1.screen.w, p1.screen.y, p1.screen.x - p1.screen.w + e1, p1.screen.y,
      p2.screen.x - p2.screen.w + e2, p2.screen.y, p2.screen.x - p2.screen.w, p2.screen.y, edge);
    poly(ctx, p1.screen.x + p1.screen.w - e1, p1.screen.y, p1.screen.x + p1.screen.w, p1.screen.y,
      p2.screen.x + p2.screen.w, p2.screen.y, p2.screen.x + p2.screen.w - e2, p2.screen.y, edge);
    if (Math.floor(seg.index / 6) % 2 === 0) {
      const c = p1.screen.w * 0.012;
      poly(ctx, p1.screen.x - c, p1.screen.y, p1.screen.x + c, p1.screen.y,
        p2.screen.x + c, p2.screen.y, p2.screen.x - c, p2.screen.y, '#ffd94a');
    }
    // start/finish chequered line
    if (seg.index === 0) {
      for (let c = -8; c < 8; c += 1) {
        const cw = p1.screen.w / 8;
        ctx.fillStyle = (c % 2 === 0) ? '#14100c' : '#ffffff';
        ctx.fillRect(p1.screen.x + c * cw, p1.screen.y - 4, cw, 8);
      }
    }
    // corner name painted on the road at the signature corner (small, stroked)
    if (seg.corner) {
      ctx.save();
      ctx.font = `900 ${Math.max(12, p1.screen.w * 0.045)}px "Arial Black", Arial`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,16,12,0.8)';
      ctx.strokeText(seg.corner, p1.screen.x, p1.screen.y - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(seg.corner, p1.screen.x, p1.screen.y - 8);
      ctx.restore();
    }
    // roadside sprites (max 3 world labels rule lives in HUD; sprites are scenery)
    for (const sp of seg.sprites) {
      const scale = p1.screen.scale * 900;
      if (scale < 0.15) continue;
      const sx = p1.screen.x + p1.screen.scale * sp.off * ROAD_W * W / 2 * (sp.side);
      drawSprite(ctx, sp.kind, sx, p1.screen.y, Math.max(0.2, scale * 0.9));
    }
    // obstacles (goats / rocks) on the road
    for (const o of [...race.goats, ...race.rocks]) {
      const dz = o.z - (seg.index * 200);
      if (dz >= 0 && dz < 200) {
        const sx = p1.screen.x + p1.screen.scale * o.x * ROAD_W * W / 2;
        drawSprite(ctx, o.kind, sx, p1.screen.y, Math.max(0.25, p1.screen.scale * 900));
      }
    }
  }
  // ---- rivals: projected onto the road itself (far to near) ----
  const rivalsAhead = race.rivals
    .map((r) => ({ r, dz: (r.driver.z + (r.driver.lap - 1) * track.total) - (p.z + (p.lap - 1) * track.total) }))
    .filter((o) => o.dz > 100 && o.dz < DRAW_DIST * SEG_LEN - 400)
    .sort((a, b) => b.dz - a.dz);
  let labelled = false;
  for (const { r, dz } of rivalsAhead) {
    const segIdx = Math.floor((pz + dz) / SEG_LEN);
    const seg = track.segments[((segIdx % track.count) + track.count) % track.count];
    if (!seg.p1 || seg.p1.screen.w < 4) continue;
    const sx = seg.p1.screen.x + r.driver.x * seg.p1.screen.w * 0.75;
    const w = Math.min(420, Math.max(28, seg.p1.screen.w * 0.28));
    const sy = seg.p1.screen.y;
    drawRig(ctx, sx, sy - w * 0.08, w, r.rig.shape, r.color, '#ffffff', r.driver.heat, false);
    // Label budget: only the nearest rival ahead gets a name + trait (addendum item 5).
    if (!labelled && dz > 0 && w > 150) {
      labelled = true;
      text(ctx, r.name, sx, sy - w * 0.52, 15, '#ffffff', 'center');
      text(ctx, r.trait, sx, sy - w * 0.52 + 18, 11, '#ffd94a', 'center');
    }
  }
  // ---- shadow wall (round 7): a luminous dusk-blue wall sweeping behind ----
  // It darkens only the bottom of the frame and never hides the road.
  if (race.shadowZ !== null) {
    const dist = (p.z + (p.lap - 1) * track.total) - race.shadowZ;
    const closeness = Math.max(0, Math.min(1, 1 - dist / 1200));
    if (closeness > 0.02) {
      const wallY = H * (0.86 - closeness * 0.22);
      const grad = ctx.createLinearGradient(0, wallY, 0, H);
      grad.addColorStop(0, 'rgba(48,32,96,0)');
      grad.addColorStop(1, `rgba(48,32,96,${0.10 + closeness * 0.30})`);
      ctx.fillStyle = grad; ctx.fillRect(0, wallY, W, H - wallY);
      // The wall's edge: a glowing violet line across the frame, text above it.
      ctx.strokeStyle = `rgba(180,140,255,${0.5 + closeness * 0.5})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, wallY); ctx.lineTo(W, wallY); ctx.stroke();
      text(ctx, 'SHADOW ' + Math.max(0, Math.round(dist)) + ' M — STAY IN THE LIGHT', W / 2, wallY - 34, 22, '#b48cff', 'center');
    }
  }
  // ---- headlight cone in the dusk final ----
  if (def.dusk || race.roundDef.shadow) {
    const grad = ctx.createRadialGradient(W / 2, H * 0.75, 40, W / 2, H * 0.75, 420);
    grad.addColorStop(0, 'rgba(255,240,180,0.20)'); grad.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, H * 0.4, W, H * 0.6);
  }
  // ---- fog wash ----
  if (fog) { ctx.fillStyle = 'rgba(220,228,220,0.45)'; ctx.fillRect(0, 0, W, H); }
  if (glare) { ctx.fillStyle = 'rgba(255,250,220,0.25)'; ctx.fillRect(0, 0, W, H * 0.6); }
  // ---- player rig, big and centre-bottom ----
  const heatGlow = p.heat > 300;
  drawRig(ctx, W / 2, H * 0.86, 300, race.rig.shape, race.rig.color, race.rig.accent, p.heat, race.inputBrake);
  // ---- particles ----
  for (const pt of race.particles) {
    if (pt.kind === 'smoke') { ctx.fillStyle = `rgba(230,230,230,${0.55 * (1 - pt.age / pt.life)})`; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1 + pt.age), 0, Math.PI * 2); ctx.fill(); }
    else if (pt.kind === 'spark') { ctx.fillStyle = '#ffb02e'; ctx.fillRect(pt.x, pt.y, pt.size, pt.size); }
    else { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = pt.size; ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x, pt.y + 26); ctx.stroke(); }
  }
  // ---- floaters (max 3 visible, the freshest) ----
  const fresh = race.floaters.filter((f) => f.age < f.life).slice(-3);
  for (const f of fresh) {
    const a = 1 - f.age / f.life;
    ctx.globalAlpha = a;
    outlineText(ctx, f.text, f.x, f.y - f.age * 40, 26, f.color, 'center');
    ctx.globalAlpha = 1;
  }
  // ---- countdown lights ----
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown);
    const go = race.countdown <= 0;
    panel(ctx, W / 2 - 190, H * 0.30, 380, 130, '#14100c', 0.85);
    text(ctx, go ? 'GO!' : String(Math.max(1, n)), W / 2, H * 0.32, 64, go ? '#7dff8a' : '#ff5a2e', 'center');
    text(ctx, race.roundDef.name + ' — ROUND ' + race.round + '/7', W / 2, H * 0.30 + 84, 18, '#ffffff', 'center');
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath(); ctx.arc(W / 2 - 60 + i * 60, H * 0.30 + 112, 14, 0, Math.PI * 2);
      ctx.fillStyle = go ? '#7dff8a' : (i < 3 - n ? '#ff5a2e' : '#3a3a44'); ctx.fill();
    }
  }
}
