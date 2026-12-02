// Sunset Apex GP — the renderer: a pseudo-3D road, drawn segment by segment from
// far to near, with shaded cars, trees, billboards, grandstands and the sun.
// No images: every pixel is drawn from the track data and the race state.

import {
  CAMERA_DEPTH, CAMERA_HEIGHT, DRAW_DISTANCE, FIELD, LANES, ROAD_WIDTH,
  RUMBLE_WIDTH, SEGMENT_LENGTH,
} from './config.js';
import { findSegment } from './track.js';

/** Project a world point into screen space, from the camera's point of view. */
function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = p.world.x - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * (width / 2));
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * (height / 2));
  p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * (width / 2));
}

/** A filled polygon from four screen points. */
function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

/** The fog that swallows the far end of the road, by segment distance. */
function fogAmount(n) {
  if (n < 40) return 0;
  return Math.min(0.85, (n - 40) / (DRAW_DISTANCE - 40));
}

/**
 * Draw the world behind the HUD: sky, sun, mountains, ground, the road itself
 * with its rumble strips and lane lines, the roadside objects and every car.
 * `view` is the canvas size; the race carries the camera and the cars.
 * `options.hidePlayer` leaves the player's car out (the title screen's
 * backdrop), so it never covers the menu.
 */
export function renderWorld(ctx, race, view, options = {}) {
  const { width, height } = view;
  const track = race.track;
  const palette = track.def;
  drawSky(ctx, race, width, height, palette);
  drawGround(ctx, race, width, height, palette);

  // The camera's position along the looped track: the race keeps distance
  // monotonic for laps, so wrap it here before any projection, or segments
  // past the line project from thousands of units behind the camera.
  const camZ = ((race.cameraZ % track.length) + track.length) % track.length;
  const baseSegment = findSegment(track, camZ);
  const basePercent = ((camZ % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
  const playerSegment = findSegment(track, camZ + SEGMENT_LENGTH);
  const playerPercent = ((camZ + SEGMENT_LENGTH) % SEGMENT_LENGTH + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

  let maxY = height;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const segments = track.segments;
  const baseIndex = baseSegment.index;

  for (let n = 0; n < DRAW_DISTANCE; n += 1) {
    const segment = segments[(baseIndex + n) % segments.length];
    segment.looped = segment.index < baseIndex;
    segment.fog = fogAmount(n);
    segment.clip = maxY;
    const cameraZ = camZ - (segment.looped ? track.length : 0);
    project(segment.p1, race.playerX * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT, cameraZ, width, height);
    project(segment.p2, race.playerX * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT, cameraZ, width, height);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= CAMERA_DEPTH
      || segment.p2.screen.y >= segment.p1.screen.y
      || segment.p2.screen.y >= maxY) continue;
    drawSegment(ctx, race, segment, width, height);
    maxY = segment.p1.screen.y;
  }

  // Cars and roadside objects, far to near, so nearer ones draw over farther.
  for (let n = DRAW_DISTANCE - 1; n >= 0; n -= 1) {
    const segment = segments[(baseIndex + n) % segments.length];
    for (const sprite of segment.sprites) {
      drawSprite(ctx, race, segment, sprite, width, height);
    }
    for (const car of segment.cars) {
      drawRivalCar(ctx, race, segment, car, width, height);
    }
  }

  if (!options.hidePlayer) drawPlayerCar(ctx, race, width, height);
}

/** The sky: a three-stop gradient, a glowing sun and two mountain ridges. */
function drawSky(ctx, race, width, height, palette) {
  const sky = palette.sky;
  const horizon = Math.round(height * 0.52);
  const grad = ctx.createLinearGradient(0, 0, 0, horizon);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.62, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, horizon + 1);

  // The sun, low and warm, with a soft halo.
  const sunX = width * 0.72;
  const sunY = height * sky.sunY;
  const sunR = height * 0.075;
  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3.2);
  halo.addColorStop(0, sky.sun);
  halo.addColorStop(0.25, 'rgba(255, 190, 90, 0.28)');
  halo.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - sunR * 3.2, sunY - sunR * 3.2, sunR * 6.4, sunR * 6.4);
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Two mountain ridges, drifting slowly with the camera for parallax.
  const drift = (race.cameraZ * 0.00002) % 1;
  drawRidge(ctx, width, horizon, palette.mountains[0], 0.10, 0.16, drift * 0.4, 7);
  drawRidge(ctx, width, horizon, palette.mountains[1], 0.16, 0.10, drift * 0.8, 11);
  drawRidge(ctx, width, horizon, palette.mountains[2], 0.22, 0.06, drift, 15);

  // A few lazy clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 0.31 + drift * 0.05) % 1.1) * width - width * 0.05;
    const cy = height * (0.08 + i * 0.045);
    ctx.beginPath();
    ctx.ellipse(cx, cy, width * 0.055, height * 0.018, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** One jagged ridge line, drawn as a filled silhouette down to the horizon. */
function drawRidge(ctx, width, horizon, color, heightFrac, baseFrac, phase, peaks) {
  const peakH = horizon * heightFrac * 4;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let i = 0; i <= peaks; i += 1) {
    const px = (i / peaks) * width;
    const wobble = Math.sin((i + phase * peaks) * 2.7) * 0.5 + Math.sin((i + phase * peaks) * 5.3) * 0.5;
    const py = horizon - peakH * (0.45 + 0.55 * Math.abs(wobble)) - horizon * baseFrac * 0.4;
    ctx.lineTo(px, py);
  }
  ctx.lineTo(width, horizon);
  ctx.closePath();
  ctx.fill();
}

