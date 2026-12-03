// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The comet the player flies: a glowing orb with a tail, steered by thrust. */
export const PLAYER = {
  radius: 14,
  accel: 2600,
  maxSpeed: 430,
  drag: 2.6,
  invulnerable: 1.6,
  trail: 20,
};

/** Hulls (lives) at the start of a run, and nova bombs carried. */
export const LIVES = 3;
export const MAX_BOMBS = 3;

/** Star shards: the points. Eating them quickly in a row builds the combo. */
export const SHARD = {
  radius: 9,
  collectRadius: 30,
  points: 10,
  interval: 0.85,
  lifetime: 9,
};

/** Combo: each shard eaten inside the window raises the multiplier by one. */
export const COMBO = { window: 2.5, max: 8 };

/** Near miss: a rock that brushes past without touching pays for the risk. */
export const NEAR_MISS = { gap: 36, points: 5 };

/** Rocks: spawn rate and speed grow with the wave; hunters appear from wave 3. */
export const ROCK = {
  interval: 1.05,
  intervalScale: 0.9,
  minInterval: 0.32,
  speed: 150,
  speedPerWave: 16,
  maxSpeed: 330,
  minRadius: 15,
  maxRadius: 32,
  spinnerChance: 0.25,
  hunterChance: 0.14,
  hunterFromWave: 3,
};

/** A wave lasts this many seconds; difficulty stops growing at the last wave. */
export const WAVE = { seconds: 18, max: 12 };

/** Pickups: a shield ring absorbs one hit; a magnet ring pulls shards in. */
export const PICKUP = { interval: 14, magnetSeconds: 8, magnetRadius: 230 };

export const PALETTE = {
  spaceTop: '#0b1030',
  spaceBottom: '#05060f',
  nebulaPink: '#ff5da2',
  nebulaViolet: '#7b5cff',
  nebulaTeal: '#2ee6c8',
  comet: '#8ef6ff',
  cometCore: '#ffffff',
  shard: '#ffd166',
  rock: '#3a3348',
  rockDrifter: '#ff5d8f',
  rockSpinner: '#ff9f43',
  rockHunter: '#ff3b30',
  shield: '#4fc3f7',
  magnet: '#c77dff',
  text: '#eef1f5',
  muted: '#9aa3b8',
  danger: '#ff5d5d',
  panel: 'rgba(10, 14, 34, 0.72)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'nova-drift.best';
