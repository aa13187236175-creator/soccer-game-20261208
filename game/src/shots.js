// Pocket Pitch: fixed scenes for the entry's screenshots. A URL such as
// ?shot=play&seed=1 builds the same frame every time — no input, no clock
// drift — so the screenshots are real renders of the game's own code and
// reproducible. Normal play never reads this file's query.
import { PITCH } from './config.js';

function setPlayer(match, id, x, y, opts = {}) {
  const p = match.players.find((q) => q.id === id);
  if (!p) return;
  p.x = x;
  p.y = y;
  p.vx = opts.vx ?? 0;
  p.vy = opts.vy ?? 0;
  p.hasBall = opts.hasBall ?? false;
  p.facing = opts.facing ?? (p.side === 'home' ? 1 : -1);
}

function midfieldTussle(match) {
  // A busy midfield: both teams around a loose ball near the centre spot.
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  setPlayer(match, 'home-4', cx - 90, cy - 60);
  setPlayer(match, 'home-3', cx - 170, cy + 70);
  setPlayer(match, 'home-2', cx - 260, cy - 130);
  setPlayer(match, 'home-1', cx - 330, cy + 150);
  setPlayer(match, 'home-0', PITCH.x + 40, cy);
  setPlayer(match, 'away-4', cx + 60, cy + 40);
  setPlayer(match, 'away-3', cx + 150, cy - 80);
  setPlayer(match, 'away-2', cx + 250, cy + 120);
  setPlayer(match, 'away-1', cx + 330, cy - 140);
  setPlayer(match, 'away-0', PITCH.x + PITCH.w - 40, cy);
  match.ball.x = cx - 30;
  match.ball.y = cy + 10;
  match.ball.vx = 180;
  match.ball.vy = 60;
}

function attackScene(match) {
  // Azure on the attack: the forward has the ball at the edge of the box.
  const gx = PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  setPlayer(match, 'home-4', gx - 230, cy - 30, { hasBall: true, facing: 1 });
  setPlayer(match, 'home-3', gx - 330, cy + 90);
  setPlayer(match, 'home-2', gx - 430, cy - 140);
  setPlayer(match, 'home-1', gx - 520, cy + 120);
  setPlayer(match, 'home-0', PITCH.x + 40, cy);
  setPlayer(match, 'away-0', gx - 34, cy + 10, { facing: -1 });
  setPlayer(match, 'away-1', gx - 180, cy - 60, { facing: -1 });
  setPlayer(match, 'away-2', gx - 190, cy + 70, { facing: -1 });
  setPlayer(match, 'away-3', gx - 380, cy - 40, { facing: -1 });
  setPlayer(match, 'away-4', gx - 460, cy + 60, { facing: -1 });
  match.ball.owner = match.players.find((p) => p.id === 'home-4');
  match.ball.x = gx - 212;
  match.ball.y = cy - 30;
}

/** Put `match` into a named screenshot scene. Returns true when applied. */
export function applyShot(match, shot) {
  match.controlledId = 'home-4';
  match.crowdExcitement = 0.55;
  if (shot === 'start') {
    match.state = 'title';
    match.score = { home: 0, away: 0 };
    match.clock = 180;
    midfieldTussle(match);
    match.ball.owner = null;
    return true;
  }
  if (shot === 'play') {
    match.state = 'play';
    match.score = { home: 1, away: 0 };
    match.clock = 107; // 01:47 on the clock
    attackScene(match);
    match.events = [{ text: 'Dario shoots! … saved by the keeper?', at: 107 }];
    return true;
  }
  if (shot === 'goal') {
    match.state = 'goal';
    match.score = { home: 2, away: 1 };
    match.clock = 132; // 02:12, just after the goal
    match.lastScorer = 'home';
    match.goalTimer = 2.4;
    match.goalFlash = 1;
    match.crowdExcitement = 1;
    attackScene(match);
    match.ball.x = PITCH.x + PITCH.w + 12;
    match.ball.y = PITCH.y + PITCH.h / 2 - 20;
    match.ball.owner = null;
    match.ball.vx = 0;
    match.ball.vy = 0;
    // Confetti already in the air.
    for (let i = 0; i < 40; i++) {
      match.particles.push({
        x: PITCH.x + PITCH.w - 120 + ((i * 37) % 260),
        y: PITCH.y + 60 + ((i * 53) % 260),
        vx: (i % 7) * 20 - 60,
        vy: 40 + (i % 5) * 15,
        life: 1.2,
        maxLife: 1.8,
        size: 4 + (i % 4),
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#2563eb' : '#fde047',
        spin: 2,
        angle: i,
      });
    }
    match.events = [{ text: 'GOAL! Azure FC score — 2–1', at: 132 }];
    return true;
  }
  if (shot === 'end') {
    match.state = 'fulltime';
    match.score = { home: 3, away: 2 };
    match.clock = 0;
    midfieldTussle(match);
    match.ball.owner = null;
    match.events = [{ text: 'Full time — Azure FC take it!', at: 0 }];
    return true;
  }
  return false;
}
