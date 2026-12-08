// Pocket Pitch: tuning constants, pitch geometry and the two teams.
// Every number the game plays by lives here, so the match can be retuned
// without touching the physics, the AI or the renderer.
export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// The pitch sits inside the crowd stands, with a margin all round.
export const PITCH = { x: 118, y: 112, w: 1044, h: 576 };
export const GOAL = { halfWidth: 92, depth: 30 }; // mouth half-width, box depth
export const BALL_R = 8;
export const PLAYER_R = 13;
export const MATCH_SECONDS = 180; // a 3:00 match

export const PHYSICS = {
  playerAccel: 1500,
  playerMaxSpeed: 235,
  sprintMultiplier: 1.45,
  staminaDrain: 34, // per second while sprinting
  staminaRegen: 13, // per second while not sprinting
  ballFriction: 0.42, // per second, exponential damping
  ballMaxSpeed: 980,
  dribbleDistance: 30, // how close a player must be to trap the ball
  passSpeed: 560,
  shootSpeed: 820,
  tackleRadius: 26,
};

export const TEAMS = {
  home: {
    id: 'home',
    name: 'AZURE FC',
    short: 'AZU',
    kit: '#2563eb',
    kitTrim: '#dbeafe',
    skin: '#f2c89b',
    attackDir: 1, // attacks the right-hand goal
    crowd: '#3b82f6',
  },
  away: {
    id: 'away',
    name: 'CRIMSON ROVERS',
    short: 'CRI',
    kit: '#dc2626',
    kitTrim: '#fecaca',
    skin: '#8d5a2b',
    attackDir: -1, // attacks the left-hand goal
    crowd: '#ef4444',
  },
};

// Home-team shape (5-a-side): goalkeeper, two defenders, a midfielder, a forward.
// Positions are fractions of the pitch, measured from the team's own goal.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.28 },
  { role: 'DF', x: 0.26, y: 0.72 },
  { role: 'MF', x: 0.5, y: 0.5 },
  { role: 'FW', x: 0.72, y: 0.5 },
];

export const PLAYER_NAMES = {
  home: ['Ari', 'Ben', 'Cleo', 'Dario', 'Ezra'],
  away: ['Finn', 'Gus', 'Hugo', 'Ivan', 'Jude'],
};
