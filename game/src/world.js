// Pocket Pitch: the match itself — players, ball, goals, clock, AI and the
// state machine (title → countdown → play → goal → full time). The renderer
// only draws what this file owns; the input file only feeds it intent.
import { BALL_R, FORMATION, GOAL, MATCH_SECONDS, PHYSICS, PITCH, PLAYER_NAMES, PLAYER_R, TEAMS } from './config.js';
import { clamp, createRng, distance, range } from './random.js';
import { keyDown, keyPressed } from './input.js';

const GOAL_TOP = PITCH.y + PITCH.h / 2 - 92;
const GOAL_BOTTOM = PITCH.y + PITCH.h / 2 + 92;

export function createMatch(seed = 20261208) {
  const rng = createRng(seed);
  const match = {
    seed,
    rng,
    state: 'title', // title | countdown | play | goal | fulltime | paused
    prevState: 'play',
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    countdown: 0,
    goalTimer: 0,
    lastScorer: null,
    goalFlash: 0,
    crowdExcitement: 0.25,
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: null },
    players: [],
    particles: [],
    events: [], // short text log shown under the scoreboard
    controlledId: null,
    time: 0,
    whistleBlown: false,
  };
  match.players = buildSquads(match);
  resetKickoff(match, 'home');
  return match;
}

function buildSquads(match) {
  const players = [];
  for (const side of ['home', 'away']) {
    const team = TEAMS[side];
    FORMATION.forEach((slot, i) => {
      const fx = side === 'home' ? slot.x : 1 - slot.x;
      players.push({
        id: `${side}-${i}`,
        side,
        role: slot.role,
        name: PLAYER_NAMES[side][i],
        number: i + 1,
        homeX: PITCH.x + fx * PITCH.w,
        homeY: PITCH.y + slot.y * PITCH.h,
        x: PITCH.x + fx * PITCH.w,
        y: PITCH.y + slot.y * PITCH.h,
        vx: 0,
        vy: 0,
        stamina: 100,
        sprinting: false,
        speed: 0,
        facing: team.attackDir,
        hasBall: false,
        dive: 0,
      });
    });
  }
  return players;
}

/** Put everyone on their kickoff spots, ball on the centre spot. */
export function resetKickoff(match, kickingOff) {
  for (const p of match.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.dive = 0;
    // The kickoff team nudges its forward and midfielder onto the ball.
    if (p.side === kickingOff && p.role === 'FW') {
      p.x = PITCH.x + PITCH.w / 2 + (TEAMS[kickingOff].attackDir * -22);
      p.y = PITCH.y + PITCH.h / 2;
    }
    if (p.side === kickingOff && p.role === 'MF') {
      p.x = PITCH.x + PITCH.w / 2 + (TEAMS[kickingOff].attackDir * -46);
      p.y = PITCH.y + PITCH.h / 2 + 26;
    }
  }
  match.ball.x = PITCH.x + PITCH.w / 2;
  match.ball.y = PITCH.y + PITCH.h / 2;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.z = 0;
  match.ball.vz = 0;
  match.ball.owner = null;
  match.ball.lastTouch = kickingOff;
}

export function startMatch(match, sounds) {
  match.state = 'countdown';
  match.countdown = 2.2;
  match.score = { home: 0, away: 0 };
  match.clock = MATCH_SECONDS;
  match.events = [];
  match.whistleBlown = false;
  resetKickoff(match, 'home');
  sounds.whistle(false);
  logEvent(match, 'Kick off! Azure FC vs Crimson Rovers');
}

export function endMatch(match, sounds) {
  match.state = 'fulltime';
  sounds.whistle(true);
  const { home, away } = match.score;
  logEvent(
    match,
    home === away ? 'Full time — honours even!' : `Full time — ${home > away ? 'Azure FC' : 'Crimson Rovers'} take it!`,
  );
}

function logEvent(match, text) {
  match.events.unshift({ text, at: match.clock });
  if (match.events.length > 3) match.events.pop();
}

function goalMouthY(y) {
  return y > GOAL_TOP && y < GOAL_BOTTOM;
}

