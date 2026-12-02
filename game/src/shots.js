// Sunset Apex GP — the screenshot scenes behind ?shot=start|play|end. Each one
// plays the real rules forward from a fresh race for a fixed number of steps,
// steered by a simple autopilot (hold the racing line, brake for nothing, use
// nitro on the straights), so the frame is what a real race looks like and the
// same seed always gives the same frame.

import { COUNTDOWN, STEP } from './config.js';
import { findSegment } from './track.js';
import { newRace, stepRace } from './race.js';

const START_SECONDS = 2.5;
const PLAY_SECONDS = 38;
const END_SECONDS = 112;

/** Steer toward the inside of the corner ahead, foot flat down. */
function autopilot(race) {
  const segment = findSegment(race.track, race.cameraZ + 200 * 8);
  const target = Math.max(-0.6, Math.min(0.6, -segment.curve * 0.22));
  const diff = target - race.playerX;
  const input = {
    up: true,
    down: false,
    left: diff < -0.05,
    right: diff > 0.05,
    nitro: Math.abs(segment.curve) < 0.5 && race.speed > 6000,
  };
  return input;
}

/**
 * Set `race` to the named scene (start, play or end; any other name is start)
 * by stepping the real simulation forward, and return the race to draw.
 */
export function stageShot(name, trackIndex, seed = 1) {
  const race = newRace(trackIndex, seed);
  const seconds = name === 'play' ? PLAY_SECONDS : name === 'end' ? END_SECONDS : START_SECONDS;
  const total = COUNTDOWN.lights * COUNTDOWN.lightSeconds + seconds;
  for (let t = 0; t < total; t += STEP) {
    stepRace(race, race.state === 'countdown' ? { up: false, down: false, left: false, right: false, nitro: false } : autopilot(race), STEP);
    if (race.state === 'results') break;
  }
  // The start scene keeps the countdown lights on screen for the photo.
  if (name !== 'play' && name !== 'end') {
    const fresh = newRace(trackIndex, seed);
    for (let t = 0; t < COUNTDOWN.lights * COUNTDOWN.lightSeconds - 0.35; t += STEP) {
      stepRace(fresh, { up: false, down: false, left: false, right: false, nitro: false }, STEP);
    }
    return fresh;
  }
  return race;
}
