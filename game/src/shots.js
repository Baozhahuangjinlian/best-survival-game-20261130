// Emberwild — the screenshot scenes behind ?shot=cover|night|craft|wolf.
// Each one plays the real rules forward from a fresh seeded world, steered
// by a careful autopilot, so every frame is what a short real game looks
// like and the same seed always gives the same frame. The pilot plays the
// way a good player would: gather by day, raise a campfire before dusk, and
// hold the firelight at night instead of chasing wolves into the dark.

import { STEP, DAY } from './config.js';
import { SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;

function isNightAt(world) {
  return world.time % (DAY.daySeconds + DAY.nightSeconds) >= DAY.daySeconds;
}

/** Steer the player one step: gather, build, eat, or fight. */
function autopilot(state) {
  const { player, world, enemies } = state;
  const night = isNightAt(world);
  const fire = world.structures.find((s) => s.kind === 'campfire');
  const t = world.time % (DAY.daySeconds + DAY.nightSeconds);
  // Hurt and hungry: eat a berry.
  if (player.health < 65 && player.inv.berry > 0) return { move: { dx: 0, dy: 0 }, eat: true };
  // A wolf right on top of the player: swing at it, never chase it.
  let threat = null;
  let threatD = 70;
  for (const w of enemies.wolves) {
    const d = Math.hypot(w.x - player.x, w.y - player.y);
    if (d < threatD) { threat = w; threatD = d; }
  }
  if (threat) return { move: { dx: 0, dy: 0 }, attack: true };
  // Before dusk, with the makings of a fire: build it now, not in the dark.
  if (!fire && player.inv.wood >= 3 && player.inv.stone >= 2 && (night || t > DAY.daySeconds - 15)) {
    return { move: { dx: 0, dy: 0 }, build: 'campfire' };
  }
  // At night with a fire: hold the firelight.
  if (night && fire) {
    const d = Math.hypot(fire.x - player.x, fire.y - player.y);
    if (d > 55) {
      return { move: { dx: (fire.x - player.x) / d, dy: (fire.y - player.y) / d } };
    }
    return { move: { dx: 0, dy: 0 } };
  }
  // Otherwise gather the nearest node.
  let best = null;
  let bestD = Infinity;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - player.x, n.y - player.y);
    if (d < bestD) { best = n; bestD = d; }
  }
  if (best) {
    if (bestD > 55) {
      return { move: { dx: (best.x - player.x) / bestD, dy: (best.y - player.y) / bestD }, gather: false };
    }
    return { move: { dx: 0, dy: 0 }, gather: true };
  }
  return { move: { dx: 0, dy: 0 } };
}

/**
 * Set the game to the named scene and return the screen to draw.
 * cover: daytime, a few gathers in, HUD full. night: first night, campfire
 * lit, a wolf at the edge of the light. craft: build menu open in daylight.
 * wolf: deep night, wolves circling the fire, player holding the light.
 */
export function stageShot(name, state) {
  const step = state.step;
  const runFor = (seconds, pilot) => {
    const steps = Math.floor(seconds / SAMPLE);
    for (let i = 0; i < steps; i++) {
      const action = pilot ? autopilot(state) : { move: { dx: 0, dy: 0 } };
      step(action, SAMPLE);
      if (state.screen !== SCREEN_PLAY) break;
    }
  };
  if (name === 'night') {
    // Play to the middle of the first night with a fire going.
    runFor(DAY.daySeconds + 20, true);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'wolf') {
    // Deep into the first night: wolves circling the firelight.
    runFor(DAY.daySeconds + 38, true);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'craft') {
    runFor(24, true);
    state.ui = 'build';
    return { screen: SCREEN_PLAY };
  }
  // cover: a bright morning, wood and berries already gathered.
  runFor(22, true);
  return { screen: SCREEN_PLAY };
}