/** The nearest outfield home player to the ball is the one you control. */
function pickControlled(match) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.side !== 'home' || p.role === 'GK') continue;
    const d = distance(p.x, p.y, match.ball.x, match.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  match.controlledId = best ? best.id : null;
}

function controlledPlayer(match) {
  return match.players.find((p) => p.id === match.controlledId) ?? null;
}

function movePlayer(p, tx, ty, dt, maxSpeed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const speed = Math.min(maxSpeed, d * 4);
  p.vx += (dx / d) * PHYSICS.playerAccel * dt;
  p.vy += (dy / d) * PHYSICS.playerAccel * dt;
  const v = Math.hypot(p.vx, p.vy);
  if (v > speed) {
    p.vx = (p.vx / v) * speed;
    p.vy = (p.vy / v) * speed;
  }
  if (Math.abs(p.vx) > 8) p.facing = p.vx > 0 ? 1 : -1;
}

function clampToPitch(p) {
  p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

function goalkeeperSpot(p, match) {
  const ownGoalX = p.side === 'home' ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  const centreY = PITCH.y + PITCH.h / 2;
  const ball = match.ball;
  // Read a loose shot: stand where it will cross the line. Against a
  // carrier in shooting range, shade to the middle of the goal — a shot can
  // come at either post, and the middle is the shortest way to both. Only
  // when the ball is far away is there time to track its height.
  let targetY;
  const closing = p.side === 'home' ? ball.vx < -60 : ball.vx > 60;
  const myGoalX = p.side === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const carrierThreat =
    ball.owner && ball.owner.side !== p.side && Math.abs(ball.x - myGoalX) < 280;
  if (!ball.owner && closing) {
    const t = (ownGoalX - ball.x) / ball.vx;
    // The keeper reads the shot, but he reads it imperfectly: his dive
    // starts a step off the true crossing point.
    targetY = t > 0 && t < 0.6 ? ball.y + ball.vy * t + range(match.rng, -25, 25) : ball.y * 0.55 + centreY * 0.45;
  } else if (carrierThreat) {
    targetY = ball.y * 0.25 + centreY * 0.75;
  } else {
    targetY = ball.y * 0.55 + centreY * 0.45;
  }
  targetY = clamp(targetY, GOAL_TOP + 14, GOAL_BOTTOM - 14);
  const press = clamp(1 - distance(ball.x, ball.y, ownGoalX, targetY) / 420, 0, 1);
  return { x: ownGoalX + (p.side === 'home' ? press * 34 : -press * 34), y: targetY };
}

function aiTarget(p, match) {
  const ball = match.ball;
  const team = TEAMS[p.side];
  const myGoalX = p.side === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const theirGoalX = p.side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const weHaveBall = ball.owner && ball.owner.side === p.side;
  const ballLoose = !ball.owner;

  if (p.role === 'GK') return goalkeeperSpot(p, match);

  // The closest outfield player to the ball presses it; everyone else holds
  // a goal-side shape, pushed up when we have the ball. (stepAI sends the
  // second-closest pressing too — see the pressers set there.)
  let closest = null;
  let closestD = Infinity;
  for (const q of match.players) {
    if (q.side !== p.side || q.role === 'GK') continue;
    const d = distance(q.x, q.y, ball.x, ball.y);
    if (d < closestD) {
      closestD = d;
      closest = q;
    }
  }
  if (closest === p && (ballLoose || !weHaveBall)) {
    return { x: ball.x, y: ball.y };
  }
  if (weHaveBall) {
    const push = p.role === 'FW' ? 0.16 : p.role === 'MF' ? 0.08 : 0.02;
    const fx = clamp((p.homeX - PITCH.x) / PITCH.w + team.attackDir * push, 0.06, 0.94);
    return { x: PITCH.x + fx * PITCH.w, y: p.homeY + (ball.y - PITCH.y - PITCH.h / 2) * 0.18 };
  }
  // Defending: stay goal-side of the ball, between it and our goal — but
  // hold the shape, never collapse onto the pass the keeper is about to make.
  const gx = clamp(ball.x + (myGoalX - ball.x) * 0.22, PITCH.x + 40, PITCH.x + PITCH.w - 40);
  const gy = clamp(ball.y + (PITCH.y + PITCH.h / 2 - ball.y) * 0.18, PITCH.y + 40, PITCH.y + PITCH.h - 40);
  const hx = p.homeX * 0.8 + gx * 0.2;
  const hy = p.homeY * 0.8 + gy * 0.2;
  return { x: hx, y: hy, _theirGoalX: theirGoalX };
}

function kickBall(match, player, tx, ty, speed, lift, sounds) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy) || 1;
  match.ball.vx = (dx / d) * speed;
  match.ball.vy = (dy / d) * speed;
  match.ball.vz = lift;
  match.ball.owner = null;
  match.ball.lastTouch = player.side;
  player.hasBall = false;
  if (sounds) sounds.kick(Math.min(1, speed / PHYSICS.shootSpeed));
}

