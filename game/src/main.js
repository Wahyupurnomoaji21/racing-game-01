// Sunset Apex GP — the game loop: screens, the clock, the input, the sound and
// the draw. The title shows the track, the race runs at a fixed 60 Hz step,
// and ?shot=start|play|end draws one staged frame for the screenshots.

import { BEST_KEY, FIELD, STEP, TRACKS } from './config.js';
import { findSegment } from './track.js';
import { formatTime, kmh, newRace, stepRace } from './race.js';
import { renderWorld } from './render.js';
import {
  drawCountdown, drawGoFlash, drawHUD, drawPause, drawResults, drawTitle,
} from './hud.js';
import {
  bindInput, clearClick, clickedInside, createInput, wasPressed,
} from './input.js';
import {
  countdownBeeps, createAudio, finishFanfare, lapChime, unlockAudio,
  updateEngineSound,
} from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

/** The whole game in one object: the screen, the race, the input and the sound. */
const game = {
  screen: 'title',
  trackIndex: 0,
  race: null,
  input: createInput(),
  audio: createAudio(),
  accumulator: 0,
  lastTime: 0,
  titleRace: null,
  titleTime: 0,
  selected: 0,
  layout: null,
  goFlash: 0,
  best: null,
  muted: false,
};

/** Fit the fixed 1280x720 field to the window, keeping its shape. */
function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale);
  canvas.height = Math.round(FIELD.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
}

function loadBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    game.best = raw === null ? null : Number(raw);
  } catch {
    game.best = null;
  }
}

function saveBest(seconds) {
  if (game.best !== null && seconds >= game.best) return;
  game.best = seconds;
  try {
    localStorage.setItem(BEST_KEY, String(seconds));
  } catch {
    // Private mode: the best time just does not persist.
  }
}

/** Put every rival on the segment it stands on, so the renderer draws it. */
function syncCarsToSegments(race) {
  for (const segment of race.track.segments) segment.cars.length = 0;
  for (let i = 1; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    findSegment(race.track, car.distance).cars.push(car);
  }
}

/** The view the renderer draws into: the canvas's logical size. */
function view() {
  return { width: FIELD.width, height: FIELD.height };
}

/** Start a fresh race on the selected track. */
function startRace() {
  game.race = newRace(game.trackIndex, 1);
  game.screen = 'race';
  game.goFlash = 0;
  unlockAudio(game.audio);
  countdownBeeps(game.audio, 3);
  announce('Race started. Three laps, eight cars.');
}

/** Back to the title, with a fresh attract race behind it. */
function toTitle() {
  game.screen = 'title';
  game.titleRace = stageShot('play', game.trackIndex, 1);
  game.titleTime = 0;
  announce('Sunset Apex GP. Choose a track and start the race.');
}

/** The status line screen readers announce. */
function announce(text) {
  if (status) status.textContent = text;
}

