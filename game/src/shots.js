// Staged screenshot scenes (?shot=cover|aim|takeout|final). Each one is
// a real, reachable game state rendered by the game's own code — a live
// end with both teams' stones, a brush trail, and the end, hammer and
// score on the scoreboard — frozen at the moment that tells the story.
import { SHEET } from './config.js';
import { makeStone } from './physics.js';

let nextId = 1;
function placed(team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.id = nextId++;
  s.delivered = true;
  s.angle = angle;
  return s;
}

function brushTrailAlong(points, strength = 1) {
  const trail = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i], [x2, y2] = points[i + 1];
    const steps = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 26));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      trail.push({
        x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t,
        life: strength * (0.35 + 0.65 * ((i + t) / (points.length - 1))),
        angle: Math.atan2(y2 - y1, x2 - x1), scrub: (k % 2 ? 3 : -3),
      });
    }
  }
  return trail;
}

function baseState() {
  nextId = 1;
  return {
    phase: 'slide', stones: [], end: 4, hammer: 'ruby', turnTeam: 'ruby',
    scores: { ruby: 0, amber: 0 }, endScores: [], thrown: { ruby: 0, amber: 0 },
    aimY: SHEET.centreY, spin: 1, chargeSpeed: 298, suggestedSpeed: 298,
    callName: 'Draw', message: '', subMessage: '', sweeping: false,
    brushTrail: [], particles: [], preview: null, banner: null,
    countingIds: new Set(), shotId: null, winner: null, difficulty: 'pro',
    paused: false, muted: false,
  };
}

// Cover: end 4, hammer with You, your fourth stone sliding in under a
// full sweep, brush trail shining behind it, shot stone already yours.
export function coverScene() {
  const s = baseState();
  s.end = 4; s.hammer = 'ruby'; s.turnTeam = 'ruby';
  s.scores = { ruby: 3, amber: 2 };
  s.endScores = [{ ruby: 1, amber: 0 }, { ruby: 0, amber: 2 }, { ruby: 2, amber: 0 }];
  s.thrown = { ruby: 3, amber: 4 };
  const buried = placed('ruby', 1002, 352, 0.7);
  s.stones = [
    placed('amber', 788, 296, 1.9),   // Mara's guard
    placed('ruby', 818, 438, 2.6),    // your guard
    placed('amber', 962, 296, 0.2),   // amber in the 8-foot
    buried,                            // your shot stone, buried
    placed('amber', 1072, 424, 1.2),
    placed('ruby', 1096, 318, 2.1),
    placed('amber', 928, 452, 0.9),
  ];
  const sliding = placed('ruby', 688, 398, 0.5);
  sliding.moving = true; sliding.justThrown = true;
  sliding.vx = 238; sliding.vy = -21; sliding.spin = 1;
  s.stones.push(sliding);
  s.sweeping = true;
  s.brushTrail = brushTrailAlong([[392, 366], [500, 382], [596, 394], [672, 398]]);
  s.shotId = buried.id;
  s.message = 'SWEEP! Bury it on the button';
  s.subMessage = 'End 4 · hammer with You · shot stone: You · hold to sweep, release to lay off';
  return s;
}

// Aim: end 6, tied, the dotted preview bending late around Mara's guard
// toward the button, weight meter showing the called Draw.
export function aimScene() {
  const s = baseState();
  s.phase = 'aim';
  s.end = 6; s.hammer = 'amber'; s.turnTeam = 'ruby';
  s.scores = { ruby: 4, amber: 4 };
  s.endScores = [
    { ruby: 1, amber: 0 }, { ruby: 0, amber: 2 }, { ruby: 2, amber: 0 },
    { ruby: 0, amber: 2 }, { ruby: 1, amber: 0 },
  ];
  s.thrown = { ruby: 5, amber: 5 };
  const shot = placed('amber', 1018, 372, 1.4);
  s.stones = [
    placed('amber', 806, 330, 0.4),   // guard on the centre line
    placed('ruby', 842, 452, 2.2),
    shot,
    placed('ruby', 958, 438, 1.0),
    placed('amber', 1088, 300, 2.8),
    placed('ruby', 1120, 412, 0.6),
    placed('amber', 930, 262, 1.7),
    placed('ruby', 1052, 486, 2.4),
  ];
  const incoming = placed('ruby', SHEET.releaseX, SHEET.centreY, 0.3);
  incoming.delivered = false;
  s.stones.push(incoming);
  s.aimY = SHEET.centreY + 85;   // out-turn draw: swings under the guard, curls up to the button
  s.spin = -1;
  s.suggestedSpeed = 298;
  s.brushTrail = brushTrailAlong([[560, 352], [680, 340], [792, 332]], 0.75);
  s.shotId = shot.id;
  s.message = 'Your call: Draw around the guard (2)';
  s.subMessage = 'Mouse aims · A/D turn · hold & release sets weight · the dotted line curls late';
  return s;
}

