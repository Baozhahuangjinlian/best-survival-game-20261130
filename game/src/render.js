// Emberwild — everything the player sees: the island, the day/night light,
// the fire glow, the rain, and the HUD in the same hand-drawn art.

import { VIEW, WORLD, DAY, PALETTE, FONT, WIN_DAY } from './config.js';
import { darkness, isNight, dayTime } from './world.js';
import { ITEM_INFO, recipeList } from './inventory.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

function camera(player) {
  return {
    x: clamp(player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

/** Draw the island floor: grass with patches, a pond, dirt clearings. */
function drawGround(ctx, cam, world, time) {
  const night = darkness(world);
  const grass = mixColor(PALETTE.dayGrass, PALETTE.nightGrass, night);
  const grassDark = mixColor(PALETTE.dayGrassDark, PALETTE.nightGrassDark, night);
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Grass tuft speckles, placed by a fixed hash so they never flicker.
  for (let i = 0; i < 260; i++) {
    const hx = (i * 733) % WORLD.width;
    const hy = (i * 911) % WORLD.height;
    const sx = hx - cam.x;
    const sy = hy - cam.y;
    if (sx < -10 || sx > VIEW.width + 10 || sy < -10 || sy > VIEW.height + 10) continue;
    ctx.fillStyle = (i % 3 === 0) ? grassDark : grass;
    ctx.fillRect(sx, sy, 14 + (i % 5) * 3, 8 + (i % 4) * 2);
  }
  // A pond in the north-west, dirt clearings near spawn.
  drawPond(ctx, cam, 330, 260, 150, 95, night);
  ctx.fillStyle = mixColor(PALETTE.dayDirt, '#4a3826', night);
  ctx.beginPath(); ctx.ellipse(WORLD.width / 2 - cam.x, WORLD.height / 2 - cam.y, 130, 90, 0, 0, Math.PI * 2); ctx.fill();
}

function drawPond(ctx, cam, x, y, rx, ry, night) {
  ctx.fillStyle = night > 0.5 ? '#16283e' : PALETTE.dayWater;
  ctx.beginPath(); ctx.ellipse(x - cam.x, y - cam.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x - cam.x, y - cam.y, rx - 14, ry - 10, 0, 0.3, 2.2); ctx.stroke();
}

function mixColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

function drawTree(ctx, n, cam, time) {
  const sx = n.x - cam.x;
  const sy = n.y - cam.y;
  const sway = Math.sin(time * 1.2 + n.sway) * 3;
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(sx - 5, sy - 6, 10, 22);
  ctx.fillStyle = n.hp <= 0 ? '#5a6b4a' : PALETTE.tree;
  ctx.beginPath();
  ctx.moveTo(sx + sway - 26, sy - 4);
  ctx.lineTo(sx + sway, sy - 62);
  ctx.lineTo(sx + sway + 26, sy - 4);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + sway - 20, sy - 26);
  ctx.lineTo(sx + sway, sy - 78);
  ctx.lineTo(sx + sway + 20, sy - 26);
  ctx.closePath(); ctx.fill();
  if (n.hp > 0 && n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(sx - 14, sy - 88, 28, 5);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(sx - 14, sy - 88, 28 * (n.hp / n.maxHp), 5);
  }
}

function drawRock(ctx, n, cam) {
  const sx = n.x - cam.x;
  const sy = n.y - cam.y;
  ctx.fillStyle = n.hp <= 0 ? '#6a6a72' : PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(sx - 22, sy + 8); ctx.lineTo(sx - 14, sy - 18); ctx.lineTo(sx + 8, sy - 22); ctx.lineTo(sx + 22, sy - 2); ctx.lineTo(sx + 12, sy + 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.moveTo(sx - 14, sy - 18); ctx.lineTo(sx + 8, sy - 22); ctx.lineTo(sx + 2, sy - 6); ctx.closePath(); ctx.fill();
}

function drawBush(ctx, n, cam) {
  const sx = n.x - cam.x;
  const sy = n.y - cam.y;
  ctx.fillStyle = PALETTE.bush;
  ctx.beginPath(); ctx.arc(sx - 10, sy, 13, 0, Math.PI * 2); ctx.arc(sx + 10, sy, 13, 0, Math.PI * 2); ctx.arc(sx, sy - 10, 14, 0, Math.PI * 2); ctx.fill();
  if (n.hp > 0) {
    ctx.fillStyle = PALETTE.berry;
    for (const [dx, dy] of [[-8, -4], [6, -8], [10, 4], [-2, 6]]) {
      ctx.beginPath(); ctx.arc(sx + dx, sy + dy, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawGrassTuft(ctx, n, cam, time) {
  const sx = n.x - cam.x;
  const sy = n.y - cam.y;
  const sway = Math.sin(time * 2 + n.sway) * 2;
  ctx.strokeStyle = n.hp <= 0 ? '#5a6b4a' : PALETTE.grassTuft;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx - 8, sy); ctx.lineTo(sx - 10 + sway, sy - 16);
  ctx.moveTo(sx, sy); ctx.lineTo(sx + sway, sy - 20);
  ctx.moveTo(sx + 8, sy); ctx.lineTo(sx + 10 + sway, sy - 15);
  ctx.stroke();
}

function drawFire(ctx, x, y, scale, time, kind) {
  const flick = 1 + Math.sin(time * 9 + x) * 0.12 + Math.sin(time * 23) * 0.06;
  // Glow.
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 150 * scale * flick);
  glow.addColorStop(0, 'rgba(255, 170, 60, 0.55)');
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 160 * scale, y - 160 * scale, 320 * scale, 320 * scale);
  // Logs.
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x - 18 * scale, y + 8); ctx.lineTo(x + 18 * scale, y - 4); ctx.moveTo(x - 18 * scale, y - 4); ctx.lineTo(x + 18 * scale, y + 8); ctx.stroke();
  // Flame.
  const h = (kind === 'signal' ? 52 : 34) * scale * flick;
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.moveTo(x - 14 * scale, y);
  ctx.quadraticCurveTo(x - 18 * scale, y - h * 0.7, x, y - h);
  ctx.quadraticCurveTo(x + 18 * scale, y - h * 0.7, x + 14 * scale, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.moveTo(x - 7 * scale, y);
  ctx.quadraticCurveTo(x - 9 * scale, y - h * 0.4, x, y - h * 0.55);
  ctx.quadraticCurveTo(x + 9 * scale, y - h * 0.4, x + 7 * scale, y);
  ctx.closePath(); ctx.fill();
}

function drawShelter(ctx, s, cam) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  ctx.fillStyle = '#8a6b45';
  ctx.beginPath();
  ctx.moveTo(sx - 42, sy + 18); ctx.lineTo(sx, sy - 34); ctx.lineTo(sx + 42, sy + 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(sx - 42, sy + 14, 84, 8);
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath(); ctx.moveTo(sx - 12, sy + 16); ctx.lineTo(sx, sy - 8); ctx.lineTo(sx + 12, sy + 16); ctx.closePath(); ctx.fill();
}

function drawWolf(ctx, w, cam, time) {
  const sx = w.x - cam.x;
  const sy = w.y - cam.y;
  ctx.fillStyle = w.flash > 0 ? '#ff8a7a' : PALETTE.wolf;
  // Body, head, ears, tail.
  ctx.beginPath(); ctx.ellipse(sx, sy, 24, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + 22, sy - 6, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(sx + 16, sy - 14); ctx.lineTo(sx + 20, sy - 24); ctx.lineTo(sx + 25, sy - 14); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(sx - 22, sy - 4); ctx.lineTo(sx - 36, sy - 14 + Math.sin(time * 3) * 3); ctx.lineTo(sx - 24, sy + 4); ctx.closePath(); ctx.fill();
  // Legs, animated.
  const step = Math.sin(time * 10) * 4;
  ctx.strokeStyle = PALETTE.wolf;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx - 14, sy + 10); ctx.lineTo(sx - 14 + step, sy + 20);
  ctx.moveTo(sx + 14, sy + 10); ctx.lineTo(sx + 14 - step, sy + 20);
  ctx.stroke();
  // Eyes.
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath(); ctx.arc(sx + 25, sy - 8, 2.5, 0, Math.PI * 2); ctx.fill();
}

function drawBear(ctx, b, cam) {
  const sx = b.x - cam.x;
  const sy = b.y - cam.y;
  ctx.fillStyle = b.flash > 0 ? '#a1887f' : PALETTE.bear;
  ctx.beginPath(); ctx.ellipse(sx, sy, 30, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + 28, sy - 10, 14, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + 20, sy - 22, 6, 0, Math.PI * 2); ctx.arc(sx + 34, sy - 22, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8a65';
  ctx.beginPath(); ctx.arc(sx + 32, sy - 8, 2.5, 0, Math.PI * 2); ctx.fill();
}

function drawDeer(ctx, a, cam) {
  const sx = a.x - cam.x;
  const sy = a.y - cam.y;
  ctx.fillStyle = PALETTE.deer;
  ctx.beginPath(); ctx.ellipse(sx, sy, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + 18, sy - 8, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6d4c2f';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(sx + 16, sy - 14); ctx.lineTo(sx + 12, sy - 26); ctx.moveTo(sx + 20, sy - 14); ctx.lineTo(sx + 24, sy - 26); ctx.stroke();
}

function drawRabbit(ctx, a, cam) {
  const sx = a.x - cam.x;
  const sy = a.y - cam.y;
  ctx.fillStyle = PALETTE.rabbit;
  ctx.beginPath(); ctx.ellipse(sx, sy, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(sx + 8, sy - 12, 3, 7, 0.3, 0, Math.PI * 2); ctx.fill();
}

function drawPlayer(ctx, p, cam, time) {
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.steps * 14) * 3 : 0;
  const swing = p.swing > 0 ? Math.sin((1 - p.swing) * Math.PI) * 0.9 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 14, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Body: a hooded survivor in a red cloak.
  ctx.fillStyle = p.hurtTimer > 0 && Math.floor(time * 12) % 2 === 0 ? '#ffffff' : PALETTE.player;
  ctx.beginPath(); ctx.arc(sx, sy + bob - 4, 15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(sx - 15, sy + 12); ctx.lineTo(sx, sy - 16 + bob); ctx.lineTo(sx + 15, sy + 12); ctx.closePath(); ctx.fill();
  // Face.
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath(); ctx.arc(sx + p.face * 5, sy - 6 + bob, 7, 0, Math.PI * 2); ctx.fill();
  // Axe, swinging when gathering or attacking.
  ctx.save();
  ctx.translate(sx + p.face * 14, sy + bob);
  ctx.rotate(p.face * (0.5 + swing * 1.6));
  ctx.strokeStyle = '#8a6b45';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(p.face * 20, -8); ctx.stroke();
  ctx.fillStyle = '#cfd8dc';
  ctx.beginPath(); ctx.moveTo(p.face * 20, -14); ctx.lineTo(p.face * 30, -6); ctx.lineTo(p.face * 20, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Torch glow if lit.
  if (p.torchLit) {
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 120);
    glow.addColorStop(0, 'rgba(255, 180, 80, 0.35)');
    glow.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 130, sy - 130, 260, 260);
  }
}

/** A reusable offscreen canvas for the darkness layer, so the holes cut in it
 *  erase only the dark, never the scene underneath. */
let darkLayer = null;
function getDarkLayer() {
  if (!darkLayer) {
    darkLayer = document.createElement('canvas');
    darkLayer.width = VIEW.width;
    darkLayer.height = VIEW.height;
  }
  return darkLayer;
}

function drawNightOverlay(ctx, world, player) {
  const dark = darkness(world);
  if (dark <= 0.02) return;
  const layer = getDarkLayer();
  const lctx = layer.getContext('2d');
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, VIEW.width, VIEW.height);
  lctx.fillStyle = `rgba(6, 10, 26, ${0.72 * dark})`;
  lctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Cut holes of light in the dark layer only, around fires and the player.
  lctx.globalCompositeOperation = 'destination-out';
  const cam = camera(player);
  for (const s of world.structures) {
    if (!s.lit) continue;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    const r = s.kind === 'signal' ? 260 : 190;
    const g = lctx.createRadialGradient(sx, sy, 10, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  }
  if (player.torchLit) {
    const sx = player.x - cam.x;
    const sy = player.y - cam.y;
    const g = lctx.createRadialGradient(sx, sy, 10, sx, sy, 130);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.fillRect(sx - 140, sy - 140, 280, 280);
  }
  // A little sight around the player even without fire.
  const px = player.x - cam.x;
  const py = player.y - cam.y;
  const g = lctx.createRadialGradient(px, py, 10, px, py, 90);
  g.addColorStop(0, 'rgba(0,0,0,0.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = g;
  lctx.fillRect(px - 100, py - 100, 200, 200);
  lctx.globalCompositeOperation = 'source-over';
  // Lay the dark (with its holes) over the scene: the fire and the player
  // show through where the light is.
  ctx.drawImage(layer, 0, 0);
  // Stars.
  if (dark > 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${0.8 * dark})`;
    for (let i = 0; i < 60; i++) {
      const sx = (i * 173) % VIEW.width;
      const sy = (i * 311) % 260;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}

function drawRain(ctx, world, time) {
  const rain = world.weather.rain;
  if (rain < 0.05) return;
  ctx.strokeStyle = `rgba(180, 200, 230, ${0.35 * rain})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137 + time * 420) % (VIEW.width + 40)) - 20;
    const y = ((i * 251 + time * 900) % (VIEW.height + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 18);
  }
  ctx.stroke();
}

/** Draw a small item icon as canvas shapes (emoji fonts are not reliable headless). */
function drawItemIcon(ctx, item, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  if (item === 'wood') {
    ctx.fillStyle = '#a9743f';
    ctx.fillRect(-s * 0.5, -s * 0.22, s, s * 0.44);
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath(); ctx.arc(s * 0.5, 0, s * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(s * 0.5, 0, s * 0.12, 0, Math.PI * 2); ctx.stroke();
  } else if (item === 'stone') {
    ctx.fillStyle = '#9a9aa2';
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, s * 0.3); ctx.lineTo(-s * 0.35, -s * 0.3); ctx.lineTo(s * 0.2, -s * 0.4); ctx.lineTo(s * 0.45, 0); ctx.lineTo(s * 0.25, s * 0.35);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.moveTo(-s * 0.35, -s * 0.3); ctx.lineTo(s * 0.2, -s * 0.4); ctx.lineTo(0, -s * 0.1); ctx.closePath(); ctx.fill();
  } else if (item === 'berry') {
    ctx.fillStyle = '#d94f6b';
    for (const [dx, dy] of [[-s * 0.25, s * 0.1], [s * 0.2, -s * 0.15], [s * 0.05, s * 0.28]]) {
      ctx.beginPath(); ctx.arc(dx, dy, s * 0.26, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#3f7d3a';
    ctx.fillRect(-s * 0.1, -s * 0.45, s * 0.2, s * 0.2);
  } else if (item === 'fiber') {
    ctx.strokeStyle = '#7fb069';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, s * 0.35); ctx.lineTo(-s * 0.35, -s * 0.3);
    ctx.moveTo(0, s * 0.35); ctx.lineTo(0, -s * 0.4);
    ctx.moveTo(s * 0.3, s * 0.35); ctx.lineTo(s * 0.35, -s * 0.3);
    ctx.stroke();
  } else if (item === 'torch') {
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(-s * 0.25, 0); ctx.quadraticCurveTo(-s * 0.3, -s * 0.4, 0, -s * 0.45); ctx.quadraticCurveTo(s * 0.3, -s * 0.4, s * 0.25, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, s * 0.4); ctx.stroke();
  }
  ctx.restore();
}

function drawBar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

function drawHUD(ctx, state) {
  const { player, world, enemies } = state;
  const night = isNight(world);
  // Top-left panel: meters.
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(14, 14, 250, 96);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`Day ${world.day} of ${WIN_DAY}  ${night ? '🌙 Night' : '☀️ Day'}`, 24, 22);
  drawBar(ctx, 24, 46, 230, 16, player.health / 100, '#e2574c', `❤ ${Math.ceil(player.health)}`);
  drawBar(ctx, 24, 66, 230, 16, player.hunger / 100, '#f2a541', `🍖 ${Math.ceil(player.hunger)}`);
  drawBar(ctx, 24, 86, 230, 16, player.warmth / 100, '#4fc3f7', `🔥 ${Math.ceil(player.warmth)}`);
  // Objective, top centre. Short on purpose so it always fits on one line.
  const signal = world.structures.find((s) => s.kind === 'signal');
  const objective = signal
    ? (signal.lit ? 'Signal fire lit — survive until dawn!' : 'Signal fire built — light it!')
    : `Day ${world.day}: gather wood & stone, build a campfire`;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ow = Math.min(ctx.measureText(objective).width + 28, VIEW.width - 320);
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect((VIEW.width - ow) / 2, 14, ow, 30);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(objective, VIEW.width / 2, 29);
  // Day clock: a small sun/moon dial, top right.
  const t = dayTime(world);
  const cycle = DAY.daySeconds + DAY.nightSeconds;
  const frac = t / cycle;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath(); ctx.arc(VIEW.width - 52, 44, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.arc(VIEW.width - 52, 44, 26, 0, Math.PI * 2); ctx.stroke();
  const ang = -Math.PI / 2 + frac * Math.PI * 2;
  const dx = Math.cos(ang) * 18;
  const dy = Math.sin(ang) * 18;
  ctx.fillStyle = night ? '#e8e8ff' : '#ffd94d';
  ctx.beginPath(); ctx.arc(VIEW.width - 52 + dx, 44 + dy, 8, 0, Math.PI * 2); ctx.fill();
  // Warnings.
  if (state.needFlag === 'starving' || state.needFlag === 'freezing') {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `bold 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(state.needFlag === 'starving' ? '⚠ STARVING — eat berries (Q)!' : '⚠ FREEZING — get to a fire!', VIEW.width / 2, 120);
  }
  if (enemies.wolves.length > 0 && night) {
    ctx.fillStyle = '#ffb3ab';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`🐺 ${enemies.wolves.length} ${enemies.wolves.length === 1 ? 'wolf' : 'wolves'} hunting — stay near fire!`, VIEW.width / 2, 96);
  }
  // Hotbar, bottom centre.
  const slotW = 64;
  const totalW = slotW * 5 + 8;
  let hx = (VIEW.width - totalW) / 2;
  const hy = VIEW.height - 66;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(hx - 6, hy - 6, totalW + 12, slotW + 12);
  for (const item of ['wood', 'stone', 'berry', 'fiber', 'torch']) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(hx, hy, slotW, slotW);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(hx, hy, slotW, slotW);
    drawItemIcon(ctx, item, hx + slotW / 2, hy + 22, 30);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(player.inv[item] ?? 0), hx + slotW / 2, hy + 52);
    hx += slotW + 2;
  }
  // Controls hint, bottom left.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Click chop/attack · E gather · Q eat · B build · 1-5 use', 14, VIEW.height - 14);
}

function drawBuildMenu(ctx, player) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const recipes = recipeList(player.inv);
  const w = 460;
  const h = 90 + recipes.length * 62;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = '#2a2f26';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.hudAccent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('🔨 Build — press 1-4 to craft, B to close', VIEW.width / 2, y + 30);
  let ry = y + 52;
  recipes.forEach((r, i) => {
    ctx.fillStyle = r.afford ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + 14, ry, w - 28, 52);
    ctx.fillStyle = r.afford ? PALETTE.hudText : '#8b93a3';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${r.label}`, x + 26, ry + 20);
    ctx.font = `13px ${FONT}`;
    ctx.fillText(r.hint, x + 26, ry + 40);
    // Costs, right-aligned: a drawn icon plus have/need for each item.
    let cx = x + w - 26;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'right';
    for (let j = r.cost.length - 1; j >= 0; j--) {
      const c = r.cost[j];
      const label = `${c.have}/${c.need}`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = c.have >= c.need ? PALETTE.hudText : '#ff8a7a';
      ctx.fillText(label, cx, ry + 20);
      cx -= tw + 6;
      drawItemIcon(ctx, c.item, cx - 8, ry + 16, 18);
      cx -= 24;
      if (j > 0) cx -= 10;
    }
    ctx.textAlign = 'left';
    ry += 62;
  });
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10, 16, 10, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('🔥 EMBERWILD', VIEW.width / 2, 190);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `22px ${FONT}`;
  ctx.fillText('A survival game — gather, build, and outlast the night', VIEW.width / 2, 240);
  ctx.font = `17px ${FONT}`;
  ctx.fillText('Survive 5 days. Build a campfire to hold back the wolves,', VIEW.width / 2, 300);
  ctx.fillText('then raise a signal fire and live to see rescue at dawn.', VIEW.width / 2, 328);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('WASD move · Click chop / attack · E gather · Q eat berries · B build', VIEW.width / 2, 400);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('— Press ENTER or click to begin —', VIEW.width / 2, 470);
}

function drawEnd(ctx, state, won) {
  ctx.fillStyle = won ? 'rgba(20, 40, 20, 0.78)' : 'rgba(30, 8, 8, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#8dff9e' : '#ff8a7a';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText(won ? '🏆 RESCUED!' : '💀 YOU DID NOT SURVIVE', VIEW.width / 2, 220);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `20px ${FONT}`;
  ctx.fillText(won ? `Rescued at dawn of day ${state.world.day}!` : `You reached day ${state.world.day} on the island.`, VIEW.width / 2, 280);
  ctx.fillText(`Wood ${state.player.inv.wood} · Stone ${state.player.inv.stone} · Berries ${state.player.inv.berry} · Fires built ${state.world.structures.filter((s) => s.kind === 'campfire').length}`, VIEW.width / 2, 312);
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Press R to play again', VIEW.width / 2, 380);
}

/** Draw one frame. `state` carries world, player, enemies, screen, needFlag, time. */
export function draw(ctx, state) {
  const { world, player, enemies, screen, time } = state;
  const cam = camera(player);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawGround(ctx, cam, world, time);
  // Structures under the player, then nodes, animals, enemies, player.
  for (const s of world.structures) {
    if (s.kind === 'shelter') drawShelter(ctx, s, cam);
    else if (s.lit) drawFire(ctx, s.x - cam.x, s.y - cam.y, s.kind === 'signal' ? 1.4 : 1, time, s.kind);
    else {
      // Unlit fire: a stone ring.
      ctx.strokeStyle = '#8d8d94';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.x - cam.x, s.y - cam.y, 18, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // Sort drawables by y so nearer things overlap farther ones.
  const draws = [];
  for (const n of world.nodes) draws.push({ y: n.y, fn: () => {
    if (n.kind === 'tree') drawTree(ctx, n, cam, time);
    else if (n.kind === 'rock') drawRock(ctx, n, cam);
    else if (n.kind === 'bush') drawBush(ctx, n, cam);
    else drawGrassTuft(ctx, n, cam, time);
  } });
  for (const a of world.deer) draws.push({ y: a.y, fn: () => drawDeer(ctx, a, cam) });
  for (const a of world.rabbits) draws.push({ y: a.y, fn: () => drawRabbit(ctx, a, cam) });
  for (const w of enemies.wolves) draws.push({ y: w.y, fn: () => drawWolf(ctx, w, cam, time) });
  if (enemies.bear) draws.push({ y: enemies.bear.y, fn: () => drawBear(ctx, enemies.bear, cam) });
  draws.push({ y: player.y, fn: () => drawPlayer(ctx, player, cam, time) });
  draws.sort((a, b) => a.y - b.y);
  for (const d of draws) d.fn();
  drawNightOverlay(ctx, world, player);
  drawRain(ctx, world, time);
  if (screen === SCREEN_PLAY) drawHUD(ctx, state);
  if (state.ui === 'build' && screen === SCREEN_PLAY) drawBuildMenu(ctx, player);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (screen === SCREEN_OVER) drawEnd(ctx, state, false);
  if (screen === SCREEN_WIN) drawEnd(ctx, state, true);
}
