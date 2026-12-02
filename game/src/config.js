// Ember Ridge Grand Prix — configuration: track shape, cars, physics constants.
// Everything here is original: our own track, names, colours and numbers.

export const GAME = {
  laps: 3,
  checkpoints: 3,          // quarter / half / three-quarter marks of the loop
  roadHalfWidth: 58,       // half the drivable asphalt width, world units
  runoff: 34,              // gravel strip outside the asphalt before the wall
  maxSpeed: 620,           // world units / second at full throttle on asphalt
  maxSpeedOffroad: 240,    // gravel cap
  accel: 420,              // units / s^2
  brake: 760,
  reverseMax: 180,
  drag: 0.55,              // per-second speed decay on asphalt
  offroadDrag: 2.4,
  steerRate: 2.6,          // radians / second at full lock, scaled by speed
  grip: 8.0,
};

export const TRACK_NAME = 'Cinder Loop';
export const TRACK_CORNERS = 12;

// Closed-loop control points for the Cinder Loop (world units, y grows downwards).
// A ridge circuit: long start straight, hairpin, S-curves, a sweeping bowl, a tight infield.
export const CONTROL_POINTS = [
  { x: -150, y: -720 },
  { x: 420, y: -780 },
  { x: 900, y: -640 },
  { x: 1120, y: -280 },
  { x: 980, y: 120 },
  { x: 1150, y: 520 },
  { x: 820, y: 820 },
  { x: 320, y: 760 },
  { x: -80, y: 920 },
  { x: -620, y: 780 },
  { x: -980, y: 460 },
  { x: -1120, y: 40 },
  { x: -920, y: -420 },
  { x: -520, y: -660 },
];

// The six-car field. The player is RAZ (crimson). Rivals are original characters.
export const DRIVERS = [
  { name: 'RAZ',  color: '#e8352c', dark: '#8f130c', number: 7,  skill: 1.00, player: true },
  { name: 'VOLT', color: '#ffd23e', dark: '#a67c00', number: 11, skill: 0.985, player: false },
  { name: 'MIRA', color: '#2fd4c4', dark: '#0d6e64', number: 23, skill: 0.965, player: false },
  { name: 'JUNO', color: '#ff7a2f', dark: '#a34a08', number: 44, skill: 0.945, player: false },
  { name: 'KAI',  color: '#9b6bff', dark: '#4d2a9e', number: 5,  skill: 0.925, player: false },
  { name: 'NOVA', color: '#59d867', dark: '#1e7a2a', number: 91, skill: 0.905, player: false },
];

export const COLORS = {
  grassA: '#4d7a35',
  grassB: '#436e2e',
  gravel: '#a08b62',
  asphalt: '#3a3a40',
  asphaltEdge: '#2c2c31',
  kerbRed: '#d8402e',
  kerbWhite: '#f2ede2',
  line: '#f5f0dc',
  startLine: '#ffffff',
  sky: '#2b1a12',
  dust: 'rgba(214, 186, 140, 0.55)',
  spark: '#ffd76a',
};