function passBall(match, player, input, sounds) {
  // Pass to the teammate best aligned with where the player is aiming —
  // and furthest upfield, so the ball moves toward goal instead of sideways.
  // Outfield players never pass backwards: if nobody is ahead of the ball,
  // they keep it and dribble instead. (The keeper distributing, and the
  // human player, may use any teammate.)
  const aimX = input.mouse.inside ? input.mouse.x : player.x + player.facing * 200;
  const aimY = input.mouse.inside ? input.mouse.y : player.y;
  const mayPassBack = player.role === 'GK' || input.mouse.inside;
  let best = null;
  let bestScore = -Infinity;
  for (const q of match.players) {
    if (q.side !== player.side || q === player) continue;
    const dx = q.x - player.x;
    const dy = q.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 620) continue;
    const ax = aimX - player.x;
    const ay = aimY - player.y;
    const align = (dx * ax + dy * ay) / (d * (Math.hypot(ax, ay) || 1));
    if (!mayPassBack && align < -0.1) continue;
    const upfield = ((q.x - player.x) * player.facing) / 600;
    const score = align * 2 - d / 1200 + upfield + (q.role === 'FW' ? 0.25 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  if (!best) return;
  // Lead the receiver slightly so the pass travels to meet them.
  const lead = 0.28;
  kickBall(
    match,
    player,
    best.x + best.vx * lead,
    best.y + best.vy * lead,
    PHYSICS.passSpeed,
    0,
    sounds,
  );
  logEvent(match, `${player.name} slips a pass to ${best.name}`);
}

function shootBall(match, player, input, sounds) {
  const goalX = player.side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  // Aim inside the mouth: the keeper covers the middle, so a good shot
  // picks a side — the AI varies its placement, the human aims with the mouse.
  const aimY = input.mouse.inside
    ? clamp(input.mouse.y, GOAL_TOP + 12, GOAL_BOTTOM - 12)
    : PITCH.y + PITCH.h / 2 + range(match.rng, -85, 85);
  kickBall(match, player, goalX, aimY, PHYSICS.shootSpeed, 260, sounds);
  logEvent(match, `${player.name} shoots!`);
  match.crowdExcitement = Math.min(1, match.crowdExcitement + 0.25);
}

function burstConfetti(match, x, y, color) {
  for (let i = 0; i < 90; i++) {
    match.particles.push({
      x,
      y,
      vx: range(match.rng, -260, 260),
      vy: range(match.rng, -320, 60),
      life: range(match.rng, 0.9, 1.8),
      maxLife: 1.8,
      size: range(match.rng, 3, 7),
      color: i % 3 === 0 ? '#ffffff' : color,
      spin: range(match.rng, -6, 6),
      angle: range(match.rng, 0, Math.PI * 2),
    });
  }
}

function awardGoal(match, side, sounds) {
  match.score[side] += 1;
  match.lastScorer = side;
  match.state = 'goal';
  match.goalTimer = 3.0;
  match.goalFlash = 1;
  match.crowdExcitement = 1;
  const gx = side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  burstConfetti(match, gx, PITCH.y + PITCH.h / 2, TEAMS[side].kit);
  sounds.cheer();
  sounds.whistle(false);
  logEvent(match, `GOAL! ${TEAMS[side].name} score — ${match.score.home}–${match.score.away}`);
}

function stepBall(match, dt, sounds) {
  const ball = match.ball;
  if (ball.owner) {
    // Dribble: the ball rides just ahead of its owner — but it may not be
    // carried over the line. To score, the carrier must shoot or pass.
    const o = ball.owner;
    ball.x = clamp(o.x + o.facing * 18, PITCH.x + BALL_R, PITCH.x + PITCH.w - BALL_R);
    ball.y = clamp(o.y + 6, PITCH.y + BALL_R, PITCH.y + PITCH.h - BALL_R);
    ball.vx = o.vx;
    ball.vy = o.vy;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-PHYSICS.ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > PHYSICS.ballMaxSpeed) {
    ball.vx = (ball.vx / speed) * PHYSICS.ballMaxSpeed;
    ball.vy = (ball.vy / speed) * PHYSICS.ballMaxSpeed;
  }
  // The shot rises, then falls back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      if (sounds && speed > 200) sounds.bounce();
    }
  }

  // Goal? The ball must cross the line inside the mouth — unless the keeper
  // is right there to smother it on the line. A keeper stands a step off
  // his line, so his reach is measured along the line (how far his dive
  // covers sideways), not as a circle around him. A slow roller he can
  // reach, he simply collects.
  const defendingGk = match.players.find(
    (p) => p.role === 'GK' && p.side === (ball.vx < 0 ? 'home' : 'away'),
  );
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (
    defendingGk &&
    ballSpeed < 260 &&
    Math.abs(ball.y - defendingGk.y) < 45 &&
    ((ball.x - BALL_R <= PITCH.x && goalMouthY(ball.y) && ball.vx < 0) ||
      (ball.x + BALL_R >= PITCH.x + PITCH.w && goalMouthY(ball.y) && ball.vx > 0))
  ) {
    ball.owner = defendingGk;
    defendingGk.hasBall = true;
    defendingGk.trapAt = match.time;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.x = clamp(ball.x, PITCH.x + BALL_R, PITCH.x + PITCH.w - BALL_R);
    logEvent(match, `${defendingGk.name} collects it calmly`);
    return;
  }
  const gkSave =
    defendingGk &&
    ballSpeed > 260 &&
    Math.abs(ball.y - defendingGk.y) < 42 &&
    Math.abs(ball.x - defendingGk.x) < 110;
  if (ball.x - BALL_R <= PITCH.x && goalMouthY(ball.y) && ball.vx < 0) {
    if (gkSave) {
      // Smothered — and cleared hard away from the goal, too fast to trap
      // on the rebound, so the striker cannot shoot again at once.
      ball.vx = Math.abs(ball.vx) * 0.85;
      ball.vy = (ball.y - defendingGk.y) * 3 + range(match.rng, -140, 140);
      ball.x = PITCH.x + BALL_R + 1;
      logEvent(match, `${defendingGk.name} smothers it on the line!`);
      if (sounds) sounds.bounce();
      return;
    }
    awardGoal(match, 'away', sounds);
    return;
  }
  if (ball.x + BALL_R >= PITCH.x + PITCH.w && goalMouthY(ball.y) && ball.vx > 0) {
    if (gkSave) {
      ball.vx = -Math.abs(ball.vx) * 0.85;
      ball.vy = (ball.y - defendingGk.y) * 3 + range(match.rng, -140, 140);
      ball.x = PITCH.x + PITCH.w - BALL_R - 1;
      logEvent(match, `${defendingGk.name} smothers it on the line!`);
      if (sounds) sounds.bounce();
      return;
    }
    awardGoal(match, 'home', sounds);
    return;
  }

  // Walls: bounce everywhere except the open mouths.
  if (ball.x - BALL_R < PITCH.x) {
    if (goalMouthY(ball.y) && ball.x < PITCH.x - GOAL.depth) {
      ball.x = PITCH.x - GOAL.depth + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.5;
    } else {
      ball.x = PITCH.x + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.62;
      if (sounds && Math.abs(ball.vx) > 120) sounds.bounce();
    }
  }
  if (ball.x + BALL_R > PITCH.x + PITCH.w) {
    if (goalMouthY(ball.y) && ball.x > PITCH.x + PITCH.w + GOAL.depth) {
      ball.x = PITCH.x + PITCH.w + GOAL.depth - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.5;
    } else {
      ball.x = PITCH.x + PITCH.w - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.62;
      if (sounds && Math.abs(ball.vx) > 120) sounds.bounce();
    }
  }
  if (ball.y - BALL_R < PITCH.y) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.62;
  }
  if (ball.y + BALL_R > PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.62;
  }
}