/** The ground below the horizon: a soft two-tone wash the road sits on. */
function drawGround(ctx, race, width, height, palette) {
  const horizon = Math.round(height * 0.52);
  const grad = ctx.createLinearGradient(0, horizon, 0, height);
  grad.addColorStop(0, palette.ground.far);
  grad.addColorStop(1, palette.ground.near);
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizon, width, height - horizon);
}

/** One road segment: grass, rumble strips, asphalt, lane lines and fog. */
function drawSegment(ctx, race, segment, width, height) {
  const palette = race.track.def;
  const p1 = segment.p1.screen;
  const p2 = segment.p2.screen;
  const alt = segment.index % 2 === 0;
  const grass = alt ? palette.grass.light : palette.grass.dark;
  const road = alt ? palette.road.light : palette.road.dark;
  const rumble = alt ? '#e8e4da' : '#c23b2e';

  ctx.fillStyle = grass;
  ctx.fillRect(0, p2.y, width, p1.y - p2.y);

  polygon(ctx, p1.x - p1.w - rumbleW(p1), p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - rumbleW(p2), p2.y, rumble);
  polygon(ctx, p1.x + p1.w + rumbleW(p1), p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + rumbleW(p2), p2.y, rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);

  if (segment.index === 0) {
    drawStartLine(ctx, p1, p2);
  } else if (alt) {
    drawLanes(ctx, p1, p2);
  }

  if (segment.fog > 0.01) {
    ctx.fillStyle = palette.fog;
    ctx.globalAlpha = segment.fog;
    ctx.fillRect(0, p2.y, width, p1.y - p2.y);
    ctx.globalAlpha = 1;
  }
}

/** Rumble strip width on screen, from a projected point. */
function rumbleW(p) {
  return Math.max(1, (p.w / ROAD_WIDTH) * RUMBLE_WIDTH);
}

/** The checkered start/finish line across the road. */
function drawStartLine(ctx, p1, p2) {
  const squares = 14;
  const w1 = (p1.w * 2) / squares;
  const w2 = (p2.w * 2) / squares;
  for (let i = 0; i < squares; i += 1) {
    const odd = i % 2 === 0;
    polygon(
      ctx,
      p1.x - p1.w + i * w1, p1.y, p1.x - p1.w + (i + 1) * w1, p1.y,
      p2.x - p2.w + (i + 1) * w2, p2.y, p2.x - p2.w + i * w2, p2.y,
      odd ? '#f5f2e8' : '#14141c',
    );
  }
}