/** One frame: read the input, step the simulation, draw the screen. */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - game.lastTime) / 1000 || 0.016);
  game.lastTime = now;
  const input = game.input;

  if (game.screen === 'title') {
    game.titleTime += dt;
    if (game.titleRace) game.titleRace.time += dt;
    if (wasPressed(input, 'ArrowLeft') || wasPressed(input, 'KeyA')) {
      game.selected = (game.selected + TRACKS.length - 1) % TRACKS.length;
      game.trackIndex = game.selected;
      game.titleRace = stageShot('play', game.trackIndex, 1);
    }
    if (wasPressed(input, 'ArrowRight') || wasPressed(input, 'KeyD')) {
      game.selected = (game.selected + 1) % TRACKS.length;
      game.trackIndex = game.selected;
      game.titleRace = stageShot('play', game.trackIndex, 1);
    }
    if (input.click && game.layout) {
      for (let i = 0; i < game.layout.cards.length; i += 1) {
        if (clickedInside(input, game.layout.cards[i])) {
          game.selected = i;
          game.trackIndex = i;
          game.titleRace = stageShot('play', game.trackIndex, 1);
        }
      }
      if (clickedInside(input, game.layout.startButton)) startRace();
    }
    if (wasPressed(input, 'Enter')) startRace();
    if (wasPressed(input, 'KeyM')) toggleMute();
    drawTitleScreen();
  } else if (game.screen === 'race') {
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) {
      game.screen = 'pause';
    } else if (wasPressed(input, 'KeyR')) {
      startRace();
    } else if (wasPressed(input, 'KeyT')) {
      toTitle();
    } else if (wasPressed(input, 'KeyM')) {
      toggleMute();
    } else {
      const race = game.race;
      const prevLap = race.player.lap;
      const wasRacing = race.state === 'racing';
      const wasCountdown = race.state === 'countdown';
      game.accumulator += dt;
      while (game.accumulator >= STEP) {
        stepRace(race, input, STEP);
        game.accumulator -= STEP;
      }
      race.steerVisual = (input.left ? -1 : 0) + (input.right ? 1 : 0);
      if (wasCountdown && race.state === 'racing') game.goFlash = 0.6;
      if (race.player.lap > prevLap && race.state === 'racing') lapChime(game.audio);
      if (race.state === 'results' && wasRacing) {
        finishFanfare(game.audio);
        const playerRow = race.results.find((r) => r.isPlayer);
        if (playerRow && playerRow.time !== null) saveBest(playerRow.time);
        announce(`Finished P${playerRow.place}. Total ${formatTime(playerRow.time)}. Best lap ${formatTime(playerRow.bestLap)}.`);
        game.screen = 'results';
      }
      if (game.goFlash > 0) game.goFlash -= dt;
      updateEngineSound(game.audio, race.speed / 12000, race.drifting, race.offroad, race.state === 'racing');
      syncCarsToSegments(race);
      drawRaceScreen(race);
    }
    if (game.screen === 'pause') {
      drawRaceScreen(game.race);
      drawPause(ctx, view());
    }
  } else if (game.screen === 'pause') {
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) game.screen = 'race';
    else if (wasPressed(input, 'KeyR')) startRace();
    else if (wasPressed(input, 'KeyT')) toTitle();
    else if (wasPressed(input, 'KeyM')) toggleMute();
    drawRaceScreen(game.race);
    drawPause(ctx, view());
  } else if (game.screen === 'results') {
    if (wasPressed(input, 'KeyR') || wasPressed(input, 'Enter')) startRace();
    else if (wasPressed(input, 'KeyT') || wasPressed(input, 'Escape')) toTitle();
    else if (wasPressed(input, 'KeyM')) toggleMute();
    drawRaceScreen(game.race);
    drawResults(ctx, game.race, view());
  }
  clearClick(input);
}

/** The title over a slow drive down the selected track. */
function drawTitleScreen() {
  const race = game.titleRace;
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  if (race) renderWorld(ctx, race, view(), { hidePlayer: true });
  else {
    ctx.fillStyle = '#1b1f2a';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
  game.layout = drawTitle(ctx, race, view(), game.selected);
  if (game.best !== null) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Best total time: ${formatTime(game.best)}`, FIELD.width - 20, 30);
  }
  void kmh;
}

/** The race: the world, the HUD, the lights, and the GO flash. */
function drawRaceScreen(race) {
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  renderWorld(ctx, race, view());
  drawHUD(ctx, race, view());
  if (race.state === 'countdown') drawCountdown(ctx, race, view());
  if (game.goFlash > 0 && race.state === 'racing') {
    ctx.globalAlpha = Math.min(1, game.goFlash * 2);
    drawGoFlash(ctx, view());
    ctx.globalAlpha = 1;
  }
}

function toggleMute() {
  game.muted = !game.muted;
  game.audio.muted = game.muted;
  announce(game.muted ? 'Sound off.' : 'Sound on.');
}

/** Screenshot mode: stage one frame and draw it, then stop. */
function shotMode() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot') || 'start';
  const track = Number(params.get('track') || 0);
  const seed = Number(params.get('seed') || 1);
  const race = stageShot(shot, Number.isInteger(track) && track >= 0 && track < TRACKS.length ? track : 0, seed);
  syncCarsToSegments(race);
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  renderWorld(ctx, race, view());
  drawHUD(ctx, race, view());
  if (race.state === 'countdown') drawCountdown(ctx, race, view());
  document.title = `Sunset Apex GP — ${shot}`;
}

/** Boot: resize, bind the input, and either stage a screenshot or start the loop. */
function boot() {
  resize();
  window.addEventListener('resize', resize);
  bindInput(game.input, canvas);
  loadBest();
  const params = new URLSearchParams(window.location.search);
  if (params.has('shot')) {
    shotMode();
    return;
  }
  game.titleRace = stageShot('play', 0, 1);
  announce('Sunset Apex GP. Choose a track and start the race.');
  requestAnimationFrame((now) => {
    game.lastTime = now;
    requestAnimationFrame(frame);
  });
}

boot();