function stepPossession(match, sounds) {
  const ball = match.ball;
  if (ball.owner) return;
  // The goalkeeper can parry a fast shot: a ball flying at his goal inside
  // his reach is deflected away instead of flying in. Reach is measured
  // along the line and out from it, since he stands a step off the line.
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of match.players) {
    if (p.role !== 'GK') continue;
    const goalX = p.side === 'home' ? PITCH.x : PITCH.x + PITCH.w;
    const incoming = p.side === 'home' ? ball.vx < -160 : ball.vx > 160;
    const closeY = Math.abs(ball.y - p.y) < 40;
    const closeX = Math.abs(ball.x - p.x) < 60;
    if (incoming && closeY && closeX && Math.abs(ball.x - goalX) < 190) {
      // Parried hard, too fast to trap on the rebound.
      ball.vx = (p.side === 'home' ? 1 : -1) * (300 + speed * 0.5);
      ball.vy = (ball.y - p.y) * 4 + range(match.rng, -120, 120);
      ball.z = 0;
      ball.vz = 0;
      logEvent(match, `${p.name} saves it!`);
      if (sounds) sounds.bounce();
      return;
    }
  }
  // Anyone close and slow enough traps a loose ball — on the ground, at
  // least: a lifted clearance sails over the press.
  if (speed > 620 || ball.z > 24) return;
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best && bestD < PHYSICS.dribbleDistance) {
    ball.owner = best;
    best.hasBall = true;
    best.trapAt = match.time; // a first touch buys a beat before a tackle
    if (sounds) sounds.click();
  }
}

