// Pocket Pitch: everything the player sees — the stands and crowd, the
// marked pitch, the goals, the kits, the ball, the scoreboard and clock,
// the menus and the goal celebration. All drawn on one canvas, no images.
import { BALL_R, CANVAS_H, CANVAS_W, GOAL, PITCH, PLAYER_R, TEAMS } from './config.js';
import { clamp } from './random.js';
import { formatClock } from './world.js';

const GOAL_TOP = PITCH.y + PITCH.h / 2 - GOAL.halfWidth;
const GOAL_BOTTOM = PITCH.y + PITCH.h / 2 + GOAL.halfWidth;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, match) {
  // Two stands, top and bottom, packed with dots that bounce with excitement.
  const rows = 3;
  const cols = 46;
  const excitement = match.crowdExcitement;
  for (const side of [0, 1]) {
    const baseY = side === 0 ? 34 : CANVAS_H - 34;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const rng = (c * 7919 + r * 104729 + side * 31) % 100;
        const homeFan = rng < 52;
        const x = 60 + (c / (cols - 1)) * (CANVAS_W - 120) + ((r % 2) * 9 - 4);
        const y = baseY + (side === 0 ? r * 15 : -r * 15);
        const jump = excitement * Math.abs(Math.sin(match.time * 7 + c * 0.9 + r)) * 7;
        ctx.fillStyle = homeFan ? TEAMS.home.crowd : TEAMS.away.crowd;
        if (rng % 11 === 0) ctx.fillStyle = '#f8fafc';
        if (rng % 17 === 0) ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(x, y - jump, 4.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Hoardings carry the game's own made-up sponsors, below the pitch where
  // the scoreboard never covers them.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const boards = ['POCKET PITCH', 'AZURE COLA', 'ROVERS BOOTS', 'TOP BIN SPORTS', 'MEGA KICKS'];
  boards.forEach((text, i) => {
    const x = 150 + i * 245;
    ctx.fillStyle = i % 2 === 0 ? '#0f766e' : '#1e3a8a';
    roundRect(ctx, x - 105, PITCH.y + PITCH.h + 8, 210, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x, PITCH.y + PITCH.h + 19);
  });
}

function drawPitch(ctx) {
  // Mown stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 12, PITCH.y, PITCH.w / 12 + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty and six-yard boxes, both ends.
  for (const left of [true, false]) {
    const x0 = left ? PITCH.x : PITCH.x + PITCH.w;
    const dir = left ? 1 : -1;
    ctx.strokeRect(left ? x0 : x0 - 168, PITCH.y + 108, 168, PITCH.h - 216);
    ctx.strokeRect(left ? x0 : x0 - 68, PITCH.y + 188, 68, PITCH.h - 376);
    ctx.beginPath();
    ctx.arc(x0 + dir * 118, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 168, PITCH.y + PITCH.h / 2, 62, left ? -Math.PI / 3 : Math.PI - Math.PI / 3, left ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Corner arcs: a quarter circle tucked into each corner.
    for (const top of [true, false]) {
      const cx = left ? PITCH.x : PITCH.x + PITCH.w;
      const cy = top ? PITCH.y : PITCH.y + PITCH.h;
      const a0 = left ? (top ? 0 : -Math.PI / 2) : (top ? Math.PI / 2 : Math.PI);
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const left of [true, false]) {
    const x0 = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, GOAL_TOP, GOAL.depth, GOAL_BOTTOM - GOAL_TOP);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let gx = x0 + 6; gx < x0 + GOAL.depth; gx += 7) {
      ctx.beginPath();
      ctx.moveTo(gx, GOAL_TOP);
      ctx.lineTo(gx, GOAL_BOTTOM);
      ctx.stroke();
    }
    for (let gy = GOAL_TOP + 8; gy < GOAL_BOTTOM; gy += 9) {
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + GOAL.depth, gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(left ? PITCH.x - 4 : PITCH.x + PITCH.w - 2, GOAL_TOP - 4, 6, 8);
    ctx.fillRect(left ? PITCH.x - 4 : PITCH.x + PITCH.w - 2, GOAL_BOTTOM - 4, 6, 8);
    ctx.fillRect(left ? PITCH.x - 4 : PITCH.x + PITCH.w - 2, GOAL_TOP - 4, 6, GOAL_BOTTOM - GOAL_TOP + 8);
  }
}

function drawPlayer(ctx, p, isControlled, match) {
  const team = TEAMS[p.side];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring and stamina arc.
  if (isControlled) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
    if (p.stamina < 99) {
      ctx.strokeStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 11, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
      ctx.stroke();
    }
  }
  // Body: kit shirt, head, number.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.kitTrim;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R - 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.skin;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 2, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 7);
  // Name tag for the controlled player and the ball carrier.
  if (isControlled || p.hasBall) {
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    const label = `${p.name} · ${p.role}`;
    const w = ctx.measureText(label).width + 12;
    roundRect(ctx, p.x - w / 2, p.y - PLAYER_R - 26, w, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText(label, p.x, p.y - PLAYER_R - 18);
  }
  void match;
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.12; // a shot rises: the shadow stays on the grass
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 4, BALL_R, BALL_R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  const scale = 1 + ball.z / 900;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + ball.x * 0.02;
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5.6 * scale, by + Math.sin(a) * 5.6 * scale, 1.6 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, match) {
  for (const pt of match.particles) {
    ctx.save();
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.angle);
    ctx.fillStyle = pt.color;
    ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.6);
    ctx.restore();
  }
}

function drawAim(ctx, match) {
  const p = match.players.find((q) => q.id === match.controlledId);
  if (!p || !p.hasBall || match.state !== 'play') return;
  ctx.strokeStyle = 'rgba(253,224,71,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  const tx = match.mouseX ?? p.x + p.facing * 120;
  const ty = match.mouseY ?? p.y;
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawScoreboard(ctx, match) {
  const w = 460;
  const x = (CANVAS_W - w) / 2;
  const y = 66;
  ctx.fillStyle = 'rgba(15,23,42,0.92)';
  roundRect(ctx, x, y, w, 40, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#60a5fa';
  ctx.textAlign = 'right';
  ctx.fillText('AZURE FC', x + 132, y + 21);
  ctx.fillStyle = '#f87171';
  ctx.textAlign = 'left';
  ctx.fillText('CRIMSON ROVERS', x + w - 132, y + 21);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${match.score.home} — ${match.score.away}`, x + w / 2, y + 21);
  // Clock chip.
  ctx.fillStyle = '#f8fafc';
  roundRect(ctx, x + w / 2 - 34, y - 26, 68, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px system-ui, monospace';
  ctx.fillText(formatClock(match.clock), x + w / 2, y - 15);
  // Event ticker under the board.
  if (match.events.length > 0) {
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    const text = match.events[0].text;
    const tw = ctx.measureText(text).width + 20;
    roundRect(ctx, x + w / 2 - tw / 2, y + 48, tw, 22, 9);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(text, x + w / 2, y + 59);
  }
}

function drawHints(ctx, match, sounds) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD / arrows — move    Click — pass    Space — shoot    Shift — sprint', 24, CANVAS_H - 18);
  ctx.textAlign = 'right';
  ctx.fillText(`P pause · R restart · M ${sounds.muted ? 'unmute' : 'mute'}`, CANVAS_W - 24, CANVAS_H - 18);
  void match;
}

function drawCountdown(ctx, match) {
  const n = Math.ceil(match.countdown);
  ctx.fillStyle = 'rgba(15,23,42,0.45)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(match.countdown > 1.6 ? 'READY…' : String(n), CANVAS_W / 2, CANVAS_H / 2 - 40);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('Azure FC to kick off', CANVAS_W / 2, CANVAS_H / 2 + 40);
}

function drawGoalBanner(ctx, match) {
  const pulse = 1 + Math.sin(match.time * 10) * 0.04;
  ctx.save();
  ctx.translate(CANVAS_W / 2, 300);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(15,23,42,0.8)';
  roundRect(ctx, -260, -58, 520, 116, 18);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -8);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[match.lastScorer].name}  ${match.score.home} — ${match.score.away}`, 0, 36);
  ctx.restore();
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(10,25,15,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('POCKET PITCH', CANVAS_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Azure FC  vs  Crimson Rovers  ·  5-a-side arcade soccer', CANVAS_W / 2, 322);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('You control the Azure player nearest the ball — dribble, pass and shoot.', CANVAS_W / 2, 372);
  ctx.fillText('WASD / arrows to move · Click to pass · Space to shoot · Shift to sprint', CANVAS_W / 2, 400);
  ctx.fillText('First to the final whistle wins. Three minutes, no draws settled by luck.', CANVAS_W / 2, 428);
  const blink = Math.sin(match.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('—  CLICK OR PRESS ENTER TO KICK OFF  —', CANVAS_W / 2, 500);
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('An original game · no real clubs, no licensed anything · made for make.fun', CANVAS_W / 2, 560);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(10,25,15,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = 'rgba(15,23,42,0.92)';
  roundRect(ctx, CANVAS_W / 2 - 300, 220, 600, 300, 20);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 272);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`AZURE FC  ${match.score.home} — ${match.score.away}  CRIMSON ROVERS`, CANVAS_W / 2, 340);
  const { home, away } = match.score;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = home === away ? '#e2e8f0' : '#4ade80';
  ctx.fillText(
    home === away ? 'Honours even — a proper derby.' : `${home > away ? 'Azure FC' : 'Crimson Rovers'} win the derby!`,
    CANVAS_W / 2,
    398,
  );
  const blink = Math.sin(match.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R or click to play again', CANVAS_W / 2, 462);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,25,15,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 20);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('Press P to resume', CANVAS_W / 2, CANVAS_H / 2 + 30);
}

/** Draw one frame of the match. */
export function drawGame(ctx, match, sounds) {
  // Surround: dark green concourse.
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawCrowd(ctx, match);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, ball on top, then effects.
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p.id === match.controlledId && match.state === 'play', match);
  drawBall(ctx, match.ball);
  drawAim(ctx, match);
  drawParticles(ctx, match);
  drawScoreboard(ctx, match);
  drawHints(ctx, match, sounds);

  if (match.state === 'title') drawTitle(ctx, match);
  else if (match.state === 'countdown') drawCountdown(ctx, match);
  else if (match.state === 'goal') drawGoalBanner(ctx, match);
  else if (match.state === 'fulltime') drawFullTime(ctx, match);
  else if (match.state === 'paused') drawPaused(ctx);
}
