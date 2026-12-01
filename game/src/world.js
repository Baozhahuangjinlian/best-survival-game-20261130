// Emberwild — the island: terrain, resource nodes, built structures and the
// day/night clock. Resources regrow slowly so the island never runs dry.

import { WORLD, RESOURCE, DAY, CRAFT } from './config.js';
import { makeRng } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';

const NODE_COUNTS = { tree: 46, rock: 26, bush: 30, grass: 40 };

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    time: 0, // seconds since dawn of day 1
    day: 1,
    nodes: [],
    structures: [], // { kind: 'campfire'|'shelter'|'signal', x, y, lit, fuel }
    weather: { rain: 0, target: 0 }, // 0..1 rain strength, drifts
    deer: [],
    rabbits: [],
  };
  // Scatter resource nodes, keeping the spawn clearing in the middle free.
  const kinds = Object.keys(NODE_COUNTS);
  for (const kind of kinds) {
    for (let i = 0; i < NODE_COUNTS[kind]; i++) {
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 20 && !ok; tries++) {
        x = rng.range(90, WORLD.width - 90);
        y = rng.range(90, WORLD.height - 90);
        ok = Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) > 130;
        if (ok) {
          for (const n of world.nodes) {
            if (Math.hypot(n.x - x, n.y - y) < 70) { ok = false; break; }
          }
        }
      }
      const spec = RESOURCE[kind];
      world.nodes.push({ kind, x, y, hp: spec.hp, maxHp: spec.hp, radius: spec.radius, sway: rng.range(0, Math.PI * 2) });
    }
  }
  // Ambient animals: deer and rabbits that wander and flee the player.
  for (let i = 0; i < 6; i++) {
    world.deer.push({ x: rng.range(200, WORLD.width - 200), y: rng.range(200, WORLD.height - 200), dir: rng.range(0, Math.PI * 2), speed: 34, pause: rng.range(0, 3) });
  }
  for (let i = 0; i < 8; i++) {
    world.rabbits.push({ x: rng.range(200, WORLD.width - 200), y: rng.range(200, WORLD.height - 200), dir: rng.range(0, Math.PI * 2), speed: 60, pause: rng.range(0, 2) });
  }
  return world;
}

/** Seconds into the current day (0..day+night), and whether it is night. */
export function dayTime(world) {
  const cycle = DAY.daySeconds + DAY.nightSeconds;
  return world.time % cycle;
}
export function isNight(world) {
  return dayTime(world) >= DAY.daySeconds;
}
/** 0 = full daylight, 1 = deepest night. Smooth at dawn and dusk. */
export function darkness(world) {
  const t = dayTime(world);
  const dusk = 8; // seconds to fade in/out
  if (t < DAY.daySeconds - dusk) return 0;
  if (t < DAY.daySeconds) return (t - (DAY.daySeconds - dusk)) / dusk;
  if (t < DAY.daySeconds + DAY.nightSeconds - dusk) return 1;
  return 1 - (t - (DAY.daySeconds + DAY.nightSeconds - dusk)) / dusk;
}

/** Advance the clock; returns true on a new dawn. */
export function stepWorld(world, dt) {
  const before = world.day;
  world.time += dt;
  const cycle = DAY.daySeconds + DAY.nightSeconds;
  world.day = Math.floor(world.time / cycle) + 1;
  // Weather drifts: rain comes and goes.
  const rng = makeRng(Math.floor(world.time * 2) + world.seed);
  if (rng.next() < 0.01) world.weather.target = rng.next() < 0.35 ? rng.range(0.3, 0.9) : 0;
  world.weather.rain += (world.weather.target - world.weather.rain) * dt * 0.2;
  // Burn campfire fuel slowly; a fire with no fuel goes out.
  for (const s of world.structures) {
    if (s.kind === 'campfire' && s.lit) {
      s.fuel -= dt;
      if (s.fuel <= 0) s.lit = false;
    }
  }
  // Regrow: a harvested node sprouts again after a while.
  for (const n of world.nodes) {
    if (n.hp <= 0) {
      n.regrow = (n.regrow ?? 0) + dt;
      if (n.regrow > 45) {
        n.hp = n.maxHp;
        n.regrow = 0;
      }
    }
  }
  return world.day > before;
}

/** The nearest resource node within `range` of (x, y), or null. */
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

/** The nearest lit fire within `range` of (x, y), or null. */
export function nearestFire(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const s of world.structures) {
    if (!s.lit) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

/** Build a structure if the inventory can pay for it. Returns the structure or null. */
export function buildStructure(world, inv, kind, x, y) {
  const recipe = CRAFT[kind];
  if (!recipe) return null;
  for (const [item, need] of Object.entries(recipe)) {
    if (item === 'label' || item === 'hint') continue;
    if ((inv[item] ?? 0) < need) return null;
  }
  for (const [item, need] of Object.entries(recipe)) {
    if (item === 'label' || item === 'hint') continue;
    inv[item] -= need;
  }
  const s = { kind, x, y, lit: kind !== 'shelter', fuel: kind === 'campfire' ? 120 : Infinity };
  world.structures.push(s);
  return s;
}