function stepTackles(match) {
  const ball = match.ball;
  if (!ball.owner) return;
  const owner = ball.owner;
  // A first touch buys a beat: nobody can be tackled the instant they trap it.
  if (match.time - (owner.trapAt ?? -10) < 0.6) return;
  for (const p of match.players) {
    if (p.side === owner.side || p === owner) continue;
    const d = distance(p.x, p.y, owner.x, owner.y);
    if (d < 26 && match.rng() < 0.01) {
      // A clean tackle: the ball pops loose, mostly forward, never straight
      // at the goal the tackler is attacking.
      ball.owner = null;
      owner.hasBall = false;
      const dir = TEAMS[p.side].attackDir;
      ball.vx = dir * 130 + range(match.rng, -70, 70);
      ball.vy = (p.y - owner.y) * 2 + range(match.rng, -60, 60);
      logEvent(match, `${p.name} wins it back!`);
      break;
    }
  }
}

function stepControlled(match, input, dt, sounds) {
  const p = controlledPlayer(match);
  if (!p) return;
  let mx = 0;
  let my = 0;
  if (keyDown(input, 'KeyW', 'ArrowUp')) my -= 1;
  if (keyDown(input, 'KeyS', 'ArrowDown')) my += 1;
  if (keyDown(input, 'KeyA', 'ArrowLeft')) mx -= 1;
  if (keyDown(input, 'KeyD', 'ArrowRight')) mx += 1;
  const moving = mx !== 0 || my !== 0;
  p.sprinting = moving && keyDown(input, 'ShiftLeft', 'ShiftRight') && p.stamina > 1;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - PHYSICS.staminaDrain * dt);
  else p.stamina = Math.min(100, p.stamina + PHYSICS.staminaRegen * dt);
  // Dribbling with the ball is slower than running free — that is what lets
  // a presser catch a carrier and what makes passing worth doing.
  const dribbleFactor = p.hasBall ? 0.88 : 1;
  const maxSpeed = PHYSICS.playerMaxSpeed * (p.sprinting ? PHYSICS.sprintMultiplier : 1) * dribbleFactor;
  if (moving) {
    const len = Math.hypot(mx, my);
    p.vx += (mx / len) * PHYSICS.playerAccel * dt;
    p.vy += (my / len) * PHYSICS.playerAccel * dt;
    const v = Math.hypot(p.vx, p.vy);
    if (v > maxSpeed) {
      p.vx = (p.vx / v) * maxSpeed;
      p.vy = (p.vy / v) * maxSpeed;
    }
    if (Math.abs(p.vx) > 8) p.facing = p.vx > 0 ? 1 : -1;
  } else {
    p.vx *= Math.exp(-6 * dt);
    p.vy *= Math.exp(-6 * dt);
  }
  p.speed = Math.hypot(p.vx, p.vy);

  if (p.hasBall) {
    if (input.clicked) passBall(match, p, input, sounds);
    if (keyPressed(input, 'Space')) shootBall(match, p, input, sounds);
  }
}

