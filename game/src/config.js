// Sunset Apex GP — every tuning number, palette and track layout in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** One road segment, in world units. */
export const SEGMENT_LENGTH = 200;
/** Half the road's width, in world units. */
export const ROAD_WIDTH = 2100;
/** Rumble strips, in world units, each side of the road. */
export const RUMBLE_WIDTH = 140;
/** Lanes drawn on the road surface. */
export const LANES = 3;
/** Camera height above the road, in world units. */
export const CAMERA_HEIGHT = 1080;
/** How far ahead the camera looks, in segments. */
export const DRAW_DISTANCE = 240;
/** Field of view: camera depth = 1 / tan(fov / 2). */
export const CAMERA_DEPTH = 0.84;
/** The player's top speed, in world units per second. */
export const MAX_SPEED = SEGMENT_LENGTH / STEP;
/** The speed shown at full throttle, in km/h. */
export const TOP_KMH = 312;
/** The player's top speed off the road, as a fraction of MAX_SPEED. */
export const OFFROAD_LIMIT = 0.34;
/** Seconds of nitro in the tank, and how fast it refills. */
export const NITRO = { capacity: 6, drain: 1, refill: 0.22 };
/** The race length, in laps. */
export const LAPS = 3;
/** Rivals on the grid besides the player. */
export const RIVAL_COUNT = 7;

/** Seconds the start lights show before GO. */
export const COUNTDOWN = { lights: 3, lightSeconds: 0.8 };

/** Where the best total time is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-apex-gp.best';

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** The eight cars on the grid: the player's car first, then the seven rivals. */
export const CARS = [
  { name: 'YOU', color: '#ffcf3d', dark: '#c78d00', trim: '#1c2433', number: '07' },
  { name: 'VEX', color: '#e5484d', dark: '#8f1d20', trim: '#241a1a', number: '11' },
  { name: 'NOVA', color: '#3d7bff', dark: '#1d3f9e', trim: '#101b2e', number: '23' },
  { name: 'ORCA', color: '#19c2a6', dark: '#0b6b5a', trim: '#0e1f1c', number: '44' },
  { name: 'JUNO', color: '#b45cff', dark: '#5f1d9e', trim: '#1d102e', number: '55' },
  { name: 'PIKE', color: '#ff7a1a', dark: '#9e4a05', trim: '#241407', number: '66' },
  { name: 'MIRA', color: '#f2f2f2', dark: '#8a8f98', trim: '#20242b', number: '88' },
  { name: 'KOBO', color: '#7ee081', dark: '#2f7a33', trim: '#10240f', number: '99' },
];

/**
 * One track: its palette, its road sections and its scenery.
 * A section is [segments, curve, hill]: curve bends the road (positive bends right),
 * hill lifts it (positive lifts the road up). Lengths are in segments.
 */
export const TRACKS = [
  {
    id: 'sunset-coast',
    name: 'SUNSET COAST',
    tagline: 'Golden-hour sweepers along the cliffs',
    difficulty: 'Balanced',
    sections: [
      [115, 0, 0], [138, 2, 6], [138, 0, -4], [115, -3, 0], [138, 0, 8],
      [115, 4, 0], [138, 0, -8], [115, -2, 4], [138, 0, 0], [115, 3, -6],
      [138, 0, 6], [115, -4, 0], [138, 0, -4], [115, 2, 0], [138, 0, 0],
    ],
    sky: { top: '#2b1a5e', mid: '#b83a5e', low: '#ff9a4d', sun: '#ffd76a', sunY: 0.30 },
    ground: { near: '#3a2b4d', far: '#241a33' },
    road: { light: '#4a4a55', dark: '#44404e', lane: '#e8e6da' },
    grass: { light: '#c97e2e', dark: '#b96a24' },
    fog: 'rgba(255, 154, 77, 0.16)',
    mountains: ['#5e2f63', '#472548', '#33203e'],
    trees: ['#2f6b34', '#3c7d3a', '#245c2c'],
  },
  {
    id: 'pine-ridge',
    name: 'PINE RIDGE',
    tagline: 'Tight mountain hairpins under a blue sky',
    difficulty: 'Technical',
    sections: [
      [110, 0, 0], [110, 4, 10], [110, -5, -6], [110, 0, 12], [110, 5, 0],
      [110, -4, -10], [110, 0, 6], [110, 6, 0], [110, -6, 8], [110, 0, -12],
      [110, 3, 0], [110, -3, 6], [110, 0, 0], [110, 4, -6], [110, 0, 0],
    ],
    sky: { top: '#1f6fd6', mid: '#7db8ee', low: '#d9edff', sun: '#fff3b0', sunY: 0.22 },
    ground: { near: '#2c4a2e', far: '#1d3320' },
    road: { light: '#4d4d4d', dark: '#474747', lane: '#f5f2e6' },
    grass: { light: '#3e7a35', dark: '#356b2e' },
    fog: 'rgba(125, 184, 238, 0.12)',
    mountains: ['#3a5a78', '#2c4a66', '#22394f'],
    trees: ['#1f5c26', '#2a7031', '#17451d'],
  },
  {
    id: 'neon-night',
    name: 'NEON NIGHT',
    tagline: 'Long straights and hairpins at night',
    difficulty: 'Fast',
    sections: [
      [207, 0, 0], [92, 0, 4], [115, -6, 0], [207, 0, 0], [92, 6, -4],
      [115, 0, 0], [207, 0, 6], [92, -5, 0], [115, 0, -6], [207, 0, 0],
      [92, 5, 0], [115, 0, 4], [207, 0, 0], [92, -6, 0], [138, 0, 0],
    ],
    sky: { top: '#060614', mid: '#141033', low: '#2c1650', sun: '#ffe9a8', sunY: 0.26 },
    ground: { near: '#17142a', far: '#0d0b1c' },
    road: { light: '#3a3a48', dark: '#34343f', lane: '#8ef6ff' },
    grass: { light: '#1d1a33', dark: '#181530' },
    fog: 'rgba(44, 22, 80, 0.20)',
    mountains: ['#241a4d', '#1a1438', '#120e28'],
    trees: ['#0f2b4d', '#123a5e', '#0b2038'],
  },
];
