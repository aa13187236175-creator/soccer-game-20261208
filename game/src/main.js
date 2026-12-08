// Pocket Pitch: boot the canvas, run the fixed-timestep loop, wire the
// mouse position into the match for the aim line, and honour ?shot= scenes
// for screenshots. No network, no storage, no cookies.
import { CANVAS_H, CANVAS_W } from './config.js';
import { createInput, endFrame, keyPressed } from './input.js';
import { createSoundBank } from './audio.js';
import { createMatch, stepMatch } from './world.js';
import { drawGame } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '20261208') || 20261208;
const match = createMatch(seed);
const input = createInput(canvas);
const sounds = createSoundBank();

// A screenshot scene freezes the match in a named moment; the frame is then
// a pure render of the game's own code, identical on every load.
const shot = params.get('shot');
const shotMode = shot ? applyShot(match, shot) : false;

document.addEventListener('pointerdown', () => sounds.unlock(), { once: true });
document.addEventListener('keydown', () => sounds.unlock(), { once: true });

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    acc += dt;
    while (acc >= STEP) {
      match.mouseX = input.mouse.x;
      match.mouseY = input.mouse.y;
      if (keyPressed(input, 'KeyM')) {
        const muted = sounds.toggleMute();
        match.events.unshift({ text: muted ? 'Sound off' : 'Sound on', at: match.clock });
      }
      stepMatch(match, input, STEP, sounds);
      endFrame(input);
      acc -= STEP;
    }
  }
  drawGame(ctx, match, sounds);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
