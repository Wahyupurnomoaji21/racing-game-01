// Sunset Apex GP — the track: sections become road segments with curves and hills,
// each segment knowing where it sits in the world and which cars stand on it.

import { ROAD_WIDTH, SEGMENT_LENGTH, TRACKS } from './config.js';

/** Ease a value in and out over a section, so curves and hills arrive smoothly. */
export function easeInOut(start, end, t) {
  const eased = t * t * (3 - 2 * t);
  return start + (end - start) * eased;
}

/** One segment of road: its index, its curve, and its world position. */
function makeSegment(index, curve, y, lastY) {
  return {
    index,
    curve,
    p1: { world: { x: 0, y: lastY, z: index * SEGMENT_LENGTH }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (index + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
    sprites: [],
    cars: [],
    clip: 0,
    fog: 0,
    looped: false,
  };
}

/**
 * Build a track from one of the TRACKS definitions: lay the sections end to end,
 * easing each curve and hill in over its first half and out over its second, then
 * walk the segments once to give every point its world x (the road bends sideways
 * as it curves) and mark the start/finish segment.
 */
export function buildTrack(trackIndex) {
  const def = TRACKS[trackIndex];
  const segments = [];
  let y = 0;
  for (const [length, curve, hill] of def.sections) {
    const startY = y;
    const endY = startY + hill * SEGMENT_LENGTH;
    const total = length;
    for (let n = 0; n < total; n += 1) {
      const t = total === 1 ? 1 : n / (total - 1);
      const segCurve = easeInOut(0, curve, Math.min(1, t * 2)) - (t > 0.5 ? easeInOut(0, curve, (t - 0.5) * 2) : 0);
      const segY = easeInOut(startY, endY, t);
      segments.push(makeSegment(segments.length, segCurve, segY, y));
      y = segY;
    }
  }
  // Close the lap: the last segment must meet the first at the same height.
  const drop = segments[segments.length - 1].p2.world.y;
  for (const seg of segments) {
    seg.p1.world.y -= (drop * seg.index) / segments.length;
    seg.p2.world.y -= (drop * (seg.index + 1)) / segments.length;
  }
  // The segments' world x stays 0: the renderer bends the road sideways from
  // the curves as it draws, segment by segment, so a lateral position must
  // never be baked into the track (it would push the road off screen as the
  // race goes on). The minimap rebuilds the outline from the curves instead.
  const track = {
    def,
    segments,
    length: segments.length * SEGMENT_LENGTH,
    segmentCount: segments.length,
    startSegment: 0,
  };
  decorateTrack(track);
  return track;
}

/** Scatter trees, billboards and a grandstand along the track, deterministically. */
function decorateTrack(track) {
  let seed = 1234567;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const { segments } = track;
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (i % 3 === 0 && random() < 0.55) {
      seg.sprites.push({ kind: 'tree', offset: random() < 0.5 ? -1 - random() * 2.2 : 1 + random() * 2.2, variant: Math.floor(random() * 3) });
    }
    if (i % 47 === 0) {
      seg.sprites.push({ kind: 'billboard', offset: random() < 0.5 ? -2.6 : 2.6, text: 'APEX' });
    }
  }
  // A grandstand and a gantry watch the start/finish straight.
  for (let i = 2; i < 10; i += 1) {
    segments[i].sprites.push({ kind: 'stand', offset: -3.4, variant: 0 });
    segments[i].sprites.push({ kind: 'stand', offset: 3.4, variant: 1 });
  }
  segments[0].sprites.push({ kind: 'gantry', offset: 0, text: track.def.name });
}

/** The segment under world position z, wrapping around the lap. */
export function findSegment(track, z) {
  const wrapped = ((z % track.length) + track.length) % track.length;
  return track.segments[Math.floor(wrapped / SEGMENT_LENGTH)];
}

/**
 * The track's outline for the minimap: walk the segments once, accumulating
 * the curves sideways exactly as the renderer does, and return one {x, z}
 * point per segment.
 */
export function trackOutline(track) {
  const points = [];
  let x = 0;
  let dx = 0;
  for (const seg of track.segments) {
    points.push({ x, z: seg.p1.world.z });
    dx += seg.curve;
    x += dx;
  }
  return points;
}

/** How far along the track a z position is, as a fraction of one lap. */
export function lapFraction(track, z) {
  const wrapped = ((z % track.length) + track.length) % track.length;
  return wrapped / track.length;
}