function stepAI(match, dt) {
  // One presser hunts the ball whenever the other team has it (or it is
  // loose); a second joins in only when the ball is close to our own goal,
  // so midfield stays open enough for attacks to develop.
  const pressers = new Set();
  for (const side of ['home', 'away']) {
    if (match.ball.owner && match.ball.owner.side === side) continue;
    const ownGoalX = side === 'home' ? PITCH.x : PITCH.x + PITCH.w;
    const hunters = match.players
      .filter((q) => q.side === side && q.role !== 'GK')
      .sort((a, b) => distance(a.x, a.y, match.ball.x, match.ball.y) - distance(b.x, b.y, match.ball.x, match.ball.y));
    if (hunters[0]) pressers.add(hunters[0].id);
    if (hunters[1] && Math.abs(match.ball.x - ownGoalX) < 300) pressers.add(hunters[1].id);
  }
  for (const p of match.players) {
    if (p.id === match.controlledId) continue;
    if (p.role === 'GK' && p.dive > 0) p.dive = Math.max(0, p.dive - dt);
    const target = pressers.has(p.id) ? { x: match.ball.x, y: match.ball.y } : aiTarget(p, match);
    let maxSpeed = PHYSICS.playerMaxSpeed * 0.92;
    // The keeper bursts out when a fast ball is heading for his goal: judge
    // by where the ball will cross the line, not where it is now — and stay
    // sharp while an opponent carries the ball in range.
    if (p.role === 'GK') {
      const ball = match.ball;
      const goalX = p.side === 'home' ? PITCH.x : PITCH.x + PITCH.w;
      const closing = p.side === 'home' ? ball.vx < -260 : ball.vx > 260;
      let crossY = ball.y;
      if (closing && !ball.owner) {
        const t = (goalX - ball.x) / ball.vx;
        if (t > 0 && t < 0.6) crossY = ball.y + ball.vy * t;
      }
      const carrierThreat =
        ball.owner && ball.owner.side !== p.side && Math.abs(ball.x - goalX) < 320;
      if ((closing && !ball.owner && Math.abs(ball.x - goalX) < 320 && goalMouthY(crossY)) || carrierThreat) {
        maxSpeed = PHYSICS.playerMaxSpeed * 1.45;
        p.dive = 0.3;
      }
    }
    // An AI player with the ball dribbles upfield, shooting when close.
    if (match.ball.owner === p) {
      if (p.role === 'GK') {
        // A keeper who collects it distributes at once; he never dribbles out.
        passBall(match, p, { mouse: { inside: false } }, null);
      } else {
        const goalX = p.side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
        const distGoal = Math.abs(goalX - p.x);
        // A striker that close does not pass: he shoots.
        if (distGoal < 130 && match.rng() < 0.05) {
          shootBall(match, p, { mouse: { inside: false } }, null);
        } else if (distGoal < 220 && match.rng() < 0.008) {
          shootBall(match, p, { mouse: { inside: false } }, null);
        } else if (match.rng() < 0.012) {
          passBall(match, p, { mouse: { inside: false } }, null);
        }
        // A defender who wins it deep clears it long upfield instead of
        // dribbling out of his own box.
        const ownGoalX = p.side === 'home' ? PITCH.x : PITCH.x + PITCH.w;
        if (p.role !== 'FW' && Math.abs(p.x - ownGoalX) < 260 && match.rng() < 0.05) {
          kickBall(match, p, goalX, PITCH.y + PITCH.h / 2 + range(match.rng, -160, 160), 620, 160, null);
          logEvent(match, `${p.name} clears it long!`);
        }
        const upfield = { x: p.x + TEAMS[p.side].attackDir * 130, y: p.y + (PITCH.y + PITCH.h / 2 - p.y) * 0.2 };
        movePlayer(p, upfield.x, upfield.y, dt, maxSpeed * 0.85);
      }
    } else {
      // A presser runs hard; a carrier is slower, so a chase can win — but
      // not every chase: the carrier can still beat one man with a pass.
      const pressing = pressers.has(p.id);
      movePlayer(p, target.x, target.y, dt, maxSpeed * (pressing ? 1.12 : 1));
    }
    p.speed = Math.hypot(p.vx, p.vy);
  }
}

