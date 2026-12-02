// Sunset Apex GP — the interface on top of the world: the race HUD, the start
// lights, the title and track select, the pause card and the results table.
// Everything here is drawn on the same canvas as the game.

import { FIELD, FONT, LAPS, NITRO, TRACKS } from './config.js';
import { formatTime, kmh, raceTime } from './race.js';
import { lapFraction, trackOutline } from './track.js';

/** A dark glass panel with a thin bright edge. */
function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(10, 12, 22, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** The race HUD: lap, speed, position, times, nitro and the minimap. */
export function drawHUD(ctx, race, view) {
  const { width, height } = view;
  const pad = 18;
  ctx.textBaseline = 'alphabetic';

  // Lap counter, top left.
  panel(ctx, pad, pad, 196, 86);
  ctx.fillStyle = '#ffcf3d';
  ctx.font = `900 34px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(race.player.lap, LAPS)}/${LAPS}`, pad + 16, pad + 40);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText(race.track.def.name, pad + 16, pad + 66);

  // Position, top centre-left.
  panel(ctx, pad + 212, pad, 120, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 40px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`P${race.position}`, pad + 272, pad + 46);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText('OF 8', pad + 272, pad + 70);

  // Race time and best lap, top centre.
  panel(ctx, width / 2 - 130, pad, 260, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(formatTime(raceTime(race)), width / 2, pad + 36);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`BEST ${formatTime(race.bestLap)}`, width / 2, pad + 64);

  // Speedometer, bottom right: big number, km/h, and the nitro bar.
  const speedW = 250;
  const speedH = 118;
  panel(ctx, width - speedW - pad, height - speedH - pad, speedW, speedH, 0.66);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 58px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh(race)}`, width - pad - 78, height - pad - 44);
  ctx.fillStyle = '#ffcf3d';
  ctx.font = `900 18px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('km/h', width - pad - 70, height - pad - 44);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(race.offroad ? 'OFF TRACK — SLOWING' : race.drifting ? 'DRIFT!' : 'SHIFT — NITRO', width - pad - speedW / 2, height - pad - 18);
  const nitroW = speedW - 36;
  const nitroX = width - pad - speedW + 18;
  const nitroY = height - pad - 12;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(nitroX, nitroY, nitroW, 7, 4);
  ctx.fill();
  ctx.fillStyle = race.nitro > 1 ? '#37e0a0' : '#ff5a3c';
  ctx.beginPath();
  ctx.roundRect(nitroX, nitroY, nitroW * (race.nitro / NITRO.capacity), 7, 4);
  ctx.fill();

  // Race progress bar, bottom centre, with a dot per car.
  const barW = 420;
  const barX = width / 2 - barW / 2;
  const barY = height - 30;
  panel(ctx, barX - 12, barY - 14, barW + 24, 34, 0.5);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 6, 3);
  ctx.fill();
  for (const car of race.cars) {
    const f = lapFraction(race.track, car.distance);
    const cx = barX + f * barW;
    ctx.fillStyle = car === race.player ? '#ffcf3d' : car.def.color;
    ctx.beginPath();
    ctx.arc(cx, barY + 3, car === race.player ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car === race.player) {
      ctx.strokeStyle = '#14141c';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  drawMinimap(ctx, race, view);

  // A shouted message in the middle of the screen (lap, contact, finish).
  if (race.messageTime > 0 && race.message) {
    const alpha = Math.min(1, race.messageTime);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffcf3d';
    ctx.font = `900 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(race.message, width / 2, height * 0.30);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

/** The track's shape, shrunk into the bottom-left corner, with every car on it. */
function drawMinimap(ctx, race, view) {
  const { width, height } = view;
  const size = 150;
  const x0 = 18;
  const y0 = height - size - 18;
  panel(ctx, x0 - 8, y0 - 8, size + 16, size + 16, 0.55);
  const outline = trackOutline(race.track);
  const xs = outline.map((p) => p.x);
  const zs = outline.map((p) => p.z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const scale = Math.min(size / Math.max(1, maxX - minX), size / Math.max(1, maxZ - minZ)) * 0.92;
  const ox = x0 + (size - (maxX - minX) * scale) / 2;
  const oy = y0 + (size - (maxZ - minZ) * scale) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < outline.length; i += 1) {
    const p = outline[i];
    const px = ox + (p.x - minX) * scale;
    const py = oy + (p.z - minZ) * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    const seg = race.track.segments[Math.floor((((car.distance % race.track.length) + race.track.length) % race.track.length) / 200)];
    const point = outline[seg.index];
    const px = ox + (point.x - minX) * scale;
    const py = oy + (point.z - minZ) * scale;
    ctx.fillStyle = car === race.player ? '#ffcf3d' : car.def.color;
    ctx.beginPath();
    ctx.arc(px, py, car === race.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The start lights: three red lamps, then green for GO. */
export function drawCountdown(ctx, race, view) {
  const { width, height } = view;
  const cx = width / 2;
  // Between the timer panel above and the start gantry below: the lamps float
  // with no panel of their own, so they collide with neither.
  const cy = height * 0.195;
  const r = 28;
  const gap = 86;
  for (let i = 0; i < 3; i += 1) {
    const lit = race.lights > i;
    const x = cx + (i - 1) * gap;
    ctx.fillStyle = lit ? '#ff2e2e' : 'rgba(255,255,255,0.18)';
    if (lit) {
      ctx.shadowColor = '#ff2e2e';
      ctx.shadowBlur = 24;
    }
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.fillText('GET READY', cx, cy + r + 24);
  ctx.shadowBlur = 0;
}

/** The green GO flash over the first half-second of the race. */
export function drawGoFlash(ctx, view) {
  const { width, height } = view;
  ctx.fillStyle = '#37e0a0';
  ctx.font = `900 92px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText('GO!', width / 2, height * 0.30);
  ctx.shadowBlur = 0;
}

/** The title screen: the game's name over the track, and how to play. */
export function drawTitle(ctx, race, view, selected) {
  const { width, height } = view;
  const grad = ctx.createLinearGradient(0, 0, 0, height * 0.42);
  grad.addColorStop(0, 'rgba(10,10,24,0.72)');
  grad.addColorStop(1, 'rgba(10,10,24,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height * 0.42);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf3d';
  ctx.font = `900 84px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 22;
  ctx.fillText('SUNSET APEX GP', width / 2, 108);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText('Three laps. Seven rivals. One sunset. Outrun them all.', width / 2, 148);

  const cardW = 340;
  const cardH = 118;
  const gap = 24;
  const totalW = cardW * 3 + gap * 2;
  const y0 = height - cardH - 158;
  for (let i = 0; i < TRACKS.length; i += 1) {
    const x = width / 2 - totalW / 2 + i * (cardW + gap);
    const isSel = i === selected;
    panel(ctx, x, y0, cardW, cardH, isSel ? 0.95 : 0.86);
    if (isSel) {
      ctx.strokeStyle = '#ffcf3d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y0, cardW, cardH, 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffcf3d';
    ctx.font = `900 26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(TRACKS[i].name, x + 20, y0 + 38);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(TRACKS[i].tagline, x + 20, y0 + 64);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(`${TRACKS[i].difficulty}  ·  3 laps  ·  8 cars`, x + 20, y0 + 90);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.fillText('← → choose track    ·    ENTER or click START to race', width / 2, y0 + cardH + 28);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → / A D steer    SHIFT nitro    P pause    M mute', width / 2, y0 + cardH + 54);
  ctx.shadowBlur = 0;

  const btnW = 260;
  const btnH = 54;
  const btnX = width / 2 - btnW / 2;
  const btnY = height - 66;
  const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX + btnW, btnY);
  btnGrad.addColorStop(0, '#ffcf3d');
  btnGrad.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = btnGrad;
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 14);
  ctx.fill();
  ctx.fillStyle = '#14141c';
  ctx.font = `900 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('▶  START RACE', width / 2, btnY + 38);
  return { startButton: { x: btnX, y: btnY, w: btnW, h: btnH }, cards: TRACKS.map((_, i) => ({ x: width / 2 - totalW / 2 + i * (cardW + gap), y: y0, w: cardW, h: cardH })) };
}

/** The pause card over a frozen race. */
export function drawPause(ctx, view) {
  const { width, height } = view;
  ctx.fillStyle = 'rgba(8, 8, 18, 0.55)';
  ctx.fillRect(0, 0, width, height);
  panel(ctx, width / 2 - 220, height / 2 - 110, 440, 220, 0.9);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', width / 2, height / 2 - 36);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText('P resume  ·  R restart  ·  T change track', width / 2, height / 2 + 8);
  ctx.fillText('M mute  ·  Esc back to title', width / 2, height / 2 + 38);
}

/** The results table at the end of the race. */
export function drawResults(ctx, race, view) {
  const { width, height } = view;
  ctx.fillStyle = 'rgba(8, 8, 18, 0.62)';
  ctx.fillRect(0, 0, width, height);
  const tableW = 640;
  const rowH = 44;
  const tableH = 92 + race.results.length * rowH + 84;
  const x0 = width / 2 - tableW / 2;
  const y0 = height / 2 - tableH / 2;
  panel(ctx, x0, y0, tableW, tableH, 0.92);
  const playerRow = race.results.find((r) => r.isPlayer);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf3d';
  ctx.font = `900 40px ${FONT}`;
  ctx.fillText(playerRow.place === 1 ? '🏆  YOU WIN!' : `FINISHED P${playerRow.place}`, width / 2, y0 + 52);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText(`${race.track.def.name}  ·  total ${formatTime(playerRow.time)}  ·  best lap ${formatTime(playerRow.bestLap)}`, width / 2, y0 + 82);
  ctx.textAlign = 'left';
  for (let i = 0; i < race.results.length; i += 1) {
    const row = race.results[i];
    const ry = y0 + 108 + i * rowH;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255, 207, 61, 0.16)';
      ctx.fillRect(x0 + 10, ry - 28, tableW - 20, rowH - 6);
    }
    ctx.fillStyle = row.isPlayer ? '#ffcf3d' : 'rgba(255,255,255,0.9)';
    ctx.font = `900 20px ${FONT}`;
    ctx.fillText(`P${row.place}`, x0 + 26, ry);
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(x0 + 108, ry - 7, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(`${row.name}  #${row.number}`, x0 + 128, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(row.time !== null ? formatTime(row.time) : `LAP ${Math.min(row.laps + 1, LAPS)}/${LAPS}`, x0 + tableW - 26, ry);
    ctx.textAlign = 'left';
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('R race again  ·  T change track  ·  ENTER new race', width / 2, y0 + tableH - 22);
}
