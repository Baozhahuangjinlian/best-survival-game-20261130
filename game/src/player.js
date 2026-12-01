// Emberwild — the survivor: movement, health, hunger, warmth, gathering and
// attacking. Hunger drains always; cold bites at night away from fire; an
// empty stomach or a frozen body drains health.

import { PLAYER, WORLD, RESOURCE, CRAFT } from './config.js';
import { nearestNode, nearestFire, isNight, buildStructure } from './world.js';

export function createPlayer() {
  return {
    x: WORLD.width / 2,
    y: WORLD.height / 2,
    vx: 0,
    vy: 0,
    face: 1, // 1 = right, -1 = left
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    inv: { wood: 0, stone: 0, berry: 2, fiber: 0, torch: 0 },
    gatherTimer: 0,
    attackTimer: 0,
    hurtTimer: 0,
    swing: 0, // axe swing animation 0..1
    torchLit: false,
    moving: false,
    steps: 0,
  };
}

export function movePlayer(p, dx, dy, dt) {
  const len = Math.hypot(dx, dy);
  if (len > 0.01) {
    const nx = dx / len;
    const ny = dy / len;
    p.x = Math.min(WORLD.width - 40, Math.max(40, p.x + nx * PLAYER.speed * dt));
    p.y = Math.min(WORLD.height - 40, Math.max(40, p.y + ny * PLAYER.speed * dt));
    p.face = nx !== 0 ? Math.sign(nx) : p.face;
    p.moving = true;
    p.steps += dt;
  } else {
    p.moving = false;
  }
}

/** Per-second needs. Returns 'starving' | 'freezing' | null for the HUD. */
export function stepNeeds(p, world, dt) {
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
  const fire = nearestFire(world, p.x, p.y, 200);
  if (isNight(world)) {
    if (fire) p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + PLAYER.warmthRegenFire * dt);
    else if (p.torchLit) p.warmth = Math.max(0, p.warmth - PLAYER.warmthDrainNight * dt * 0.4);
    else p.warmth = Math.max(0, p.warmth - PLAYER.warmthDrainNight * dt);
  } else {
    p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + PLAYER.warmthRegenFire * dt * 0.5);
  }
  let flag = null;
  if (p.hunger <= 0) {
    p.health = Math.max(0, p.health - PLAYER.starveDamage * dt);
    flag = 'starving';
  }
  if (p.warmth <= 0) {
    p.health = Math.max(0, p.health - PLAYER.freezeDamage * dt);
    flag = 'freezing';
  }
  return flag;
}

export function eatBerry(p) {
  if (p.inv.berry <= 0) return false;
  p.inv.berry -= 1;
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + PLAYER.berryHunger);
  p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.eatHeal);
  return true;
}

export function hurtPlayer(p, amount) {
  if (p.hurtTimer > 0) return;
  p.health = Math.max(0, p.health - amount);
  p.hurtTimer = 0.6;
}

/**
 * Gather from the nearest node in range. Returns the item gained, or null.
 * One swing per gatherCooldown; a node takes its hp in swings.
 */
export function gather(p, world, dt) {
  p.gatherTimer -= dt;
  if (p.gatherTimer > 0) return null;
  const node = nearestNode(world, p.x, p.y, PLAYER.gatherRange);
  if (!node) return null;
  p.gatherTimer = PLAYER.gatherCooldown;
  p.swing = 1;
  node.hp -= 1;
  node.shake = 1;
  if (node.hp <= 0) {
    const spec = RESOURCE[node.kind];
    p.inv[spec.item] = (p.inv[spec.item] ?? 0) + spec.yield;
    return spec.item;
  }
  return 'hit';
}

/** Swing the axe at a wolf/bear in range. Returns the enemy hit, or null. */
export function attack(p, enemies, dt) {
  p.attackTimer -= dt;
  if (p.attackTimer > 0) return null;
  p.attackTimer = PLAYER.attackCooldown;
  p.swing = 1;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < PLAYER.attackRange + e.radius) {
      e.hp -= PLAYER.attackDamage;
      e.flash = 1;
      return e;
    }
  }
  return null;
}

/** Try to build `kind` at the player's feet. Returns the structure or null.
 * The build spot is nudged to the first clear patch around the player, so a
 * campfire never lands inside a tree and hides the player standing by it. */
export function build(p, world, kind) {
  const spots = [[46, 30], [0, 64], [-46, 30], [64, 0], [-64, 0], [0, -64], [46, -40], [-46, -40]];
  for (const [dx, dy] of spots) {
    const x = p.x + dx;
    const y = p.y + dy;
    let clear = true;
    for (const n of world.nodes) {
      if (n.kind === 'tree' && n.hp > 0 && Math.hypot(n.x - x, n.y - y) < 60) { clear = false; break; }
    }
    if (clear) return buildStructure(world, p.inv, kind, x, y);
  }
  return buildStructure(world, p.inv, kind, p.x + p.face * 46, p.y + 30);
}

export function canAfford(p, kind) {
  const recipe = CRAFT[kind];
  for (const [item, need] of Object.entries(recipe)) {
    if (item === 'label' || item === 'hint') continue;
    if ((p.inv[item] ?? 0) < need) return false;
  }
  return true;
}
