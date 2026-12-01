// Emberwild — the threats: wolves that hunt at night and keep clear of
// firelight, a rare bear by day, and the ambient deer and rabbits that flee.

import { WOLF, BEAR, WORLD } from './config.js';
import { nearestFire, isNight } from './world.js';

export function createEnemies() {
  return { wolves: [], bear: null, spawnedNight: 0 };
}

function spawnWolf(enemies, world, rng) {
  const angle = rng.next() * Math.PI * 2;
  const dist = 700;
  const x = Math.min(WORLD.width - 60, Math.max(60, world.playerX + Math.cos(angle) * dist));
  const y = Math.min(WORLD.height - 60, Math.max(60, world.playerY + Math.sin(angle) * dist));
  enemies.wolves.push({ x, y, hp: WOLF.health, maxHp: WOLF.health, attackTimer: 0, flash: 0, howl: 0 });
}

/** Spawn and steer the night's wolves. `rng` is the world's seeded generator. */
export function stepEnemies(enemies, world, player, dt, rng) {
  const night = isNight(world);
  if (night && enemies.spawnedNight < world.day) {
    // A fresh night: send in the pack.
    const count = Math.min(WOLF.spawnPerNight + Math.floor(world.day / 2), 6);
    for (let i = 0; i < count; i++) spawnWolf(enemies, { ...world, playerX: player.x, playerY: player.y }, rng);
    enemies.spawnedNight = world.day;
  }
  // The bear shows up from day 3, one at a time, in daylight.
  if (!night && world.day >= 3 && !enemies.bear && rng.next() < dt * 0.02) {
    const angle = rng.next() * Math.PI * 2;
    enemies.bear = {
      x: Math.min(WORLD.width - 60, Math.max(60, player.x + Math.cos(angle) * 600)),
      y: Math.min(WORLD.height - 60, Math.max(60, player.y + Math.sin(angle) * 600)),
      hp: BEAR.health, maxHp: BEAR.health, attackTimer: 0, flash: 0,
    };
  }
  const fire = nearestFire(world, player.x, player.y, WOLF.fearRadius);
  for (const w of enemies.wolves) {
    if (w.hp <= 0) continue;
    w.flash = Math.max(0, w.flash - dt * 4);
    w.attackTimer -= dt;
    const d = Math.hypot(player.x - w.x, player.y - w.y);
    // A lit campfire between the wolf and the player turns it away.
    const fireD = fire ? Math.hypot(fire.x - w.x, fire.y - w.y) : Infinity;
    let tx = player.x;
    let ty = player.y;
    if (fireD < WOLF.fearRadius) {
      // Circle the fire at a wary distance instead of closing in.
      const a = Math.atan2(w.y - fire.y, w.x - fire.x) + dt * 0.6;
      tx = fire.x + Math.cos(a) * (WOLF.fearRadius + 30);
      ty = fire.y + Math.sin(a) * (WOLF.fearRadius + 30);
    }
    const dd = Math.hypot(tx - w.x, ty - w.y);
    if (dd > 1) {
      w.x += ((tx - w.x) / dd) * WOLF.speed * dt;
      w.y += ((ty - w.y) / dd) * WOLF.speed * dt;
    }
    w.x = Math.min(WORLD.width - 40, Math.max(40, w.x));
    w.y = Math.min(WORLD.height - 40, Math.max(40, w.y));
    if (d < 40 && w.attackTimer <= 0) {
      w.attackTimer = WOLF.attackCooldown;
      return { hit: WOLF.damage, from: w };
    }
  }
  if (enemies.bear && enemies.bear.hp > 0) {
    const b = enemies.bear;
    b.flash = Math.max(0, b.flash - dt * 4);
    b.attackTimer -= dt;
    const d = Math.hypot(player.x - b.x, player.y - b.y);
    if (d < 500) {
      b.x += ((player.x - b.x) / d) * BEAR.speed * dt;
      b.y += ((player.y - b.y) / d) * BEAR.speed * dt;
      if (d < 52 && b.attackTimer <= 0) {
        b.attackTimer = BEAR.attackCooldown;
        return { hit: BEAR.damage, from: b };
      }
    } else if (rng.next() < dt * 0.1) {
      enemies.bear = null; // wandered off
    }
  }
  enemies.wolves = enemies.wolves.filter((w) => w.hp > 0);
  return null;
}

/** Ambient animals wander and flee the player. */
export function stepAnimals(world, player, dt) {
  for (const list of [world.deer, world.rabbits]) {
    for (const a of list) {
      const d = Math.hypot(player.x - a.x, player.y - a.y);
      if (d < 160) {
        // Flee!
        const ang = Math.atan2(a.y - player.y, a.x - player.x);
        a.x += Math.cos(ang) * a.speed * 2.2 * dt;
        a.y += Math.sin(ang) * a.speed * 2.2 * dt;
        a.dir = ang;
      } else if (a.pause > 0) {
        a.pause -= dt;
      } else {
        a.x += Math.cos(a.dir) * a.speed * dt;
        a.y += Math.sin(a.dir) * a.speed * dt;
        if (Math.random() < dt * 0.2) { a.dir = Math.random() * Math.PI * 2; a.pause = Math.random() * 2; }
      }
      a.x = Math.min(WORLD.width - 40, Math.max(40, a.x));
      a.y = Math.min(WORLD.height - 40, Math.max(40, a.y));
    }
  }
}