// Take-out: end 7, Mara lying shot on the button, your stone at
// take-out weight a heartbeat from contact, ice spray already flying.
export function takeoutScene() {
  const s = baseState();
  s.end = 7; s.hammer = 'ruby'; s.turnTeam = 'ruby';
  s.scores = { ruby: 5, amber: 4 };
  s.endScores = [
    { ruby: 1, amber: 0 }, { ruby: 0, amber: 2 }, { ruby: 2, amber: 0 },
    { ruby: 0, amber: 1 }, { ruby: 2, amber: 0 }, { ruby: 0, amber: 1 },
  ];
  s.thrown = { ruby: 6, amber: 7 };
  const shot = placed('amber', 1014, 366, 0.8);
  s.stones = [
    placed('ruby', 824, 300, 1.6),
    placed('amber', 852, 446, 2.5),
    shot,
    placed('ruby', 966, 452, 0.3),
    placed('amber', 1092, 428, 1.9),
    placed('ruby', 1106, 292, 2.7),
  ];
  const incoming = placed('ruby', 902, 338, 0.45);
  incoming.moving = true; incoming.justThrown = true;
  incoming.vx = 392; incoming.vy = 26; incoming.spin = 1;
  s.stones.push(incoming);
  s.chargeSpeed = 438; s.suggestedSpeed = 438;
  s.brushTrail = brushTrailAlong([[470, 360], [640, 352], [820, 348], [936, 350]], 0.9);
  for (let i = 0; i < 26; i++) {
    s.particles.push({
      x: 930 + (i * 37) % 60, y: 322 + (i * 53) % 58,
      vx: 0, vy: 0, r: 1.6 + (i % 4), life: 0.55 + (i % 5) * 0.1,
    });
  }
  s.shotId = shot.id;
  s.message = 'TAKE-OUT! Remove Mara\'s shot stone and stay';
  s.subMessage = 'End 7 · hammer with You · take-out weight 438 · hit it thin and roll to the button';
  return s;
}

// Final: the cup decided 7–5 after eight ends, last stones still in the
// house, brush trail from the winning draw still shining on the ice.
export function finalScene() {
  const s = baseState();
  s.phase = 'matchEnd';
  s.end = 8; s.hammer = 'ruby'; s.turnTeam = 'ruby';
  s.scores = { ruby: 7, amber: 5 };
  s.endScores = [
    { ruby: 1, amber: 0 }, { ruby: 0, amber: 2 }, { ruby: 2, amber: 0 },
    { ruby: 0, amber: 1 }, { ruby: 1, amber: 0 }, { ruby: 0, amber: 2 },
    { ruby: 2, amber: 0 }, { ruby: 1, amber: 0 },
  ];
  s.thrown = { ruby: 8, amber: 8 };
  const winnerStone = placed('ruby', 1008, 360, 0.6);
  s.stones = [
    placed('amber', 812, 318, 1.3),
    placed('ruby', 846, 440, 2.4),
    placed('amber', 964, 300, 0.5),
    winnerStone,
    placed('amber', 1076, 420, 1.8),
    placed('ruby', 1102, 312, 2.9),
    placed('amber', 936, 448, 0.9),
  ];
  s.countingIds = new Set([winnerStone.id]);
  s.shotId = winnerStone.id;
  s.winner = 'ruby';
  s.brushTrail = brushTrailAlong([[430, 368], [600, 378], [780, 384], [950, 372]], 0.95);
  s.message = 'Champions of the Frostline Cup';
  s.subMessage = 'Eight ends · hammer converted in the eighth · press R to play again';
  return s;
}

export function stagedScene(name) {
  return { cover: coverScene, aim: aimScene, takeout: takeoutScene, final: finalScene }[name]?.() || null;
}
