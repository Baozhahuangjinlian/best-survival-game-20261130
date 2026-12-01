// Emberwild — the game loop: fixed-step simulation, screens, input wiring
// and the screenshot mode (?shot=cover|night|craft|wolf stages one frame).

import { VIEW, STEP, DAY, WIN_DAY, PLAYER } from './config.js';
import { createWorld, stepWorld, isNight } from './world.js';
import { createPlayer, movePlayer, stepNeeds, gather, attack, build, eatBerry, hurtPlayer, canAfford } from './player.js';
import { createEnemies, stepEnemies, stepAnimals } from './enemies.js';
import { createAudio } from './audio.js';
import { createInput, moveVector, pressed } from './input.js';
import { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { makeRng } from './random.js';

const SEED = 20261130;

function createState() {
  const world = createWorld(SEED);
  const player = createPlayer();
  const enemies = createEnemies();
  const rng = makeRng(SEED + 7);
  return {
    world, player, enemies, rng,
    screen: SCREEN_TITLE,
    ui: null, // 'build' when the build menu is open
    time: 0,
    needFlag: null,
    audio: createAudio(),
    signalLitAt: null,
    won: false,
    over: false,
  };
}

/** One fixed simulation step. `action` is { move, gather, attack, build, eat }. */
function step(state, action, dt) {
  const { world, player, enemies } = state;
  state.time += dt;
  player.gatherTimer = Math.max(0, player.gatherTimer - dt);
  player.attackTimer = Math.max(0, player.attackTimer - dt);
  player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  player.swing = Math.max(0, player.swing - dt * 3);
  if (action?.move) movePlayer(player, action.move.dx, action.move.dy, dt);
  if (action?.eat) {
    if (eatBerry(player)) state.audio.eat();
  }
  if (action?.gather) {
    const got = gather(player, world, dt);
    if (got && got !== 'hit') state.audio.pickup();
    else if (got === 'hit') state.audio.chop();
  }
  if (action?.attack) {
    const hit = attack(player, enemies.wolves.concat(enemies.bear ? [enemies.bear] : []), dt);
    if (hit) state.audio.chop();
  }
  if (action?.build) {
    const s = build(player, world, action.build);
    if (s) {
      state.audio.build();
      if (action.build === 'signal') state.signalLitAt = world.time;
      if (action.build === 'campfire') state.audio.fire();
    }
  }
  state.needFlag = stepNeeds(player, world, dt);
  const dawn = stepWorld(world, dt);
  // A lit signal fire plus a new dawn on day WIN_DAY or later: rescued.
  const signal = world.structures.find((s) => s.kind === 'signal');
  if (signal && signal.lit && dawn && world.day >= WIN_DAY) {
    state.screen = SCREEN_WIN;
    state.won = true;
    state.audio.win();
  }
  // A torch burns out after a while; relight from a fire.
  if (player.torchLit) {
    player.torchFuel = (player.torchFuel ?? 60) - dt;
    if (player.torchFuel <= 0) player.torchLit = false;
  }
  const hit = stepEnemies(enemies, world, player, dt, state.rng);
  if (hit) {
    hurtPlayer(player, hit.hit);
    state.audio.hurt();
    if (hit.from && hit.from.howl === 0 && Math.random() < 0.3) { hit.from.howl = 1; state.audio.wolf(); }
  }
  stepAnimals(world, player, dt);
  // Ambient sound: birds by day, crickets by night.
  if (Math.random() < dt * 0.05) {
    if (isNight(world)) state.audio.cricket();
    else state.audio.bird();
  }
  // Wolves howl when the night begins.
  if (isNight(world) && enemies.wolves.length > 0 && !state.howledNight) {
    state.howledNight = world.day;
    state.audio.wolf();
  }
  if (!isNight(world)) state.howledNight = 0;
  if (player.health <= 0) state.screen = SCREEN_OVER;
}

function main() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const state = createState();
  state.step = (action, dt) => step(state, action, dt);

  if (shot) {
    // Screenshot mode: stage the scene, draw one frame, stop.
    state.screen = SCREEN_PLAY;
    stageShot(shot, state);
    draw(ctx, state);
    document.title = `Emberwild — ${shot}`;
    return;
  }

  // Live game.
  let last = performance.now();
  let acc = 0;
  let statusEl = document.getElementById('status');
  const setStatus = () => {
    if (!statusEl) return;
    const p = state.player;
    statusEl.textContent = `Day ${state.world.day}. Health ${Math.ceil(p.health)}, hunger ${Math.ceil(p.hunger)}, warmth ${Math.ceil(p.warmth)}. Wood ${p.inv.wood}, stone ${p.inv.stone}, berries ${p.inv.berry}.`;
  };
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    // Menu keys.
    if (pressed(input, 'b')) {
      state.ui = state.ui === 'build' ? null : 'build';
      state.audio.ensure();
    }
    if (state.screen === SCREEN_TITLE && (pressed(input, 'enter') || input.click)) {
      state.screen = SCREEN_PLAY;
      input.click = null;
      state.audio.ensure();
      state.audio.build();
    }
    if ((state.screen === SCREEN_OVER || state.screen === SCREEN_WIN) && pressed(input, 'r')) {
      const fresh = createState();
      Object.assign(state, fresh, { step: state.step });
      state.screen = SCREEN_PLAY;
    }
    if (state.screen === SCREEN_PLAY) {
      const mv = moveVector(input);
      const action = { move: mv, gather: false, attack: false, build: null };
      // E gathers; Space or a click attacks / gathers at the cursor.
      if (input.keys.has('e')) action.gather = true;
      if (input.keys.has(' ') || input.click) {
        // Click near a node gathers; otherwise it swings the axe.
        const click = input.click;
        input.click = null;
        const target = click ? nearestAt(state, click) : null;
        if (target === 'node') action.gather = true;
        else action.attack = true;
      }
      if (pressed(input, 'q')) {
        if (eatBerry(state.player)) state.audio.eat();
      }
      if (state.ui === 'build') {
        for (const [key, kind] of [['1', 'campfire'], ['2', 'torch'], ['3', 'shelter'], ['4', 'signal']]) {
          if (pressed(input, key)) {
            if (kind === 'torch') {
              if (canAfford(state.player, 'torch')) {
                state.player.inv.wood -= 1;
                state.player.inv.fiber -= 1;
                state.player.inv.torch += 1;
                state.audio.build();
              }
            } else {
              action.build = kind;
            }
            state.ui = null;
            break;
          }
        }
      } else if (pressed(input, 't') && state.player.inv.torch > 0 && !state.player.torchLit) {
        state.player.inv.torch -= 1;
        state.player.torchLit = true;
        state.player.torchFuel = 60;
        state.audio.fire();
      }
      acc += dt;
      while (acc >= STEP) {
        step(state, action, STEP);
        acc -= STEP;
        if (state.screen !== SCREEN_PLAY) break;
      }
      setStatus();
    }
    draw(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/** What a click at canvas point `pt` is nearest to: 'node' or null. */
function nearestAt(state, pt) {
  const camX = Math.min(Math.max(state.player.x - VIEW.width / 2, 0), 2400 - VIEW.width);
  const camY = Math.min(Math.max(state.player.y - VIEW.height / 2, 0), 1500 - VIEW.height);
  const wx = pt.x + camX;
  const wy = pt.y + camY;
  for (const n of state.world.nodes) {
    if (n.hp > 0 && Math.hypot(n.x - wx, n.y - wy) < 70) return 'node';
  }
  return null;
}

main();
