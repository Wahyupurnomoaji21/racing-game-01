// Sunset Apex GP — the race: player physics, rival drivers, laps, timing and
// positions. Pure simulation, no drawing: render.js shows what this computes.

import {
  CARS, COUNTDOWN, LAPS, MAX_SPEED, NITRO, OFFROAD_LIMIT, RIVAL_COUNT,
  ROAD_WIDTH, SEGMENT_LENGTH, STEP,
} from './config.js';
import { buildTrack, findSegment } from './track.js';

/** A seeded random stream, so staged screenshots always stage the same race. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A car on the grid: its place on the road, its speed and its race state. */
function makeCar(def, index, z, offset) {
  return {
    def, index, z, offset,
    distance: z,
    speed: 0,
    width: ROAD_WIDTH * 0.42,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    totalDistance: 0,
    finished: false,
    finishTime: null,
    wobble: 0,
    targetOffset: offset,
    skill: 0.86 + (index % 5) * 0.03,
  };
}

/**
 * A fresh race on track `trackIndex`: the player starts last on the grid, the
 * rivals ahead in pairs, the lights about to run. `seed` fixes every rival's
 * behaviour, so the same seed always races the same race.
 */
export function newRace(trackIndex, seed = 1) {
  const random = mulberry32(seed * 7919 + 13);
  const track = buildTrack(trackIndex);
  const cars = [];
  for (let i = 0; i <= RIVAL_COUNT; i += 1) {
    // A staggered grid behind the line: car 7 sits on the front row and the
    // player (car 0) starts at the very back, in eighth, one slot per car.
    const side = i % 2 === 0 ? -0.32 : 0.32;
    const z = -(RIVAL_COUNT - i) * SEGMENT_LENGTH * 1.1 - SEGMENT_LENGTH * 3;
    cars.push(makeCar(CARS[i], i, z, side));
  }
  const race = {
    track,
    trackIndex,
    cars,
    player: cars[0],
    time: 0,
    countdown: COUNTDOWN.lights * COUNTDOWN.lightSeconds,
    lights: 0,
    state: 'countdown',
    nitro: NITRO.capacity,
    message: '',
    messageTime: 0,
    cameraZ: cars[0].distance,
    playerX: 0,
    speed: 0,
    position: 8,
    raceOver: false,
    winner: null,
    results: null,
    bestLap: null,
    random,
    offroad: false,
    drifting: false,
    skidTime: 0,
  };
  return race;
}

/** The race clock, in seconds, since GO. */
export function raceTime(race) {
  return Math.max(0, race.time - COUNTDOWN.lights * COUNTDOWN.lightSeconds);
}

/** Format seconds as M:SS.mmm. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(3)}`;
}

/** The player's speed in km/h, for the speedometer. */
export function kmh(race) {
  return Math.round((race.speed / MAX_SPEED) * 312);
}

/** Where a car sits in the running order, 1 first, by total distance covered. */
export function computePositions(race) {
  const order = [...race.cars].sort((a, b) => b.totalDistance - a.totalDistance);
  for (let i = 0; i < order.length; i += 1) order[i].position = i + 1;
  race.position = race.player.position;
  return order;
}

/** Total distance a car has covered, laps included, for positions and laps. */
function totalDistanceOf(race, car) {
  return car.distance + race.track.length;
}

/** The shortest signed gap between two distances along the looped track. */
function wrappedGap(track, a, b) {
  const half = track.length / 2;
  return ((((a - b + half) % track.length) + track.length) % track.length) - half;
}

