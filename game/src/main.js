// Boots Emberwild: sizes the canvas, runs the fixed-step loop, turns input into game commands,
// switches between title, play, pause and the end card, and plays the sounds the game queues.
// With ?shot=<scene> it stages one of the screenshot scenes instead (see shots.js).
import { STEP, DAY_LENGTH } from './config.js';
import { Game, idleCommand } from './core/game.js';
import { makeStructure } from './world/structures.js';
import { Renderer } from './render/renderer.js';
import { Input } from './ui/input.js';
import { drawGameOver, drawPause, drawTitle } from './ui/screens.js';
import { Sfx } from './audio/sfx.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sfx = new Sfx();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || 44;

let mode = 'title';
let game = null;
let craftOpen = false;
let accumulator = 0;
let last = performance.now();
let titleTime = 0;
/** One-shot actions waiting for the next simulation step, so a quick press is never lost. */
let pending = null;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

/** The island behind the title: dusk, a fire burning, the castaway resting beside it. */
function titleGame() {
  const g = new Game(seed);
  g.clock.time = DAY_LENGTH * 0.6;
  g.structures.push(makeStructure('campfire', g.player.x + 40, g.player.y + 10));
  g.effects.bannerText = null;
  return g;
}

function startRun() {
  game = new Game(seed + Math.floor(performance.now()) % 1000);
  renderer.attach(game);
  renderer.updateCamera(0, game.player.x, game.player.y, true);
  renderer.craftRows = [];
  accumulator = 0;
  pending = null;
  input.mouse.left = false;
  input.mouse.right = false;
  mode = 'play';
  craftOpen = false;
  sfx.unlock();
  sfx.play('dawn');
  status.textContent = 'Day 1. Gather wood and stone, build a fire before night.';
}

/** Read this frame's input into a game command. */
function buildCommand() {
  const cmd = idleCommand();
  const axis = input.axis();
  cmd.ax = axis.x;
  cmd.ay = axis.y;
  cmd.sprint = input.held('shift');
  const [mx, my] = renderer.toWorld(input.mouse.x, input.mouse.y);
  cmd.mx = mx;
  cmd.my = my;
  for (let i = 1; i <= 8; i += 1) if (input.pressed(String(i))) cmd.select = i - 1;
  if (input.wheel) cmd.select = (game.inventory.selected + input.wheel + 8) % 8;
  cmd.interact = input.pressed('e');
  cmd.drop = input.pressed('q');
  // A click on the craft panel crafts instead of swinging.
  let onPanel = false;
  if (craftOpen) {
    for (const row of renderer.craftRows) {
      if (input.mouse.x > row.x && input.mouse.x < row.x + row.w && input.mouse.y > row.y && input.mouse.y < row.y + row.h) {
        onPanel = true;
        if (input.mouse.leftPressed) cmd.craft = row.index;
      }
    }
  }
  cmd.primary = input.mouse.left && !onPanel;
  cmd.secondary = input.mouse.rightPressed;
  return cmd;
}

/** Play the game's queued sounds, panned by where they happened on screen. */
function flushSounds() {
  const q = game.effects.sounds;
  for (const snd of q) {
    let pan = 0;
    let vol = snd.volume;
    if (snd.x !== null) {
      const [sx] = renderer.toScreen(snd.x, snd.y);
      pan = Math.max(-1, Math.min(1, (sx / renderer.width) * 2 - 1));
      const d = Math.hypot(snd.x - game.player.x, snd.y - game.player.y);
      vol *= Math.max(0.15, 1 - d / 700);
    }
    sfx.play(snd.name, { volume: vol, pan });
  }
  q.length = 0;
  const fire = game.lights.filter((l) => l.warm && l !== game.lights[0]).reduce((m, l) => Math.max(m, 1 - Math.hypot(l.x - game.player.x, l.y - game.player.y) / 400), 0);
  sfx.setAmbience({ night: game.clock.darkness, rain: game.weather.rain, wind: game.weather.wind, fire: Math.max(0, fire) });
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (input.pressed('m')) sfx.setMuted(!sfx.muted);

  if (mode === 'title') {
    titleTime += dt;
    accumulator += dt;
    while (accumulator >= STEP) {
      // The title's castaway only rests by the fire: nothing there can harm them.
      Object.assign(game.player, { invulnerable: 1, hunger: 100, warmth: 100 });
      game.step(STEP, { ...idleCommand(), mx: game.player.x + 40, my: game.player.y + 10 });
      accumulator -= STEP;
    }
    const a = titleTime * 0.05;
    renderer.zoom = 1;
    renderer.cam.x = game.player.x + Math.cos(a) * 60;
    renderer.cam.y = game.player.y + Math.sin(a) * 40 - 20;
    renderer.draw({ title: true }, dt);
    drawTitle(renderer.ctx, canvas.width, canvas.height, titleTime);
    if (input.mouse.leftPressed || input.pressed('enter') || input.pressed(' ')) startRun();
  } else if (mode === 'play') {
    if (input.pressed('escape') || input.pressed('p')) mode = 'paused';
    if (input.pressed('c') || input.pressed('tab')) craftOpen = !craftOpen;
    accumulator += dt;
    let cmd = buildCommand();
    // Carry one-shot presses over frames that run no step, so none is dropped.
    if (pending) {
      cmd.secondary ||= pending.secondary;
      cmd.interact ||= pending.interact;
      cmd.drop ||= pending.drop;
      if (cmd.select < 0) cmd.select = pending.select;
      if (cmd.craft < 0) cmd.craft = pending.craft;
      cmd.primary ||= pending.primary;
    }
    pending = { secondary: cmd.secondary, interact: cmd.interact, drop: cmd.drop, select: cmd.select, craft: cmd.craft, primary: input.mouse.leftPressed && cmd.primary };
    while (accumulator >= STEP) {
      game.step(STEP, cmd);
      pending = null;
      // One-shot presses act on the first step only.
      cmd = { ...cmd, secondary: false, interact: false, drop: false, select: -1, craft: -1 };
      accumulator -= STEP;
    }
    renderer.updateCamera(dt, cmd.mx, cmd.my);
    renderer.draw({ craftOpen, mouse: input.mouse }, dt);
    flushSounds();
    sfx.update(dt);
    if (game.over) {
      mode = 'over';
      titleTime = 0;
      status.textContent = `You were taken by ${game.cause} on day ${game.clock.day}.`;
    }
  } else if (mode === 'paused') {
    renderer.draw({ craftOpen, mouse: input.mouse }, 0);
    drawPause(renderer.ctx, canvas.width, canvas.height);
    if (input.pressed('escape') || input.pressed('p')) mode = 'play';
  } else if (mode === 'over') {
    titleTime += dt;
    game.step(dt, idleCommand());
    renderer.draw({ title: true }, dt);
    drawGameOver(renderer.ctx, canvas.width, canvas.height, game, titleTime);
    if (titleTime > 1.2 && (input.mouse.leftPressed || input.pressed('enter'))) startRun();
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shot) {
  // Screenshot scenes: stage the scene, then keep drawing it with the world frozen.
  game = new Game(seed);
  renderer.attach(game);
  const scene = stageShot(shot, game, renderer);
  const draw = () => {
    renderer.draw(scene.ui, 1 / 60);
    if (scene.after) scene.after(renderer.ctx, canvas.width, canvas.height);
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  window.__shotReady = true;
} else {
  game = titleGame();
  renderer.attach(game);
  requestAnimationFrame(frame);
}
