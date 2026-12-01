// Emberwild — every tuning number and colour in one place.
// The world is a fixed 2400x1500 island; the renderer shows a 1280x720 window
// on it and the camera follows the player, so no rule depends on screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1500 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 75 s of daylight, 45 s of night. */
export const DAY = { daySeconds: 75, nightSeconds: 45 };
export const WIN_DAY = 5; // survive to dawn of day 5 with the signal fire lit to win

export const PLAYER = {
  radius: 16,
  speed: 230,
  attackRange: 64,
  attackDamage: 34,
  attackCooldown: 0.45,
  gatherRange: 72,
  gatherCooldown: 0.4,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  hungerDrain: 100 / 200, // per second
  warmthDrainNight: 100 / 90, // per second at night away from fire
  warmthRegenFire: 100 / 20, // per second near a fire
  starveDamage: 3, // health per second at hunger 0
  freezeDamage: 4, // health per second at warmth 0
  eatHeal: 12, // health restored by eating berries
  berryHunger: 34, // hunger restored by eating berries
};

export const RESOURCE = {
  tree: { hp: 3, yield: 2, item: 'wood', radius: 26 },
  rock: { hp: 3, yield: 2, item: 'stone', radius: 24 },
  bush: { hp: 2, yield: 3, item: 'berry', radius: 20 },
  grass: { hp: 1, yield: 2, item: 'fiber', radius: 16 },
};

export const CRAFT = {
  campfire: { wood: 3, stone: 2, label: 'Campfire', hint: 'Light, warmth, keeps wolves back' },
  torch: { wood: 1, fiber: 1, label: 'Torch', hint: 'Carry light into the dark' },
  shelter: { wood: 5, fiber: 3, label: 'Shelter', hint: 'Sleep to heal through the night' },
  signal: { wood: 8, stone: 4, label: 'Signal fire', hint: 'Light it and survive the night to be rescued' },
};

export const WOLF = {
  radius: 18,
  speed: 165,
  damage: 7,
  attackCooldown: 0.9,
  health: 60,
  fearRadius: 170, // will not enter this far of a lit campfire
  spawnPerNight: 3,
};

export const BEAR = {
  radius: 26,
  speed: 120,
  damage: 22,
  attackCooldown: 1.2,
  health: 220,
};

export const ITEMS = ['wood', 'stone', 'berry', 'fiber', 'torch'];

export const PALETTE = {
  // day
  daySky: '#8ec9ee',
  dayGrass: '#69a84f',
  dayGrassDark: '#558a3e',
  dayDirt: '#a67c52',
  dayWater: '#4f9fd8',
  // night
  nightSky: '#0d1526',
  nightGrass: '#2c4a2e',
  nightGrassDark: '#223a24',
  // shared
  tree: '#2f6b2f',
  treeTrunk: '#6b4a2f',
  rock: '#8d8d94',
  bush: '#3f7d3a',
  berry: '#d94f6b',
  grassTuft: '#7fb069',
  fire: '#ff9d2e',
  fireCore: '#ffd94d',
  player: '#e2574c',
  playerSkin: '#f2c79b',
  wolf: '#5b6470',
  wolfEye: '#ff5a4e',
  bear: '#5d4037',
  deer: '#a9805a',
  rabbit: '#cfc4b0',
  hudPanel: 'rgba(20, 26, 20, 0.72)',
  hudText: '#f5efdf',
  hudAccent: '#ffd94d',
  danger: '#ff5a4e',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