/** One fixed step of the race: steering, speed, rivals, laps and the finish. */
export function stepRace(race, input, dt = STEP) {
  if (race.state === 'countdown') {
    race.time += dt;
    const lit = Math.min(
      COUNTDOWN.lights,
      Math.floor(race.time / COUNTDOWN.lightSeconds) + 1,
    );
    race.lights = lit;
    if (race.time >= COUNTDOWN.lights * COUNTDOWN.lightSeconds) {
      race.state = 'racing';
      race.time = COUNTDOWN.lights * COUNTDOWN.lightSeconds;
      for (const car of race.cars) car.lapStart = race.time;
    }
    return;
  }
  if (race.state !== 'racing') return;
  race.time += dt;

  const player = race.player;
  const playerSegment = findSegment(race.track, race.cameraZ + SEGMENT_LENGTH);
  const speedRatio = race.speed / MAX_SPEED;

  // Steering: sharper at low speed, and the road's curve drags the car outward.
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const steerPower = 2.6 * (0.35 + 0.65 * (1 - speedRatio));
  race.playerX += steer * steerPower * speedRatio * dt * 2.2;
  race.playerX -= dt * 2.1 * speedRatio * playerSegment.curve * 0.42;
  race.drifting = Math.abs(steer) > 0 && speedRatio > 0.55 && Math.abs(playerSegment.curve) > 1.5;
  if (race.drifting) race.skidTime += dt;
  else race.skidTime = 0;

  // Throttle, brake and nitro.
  const wantNitro = input.nitro && race.nitro > 0 && race.speed > MAX_SPEED * 0.25;
  if (wantNitro) race.nitro = Math.max(0, race.nitro - NITRO.drain * dt);
  else race.nitro = Math.min(NITRO.capacity, race.nitro + NITRO.refill * dt);
  const topSpeed = MAX_SPEED * (wantNitro ? 1.18 : 1);
  if (input.up) race.speed += (MAX_SPEED / 2.6) * dt * (wantNitro ? 1.35 : 1);
  else race.speed -= (MAX_SPEED / 7) * dt;
  if (input.down) race.speed -= (MAX_SPEED / 1.4) * dt;
  if (input.up && input.down) race.speed -= (MAX_SPEED / 2) * dt;

  // Off the road the car bogs down and shakes.
  race.offroad = Math.abs(race.playerX) > 1;
  if (race.offroad && race.speed > MAX_SPEED * OFFROAD_LIMIT) {
    race.speed -= (MAX_SPEED / 0.9) * dt;
  }
  race.speed = Math.max(0, Math.min(topSpeed, race.speed));
  race.playerX = Math.max(-2.4, Math.min(2.4, race.playerX));

  // Move the player along the track; distance never wraps, laps count from it.
  player.distance += race.speed * dt;
  player.z = player.distance;
  player.speed = race.speed;
  player.offset = race.playerX;
  player.totalDistance = totalDistanceOf(race, player);
  race.cameraZ = player.distance;
  crossLine(race, player);

  // The rivals drive their own race: hold a line, brake for corners, and stay
  // close enough that the field never strings out.
  const playerTotal = player.totalDistance;
  for (let i = 1; i < race.cars.length; i += 1) {
    const rival = race.cars[i];
    if (rival.finished) continue;
    const seg = findSegment(race.track, rival.distance + SEGMENT_LENGTH);
    const corner = Math.min(1, Math.abs(seg.curve) / 6);
    let target = MAX_SPEED * rival.skill * (1 - corner * 0.42);
    const gap = playerTotal - rival.totalDistance;
    if (gap > 9000) target *= 1.12;
    if (gap < -9000) target *= 0.94;
    rival.speed += (target - rival.speed) * Math.min(1, dt * 0.9);
    rival.wobble += dt;
    rival.targetOffset += (Math.sin(rival.wobble * 0.7 + i * 2.1) * 0.55 - rival.targetOffset) * dt * 0.4;
    rival.offset += (rival.targetOffset - rival.offset) * Math.min(1, dt * 2);
    rival.distance += rival.speed * dt;
    rival.z = rival.distance;
    rival.totalDistance = totalDistanceOf(race, rival);
    crossLine(race, rival);
  }

  // Bumping a rival costs speed, never a spin: arcade, not punishment.
  for (let i = 1; i < race.cars.length; i += 1) {
    const rival = race.cars[i];
    if (Math.abs(wrappedGap(race.track, rival.distance, player.distance)) < SEGMENT_LENGTH * 0.9
      && Math.abs(rival.offset - race.playerX) < 0.55) {
      race.speed *= 1 - 1.6 * dt;
      rival.speed *= 1 - 0.8 * dt;
      if (race.speed > MAX_SPEED * 0.4 && race.messageTime <= 0) {
        race.message = 'CONTACT!';
        race.messageTime = 1.2;
      }
    }
  }
  if (race.messageTime > 0) race.messageTime -= dt;

  computePositions(race);
  if (race.cars.filter((c) => c.finished).length >= 4 && !race.raceOver) {
    finishRace(race);
  }
}

/**
 * A car passing a multiple of the track length: a lap time, the next lap, or
 * the finish. Distance starts behind the line, so lap 1 ends at one lap length.
 */
function crossLine(race, car) {
  const lapNow = Math.max(1, Math.floor(car.distance / race.track.length) + 1);
  if (lapNow <= car.lap || car.finished) return;
  const lapTime = race.time - car.lapStart;
  car.lapTimes.push(lapTime);
  car.lapStart = race.time;
  if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
  if (car === race.player && (race.bestLap === null || lapTime < race.bestLap)) {
    race.bestLap = lapTime;
  }
  if (lapNow > LAPS) {
    car.finished = true;
    car.finishTime = race.time;
    if (car === race.player) {
      race.message = 'FINISH!';
      race.messageTime = 3;
    }
    return;
  }
  car.lap = lapNow;
  if (car === race.player) {
    race.message = car.lap === LAPS ? 'FINAL LAP' : `LAP ${car.lap}/${LAPS}`;
    race.messageTime = 2;
  }
}

/** The race is over: order the field and build the results table. */
function finishRace(race) {
  if (race.raceOver) return;
  race.raceOver = true;
  race.state = 'results';
  computePositions(race);
  const go = COUNTDOWN.lights * COUNTDOWN.lightSeconds;
  const order = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalDistance - a.totalDistance;
  });
  race.results = order.map((car, i) => ({
    place: i + 1,
    name: car.def.name,
    color: car.def.color,
    number: car.def.number,
    time: car.finished ? car.finishTime - go : null,
    finishTime: car.finishTime,
    bestLap: car.bestLap,
    laps: car.lapTimes.length,
    isPlayer: car === race.player,
  }));
  race.winner = race.results[0];
}