/** The dashed lane lines between the road's lanes. */
function drawLanes(ctx, p1, p2) {
  const laneW1 = (p1.w * 2) / LANES;
  const laneW2 = (p2.w * 2) / LANES;
  ctx.fillStyle = '#e8e6da';
  for (let lane = 1; lane < LANES; lane += 1) {
    const x1 = p1.x - p1.w + laneW1 * lane;
    const x2 = p2.x - p2.w + laneW2 * lane;
    const lw1 = Math.max(1, p1.w * 0.012);
    const lw2 = Math.max(1, p2.w * 0.012);
    polygon(ctx, x1 - lw1, p1.y, x1 + lw1, p1.y, x2 + lw2, p2.y, x2 - lw2, p2.y, '#e8e6da');
  }
}

/** A roadside object: tree, billboard, grandstand or the start gantry. */
function drawSprite(ctx, race, segment, sprite, width, height) {
  const scale = segment.p1.screen.scale;
  const destX = segment.p1.screen.x + scale * sprite.offset * ROAD_WIDTH * (width / 2);
  const destY = segment.p1.screen.y;
  if (destY > segment.clip || destY < 0 || destX < -width * 0.2 || destX > width * 1.2) return;
  if (sprite.kind === 'tree') drawTree(ctx, race, destX, destY, scale, width, height, sprite.variant);
  if (sprite.kind === 'billboard') drawBillboard(ctx, race, destX, destY, scale, width, height);
  if (sprite.kind === 'stand') drawStand(ctx, race, destX, destY, scale, width, height, sprite.variant);
  if (sprite.kind === 'gantry') drawGantry(ctx, race, segment, destX, destY, scale, width, height);
}

/** A pine: a shaded trunk and three stacked cones, swaying nothing at all. */
function drawTree(ctx, race, x, y, scale, width, height, variant) {
  // A tree stands about twice a car's height: its screen height is its world
  // height projected like any other height (scale * world * height / 2).
  const h = scale * 3200 * (height / 2) * (0.8 + variant * 0.25);
  const w = h * 0.42;
  if (h < 3) return;
  const greens = race.track.def.trees;
  const color = greens[variant % greens.length];
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.55, h * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a2f1d';
  ctx.fillRect(x - w * 0.05, y - h * 0.22, w * 0.1, h * 0.22);
  for (let i = 0; i < 3; i += 1) {
    const tierW = w * (1 - i * 0.26);
    const tierY = y - h * (0.16 + i * 0.26);
    const tierH = h * 0.34;
    const grad = ctx.createLinearGradient(x - tierW, tierY, x + tierW, tierY);
    grad.addColorStop(0, shade(color, -28));
    grad.addColorStop(0.5, shade(color, 18));
    grad.addColorStop(1, shade(color, -28));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, tierY - tierH);
    ctx.lineTo(x + tierW, tierY);
    ctx.lineTo(x - tierW, tierY);
    ctx.closePath();
    ctx.fill();
  }
}