function stepParticles(match, dt) {
  for (const pt of match.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 520 * dt;
    pt.angle += pt.spin * dt;
  }
  match.particles = match.particles.filter((pt) => pt.life > 0);
}

/** Advance the match one frame. Returns nothing; the renderer reads `match`. */
export function stepMatch(match, input, dt, sounds) {
  match.time += dt;
  match.goalFlash = Math.max(0, match.goalFlash - dt * 0.5);
  match.crowdExcitement += (0.25 - match.crowdExcitement) * dt * 0.25;
  stepParticles(match, dt);

  if (match.state === 'title') {
    // Idle kickabout behind the title: the ball drifts, players amble.
    match.ball.x = PITCH.x + PITCH.w / 2 + Math.sin(match.time * 0.4) * 160;
    match.ball.y = PITCH.y + PITCH.h / 2 + Math.cos(match.time * 0.55) * 90;
    for (const p of match.players) {
      p.x += Math.sin(match.time * 0.5 + p.homeX) * 6 * dt;
      p.y += Math.cos(match.time * 0.4 + p.homeY) * 6 * dt;
    }
    if (keyPressed(input, 'Enter') || input.clicked) startMatch(match, sounds);
    return;
  }

  if (match.state === 'countdown') {
    match.countdown -= dt;
    if (match.countdown <= 0) match.state = 'play';
    return;
  }

  if (match.state === 'goal') {
    match.goalTimer -= dt;
    if (match.goalTimer <= 0) {
      resetKickoff(match, match.lastScorer === 'home' ? 'away' : 'home');
      match.state = 'countdown';
      match.countdown = 1.6;
    }
    return;
  }

  if (match.state === 'fulltime') {
    if (keyPressed(input, 'KeyR') || input.clicked) startMatch(match, sounds);
    return;
  }

  if (match.state === 'paused') {
    if (keyPressed(input, 'KeyP', 'Escape')) match.state = match.prevState;
    return;
  }

  // state === 'play'
  if (keyPressed(input, 'KeyP', 'Escape')) {
    match.prevState = 'play';
    match.state = 'paused';
    return;
  }
  if (keyPressed(input, 'KeyR')) {
    startMatch(match, sounds);
    return;
  }

  // The clock runs out: play two seconds of stoppage time if the ball is
  // still moving, then blow the full-time whistle.
  match.clock -= dt;
  if (match.clock <= 0) {
    const ballSpeed = Math.hypot(match.ball.vx, match.ball.vy);
    if (match.ball.owner || ballSpeed > 60) {
      if (match.clock < -2) endMatch(match, sounds);
    } else {
      match.clock = 0;
      endMatch(match, sounds);
    }
    if (match.state === 'fulltime') return;
  }

  pickControlled(match);
  stepControlled(match, input, dt, sounds);
  stepAI(match, dt);
  for (const p of match.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToPitch(p);
  }
  stepBall(match, dt, sounds);
  stepPossession(match, sounds);
  stepTackles(match);
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export { controlledPlayer, goalMouthY };