/** A roadside billboard that reads APEX, lit like a sign at dusk. */
function drawBillboard(ctx, race, x, y, scale, width, height) {
  const w = scale * 3000 * (width / 2);
  const h = w * 0.42;
  if (w < 6) return;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.fillRect(x - w / 2, y - h * 0.12, w, h * 0.12);
  ctx.fillStyle = '#241a33';
  ctx.fillRect(x - w * 0.06, y - h * 0.28, w * 0.12, h * 0.3);
  const grad = ctx.createLinearGradient(x - w / 2, y - h, x + w / 2, y - h);
  grad.addColorStop(0, '#ffcf3d');
  grad.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = grad;
  ctx.fillRect(x - w / 2, y - h, w, h * 0.78);
  ctx.fillStyle = '#14141c';
  ctx.font = `900 ${Math.max(8, h * 0.42)}px ${'system-ui, sans-serif'}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('APEX', x, y - h * 0.6);
}

/** A grandstand: tiered rows full of tiny spectators. */
function drawStand(ctx, race, x, y, scale, width, height, variant) {
  const w = scale * 9000 * (width / 2);
  const h = w * 0.5;
  if (w < 8) return;
  const base = variant === 0 ? '#2c3550' : '#50302c';
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.fillRect(x - w / 2, y - h * 0.06, w, h * 0.06);
  for (let row = 0; row < 4; row += 1) {
    const rowY = y - h * (0.12 + row * 0.2);
    const rowW = w * (1 - row * 0.06);
    ctx.fillStyle = shade(base, row * 8 - 10);
    ctx.fillRect(x - rowW / 2, rowY - h * 0.14, rowW, h * 0.16);
    const dots = Math.floor(rowW / Math.max(6, h * 0.09));
    for (let d = 0; d < dots; d += 1) {
      const dx = x - rowW / 2 + (d + 0.5) * (rowW / dots);
      ctx.fillStyle = ['#ffcf3d', '#e5484d', '#3d7bff', '#f2f2f2'][(d + row) % 4];
      ctx.beginPath();
      ctx.arc(dx, rowY - h * 0.17, Math.max(1, h * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ffcf3d';
  ctx.fillRect(x - w / 2, y - h * 1.02, w, h * 0.1);
  ctx.fillStyle = '#14141c';
  ctx.font = `900 ${Math.max(8, h * 0.07)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET APEX GP', x, y - h * 0.97);
}

/** The gantry over the start line, carrying the track's name. */
function drawGantry(ctx, race, segment, x, y, scale, width, height) {
  const w = segment.p1.screen.w * 2 * 1.12;
  const h = w * 0.16;
  if (w < 10) return;
  ctx.fillStyle = '#1c2433';
  ctx.fillRect(x - w / 2, y - h, w * 0.05, h);
  ctx.fillRect(x + w / 2 - w * 0.05, y - h, w * 0.05, h);
  const grad = ctx.createLinearGradient(x - w / 2, y - h * 1.6, x + w / 2, y - h * 1.6);
  grad.addColorStop(0, '#14141c');
  grad.addColorStop(0.5, '#2c3550');
  grad.addColorStop(1, '#14141c');
  ctx.fillStyle = grad;
  ctx.fillRect(x - w / 2, y - h * 1.65, w, h * 0.65);
  ctx.fillStyle = '#ffcf3d';
  ctx.font = `900 ${Math.max(9, h * 0.4)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(race.track.def.name, x, y - h * 1.32);
}

/** A rival car on the road, drawn from behind with shade and light. */
function drawRivalCar(ctx, race, segment, car, width, height) {
  const scale = segment.p1.screen.scale;
  const destX = segment.p1.screen.x + scale * car.offset * ROAD_WIDTH * (width / 2);
  const destY = segment.p1.screen.y;
  const carW = scale * car.width * (width / 2);
  if (destY > segment.clip || carW < 4) return;
  const bounce = Math.sin((race.time * 9 + car.index * 2.4)) * carW * 0.008;
  drawCarShape(ctx, destX, destY - bounce, carW, car.def, 1);
}

/** The player's car, big at the bottom of the frame, leaning into the wheel. */
function drawPlayerCar(ctx, race, width, height) {
  const carW = width * 0.235;
  const x = width / 2;
  const steer = race.playerX - (race.playerX * 0 + 0);
  const tilt = Math.max(-1, Math.min(1, (race.steerVisual ?? 0))) * 0.05;
  const bounce = race.offroad
    ? Math.sin(race.time * 31) * height * 0.006
    : Math.sin(race.time * 9) * height * 0.0016;
  const y = height * 0.985 - bounce;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  drawCarShape(ctx, 0, 0, carW, race.player.def, 1.15, true);
  ctx.restore();
  void steer;
}

/**
 * One car seen from behind: a low shadow, wide haunches, a shaded body with a
 * glossy roof, a rear window, a spoiler, glowing taillights and four wheels.
 * `w` is the car's width on screen; everything else scales from it.
 */
export function drawCarShape(ctx, x, y, w, def, detail = 1, isPlayer = false) {
  const h = w * 0.52;
  const groundY = y;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, groundY - h * 0.02, w * 0.52, h * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#0c0c10';
  const wheelW = w * 0.11;
  const wheelH = h * 0.34;
  const wheelY = groundY - h * 0.17;
  ctx.fillRect(x - w * 0.5, wheelY - wheelH / 2, wheelW, wheelH);
  ctx.fillRect(x + w * 0.5 - wheelW, wheelY - wheelH / 2, wheelW, wheelH);
  // Body: a shaded slab, bright on top, dark at the skirt.
  const bodyGrad = ctx.createLinearGradient(x, groundY - h * 0.72, x, groundY);
  bodyGrad.addColorStop(0, shade(def.color, 42));
  bodyGrad.addColorStop(0.45, def.color);
  bodyGrad.addColorStop(1, shade(def.dark, -6));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.46, groundY - h * 0.06);
  ctx.lineTo(x - w * 0.5, groundY - h * 0.42);
  ctx.quadraticCurveTo(x - w * 0.5, groundY - h * 0.58, x - w * 0.36, groundY - h * 0.6);
  ctx.lineTo(x + w * 0.36, groundY - h * 0.6);
  ctx.quadraticCurveTo(x + w * 0.5, groundY - h * 0.58, x + w * 0.5, groundY - h * 0.42);
  ctx.lineTo(x + w * 0.46, groundY - h * 0.06);
  ctx.quadraticCurveTo(x, groundY + h * 0.04, x - w * 0.46, groundY - h * 0.06);
  ctx.closePath();
  ctx.fill();
  // Cabin: roof and rear window with a sky reflection.
  const cabGrad = ctx.createLinearGradient(x, groundY - h * 1.02, x, groundY - h * 0.58);
  cabGrad.addColorStop(0, shade(def.color, 30));
  cabGrad.addColorStop(1, def.dark);
  ctx.fillStyle = cabGrad;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.30, groundY - h * 0.58);
  ctx.lineTo(x - w * 0.24, groundY - h * 0.98);
  ctx.quadraticCurveTo(x, groundY - h * 1.06, x + w * 0.24, groundY - h * 0.98);
  ctx.lineTo(x + w * 0.30, groundY - h * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#101725';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.235, groundY - h * 0.62);
  ctx.lineTo(x - w * 0.19, groundY - h * 0.9);
  ctx.quadraticCurveTo(x, groundY - h * 0.96, x + w * 0.19, groundY - h * 0.9);
  ctx.lineTo(x + w * 0.235, groundY - h * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.19, groundY - h * 0.88);
  ctx.lineTo(x - w * 0.05, groundY - h * 0.88);
  ctx.lineTo(x - w * 0.14, groundY - h * 0.66);
  ctx.lineTo(x - w * 0.22, groundY - h * 0.66);
  ctx.closePath();
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = def.dark;
  ctx.fillRect(x - w * 0.44, groundY - h * 0.86, w * 0.06, h * 0.24);
  ctx.fillRect(x + w * 0.38, groundY - h * 0.86, w * 0.06, h * 0.24);
  const spoilGrad = ctx.createLinearGradient(x, groundY - h * 0.94, x, groundY - h * 0.8);
  spoilGrad.addColorStop(0, shade(def.color, 26));
  spoilGrad.addColorStop(1, def.dark);
  ctx.fillStyle = spoilGrad;
  ctx.fillRect(x - w * 0.48, groundY - h * 0.94, w * 0.96, h * 0.09);
  // Taillights, glowing.
  ctx.fillStyle = '#ff2e2e';
  ctx.shadowColor = '#ff2e2e';
  ctx.shadowBlur = w * 0.06 * detail;
  ctx.fillRect(x - w * 0.42, groundY - h * 0.34, w * 0.2, h * 0.09);
  ctx.fillRect(x + w * 0.22, groundY - h * 0.34, w * 0.2, h * 0.09);
  ctx.shadowBlur = 0;
  // Exhausts, plate and number.
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.arc(x - w * 0.1, groundY - h * 0.1, w * 0.028, 0, Math.PI * 2);
  ctx.arc(x + w * 0.1, groundY - h * 0.1, w * 0.028, 0, Math.PI * 2);
  ctx.fill();
  if (w > 60) {
    ctx.fillStyle = '#f5f2e8';
    ctx.fillRect(x - w * 0.13, groundY - h * 0.52, w * 0.26, h * 0.13);
    ctx.fillStyle = '#14141c';
    ctx.font = `900 ${h * 0.11}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.number, x, groundY - h * 0.455);
  }
  if (isPlayer && w > 120) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `900 ${h * 0.10}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('YOU', x, groundY - h * 1.14);
  }
}

/** Lighten (positive) or darken (negative) a hex colour by an amount. */
export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}
