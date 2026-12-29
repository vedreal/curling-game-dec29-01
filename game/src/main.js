// Frostline Curling Club — match state machine.
// Eight ends against Skip Mara: aim, charge, deliver, sweep, score,
// hammer passes or stays. The AI plans with ai.js, the ice obeys
// physics.js, the rulebook is rules.js, the rink is render.js.
import { VIEW, SHEET, TEAMS, MATCH, MIN_SPEED, MAX_SPEED, SHOT_CALLS, otherTeam } from './config.js';
import { makeStone, deliverStone, stepPhysics, anyMoving, previewPath } from './physics.js';
import { scoreEnd, shotStone, nextHammer, throwingOrder, freeGuardViolation, matchVerdict } from './rules.js';
import { planShot, aiSweepDecision } from './ai.js';
import { drawScene } from './render.js';
import { attachInput } from './input.js';
import { RinkAudio } from './audio.js';
import { stagedScene, coverScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new RinkAudio();

let state = coverScene();
state.phase = 'title';
state.message = 'Welcome to the Frostline Curling Club';
state.subMessage = 'Eight ends against Skip Mara — closest stone to the button scores';
let stoneSeq = 100;
let chargeDir = 1;
let aiTimer = 0;
let aiPlan = null;
let summaryTimer = 0;
let beforeDelivery = null;
let deliveredStone = null;
let prevPhase = 'aim';
let staged = false;

const params = new URLSearchParams(location.search);
if (params.get('shot')) {
  const scene = stagedScene(params.get('shot'));
  if (scene) { state = scene; staged = true; }
}

function freshState(difficulty) {
  return {
    phase: 'aim', stones: [], end: 1, hammer: 'amber', turnTeam: 'ruby',
    scores: { ruby: 0, amber: 0 }, endScores: [], thrown: { ruby: 0, amber: 0 },
    aimY: SHEET.centreY - 30, spin: 1, chargeSpeed: 298, suggestedSpeed: 298,
    callName: 'Draw', message: '', subMessage: '', sweeping: false,
    brushTrail: [], particles: [], preview: null, banner: null,
    countingIds: new Set(), shotId: null, winner: null, difficulty,
    paused: false, muted: false,
  };
}

export function startMatch(difficulty = 'club') {
  state = freshState(difficulty);
  staged = false;
  startEnd();
  say(`Match started. ${difficulty === 'pro' ? 'Pro' : 'Club'} Mara has the hammer in end 1, so you throw first.`);
}

function startEnd() {
  state.stones = [];
  state.thrown = { ruby: 0, amber: 0 };
  state.brushTrail = [];
  state.countingIds = new Set();
  state.shotId = null;
  state.banner = null;
  beginThrow();
}

function throwIndex() { return state.thrown.ruby + state.thrown.amber; }

function beginThrow() {
  const order = throwingOrder(state.hammer);
  state.turnTeam = order[throwIndex()];
  state.countingIds = new Set();
  updateShotStone();
  const stoneNo = state.thrown[state.turnTeam] + 1;
  const last = throwIndex() === MATCH.stonesPerEnd * 2 - 1;
  if (state.turnTeam === 'ruby') {
    state.phase = 'aim';
    const stone = makeStone('ruby', SHEET.releaseX, SHEET.centreY);
    stone.id = stoneSeq++;
    state.stones.push(stone);
    deliveredStone = stone;
    state.message = last
      ? 'Last stone of the end — the hammer shot'
      : `Your stone ${stoneNo} of 8: call it, then deliver`;
    state.subMessage = '1 Guard · 2 Draw · 3 Take-out · mouse aims · A/D turn · hold & release for weight';
  } else {
    state.phase = 'aiAim';
    aiTimer = 1.15;
    aiPlan = null;
    state.message = last ? 'Mara has the hammer — last stone…' : `Skip Mara is reading the ice (stone ${stoneNo} of 8)…`;
    state.subMessage = 'She simulates guards, draws and take-outs, then picks the best house she can make';
  }
  refreshPreview();
}

function refreshPreview() {
  if (state.phase !== 'aim' && state.phase !== 'charge') { state.preview = null; return; }
  const speed = state.phase === 'charge' ? state.chargeSpeed : state.suggestedSpeed;
  const others = state.stones.filter((s) => s !== deliveredStone);
  state.preview = previewPath(others, state.aimY, speed, state.spin);
}

function deliver(team, aimY, speed, spin) {
  beforeDelivery = state.stones.filter((s) => s.live && s.delivered)
    .map((s) => ({ ...s }));
  let stone = deliveredStone;
  if (team === 'amber' || !stone || stone.team !== team) {
    stone = makeStone(team, SHEET.releaseX, SHEET.centreY);
    stone.id = stoneSeq++;
    state.stones.push(stone);
  }
  stone.justThrown = true;
  deliverStone(stone, aimY, speed, spin);
  deliveredStone = stone;
  state.chargeSpeed = speed;
  state.phase = 'slide';
  state.preview = null;
  audio.ensureStarted();
  audio.release();
  const weightName = speed < 275 ? 'Guard weight' : speed < 312 ? 'Draw weight' : speed < 380 ? 'Hack weight' : 'Take-out weight';
  state.message = team === 'ruby'
    ? `${weightName} away — hold to SWEEP!`
    : `Mara plays ${aiPlan?.call || 'her shot'} — ${weightName.toLowerCase()}`;
  state.subMessage = team === 'ruby'
    ? 'Sweeping runs the stone farther and holds its line; lay off to let it curl'
    : 'Watch the line: her sweepers will hold it or let it curl';
}

function settleThrow() {
  const stone = deliveredStone;
  state.sweeping = false;
  audio.setSlide(0, false);
  // Hog-line rule: a delivered stone dying short of the hog line is out.
  let note = '';
  if (stone.live && stone.x < SHEET.hogX) {
    stone.live = false;
    note = 'Short of the hog line — stone removed. ';
  }
  // Free-guard rule among the first five stones.
  const violation = beforeDelivery && freeGuardViolation(
    beforeDelivery, state.stones, stone, throwIndex() + 1);
  if (violation) {
    const guard = state.stones.find((s) => s.id === violation.guard.id);
    if (guard) { guard.live = true; guard.x = violation.guard.x; guard.y = violation.guard.y; guard.vx = 0; guard.vy = 0; guard.moving = false; }
    stone.live = false;
    note = 'Free-guard violation! The guard is replaced and the delivered stone is removed. ';
    showBanner('FREE-GUARD RULE', 'Guards are protected among the first five stones', '#ffd94d');
  }
  stone.justThrown = false;
  state.thrown[stone.team]++;
  updateShotStone();
  if (throwIndex() >= MATCH.stonesPerEnd * 2) { finishEnd(note); return; }
  if (note) state.subMessage = note + state.subMessage;
  beginThrow();
  if (note) state.message = note.trim();
}

function finishEnd(note = '') {
  const result = scoreEnd(state.stones);
  const record = { ruby: 0, amber: 0 };
  if (result.team) record[result.team] = result.points;
  state.endScores.push(record);
  state.scores.ruby += record.ruby;
  state.scores.amber += record.amber;
  state.countingIds = new Set(result.counting.map((c) => c.stone.id));
  const oldHammer = state.hammer;
  state.hammer = nextHammer(state.hammer, result.team);
  state.phase = 'endSummary';
  summaryTimer = 3.4;
  if (!result.team) {
    showBanner(`END ${state.end} BLANKED`, `${TEAMS[oldHammer].name} keep${oldHammer === 'ruby' ? '' : 's'} the hammer — no score`, '#7fe3c8');
    state.message = 'Blank end: nobody scores, hammer stays';
  } else {
    const who = result.team === 'ruby' ? 'You score' : 'Mara scores';
    showBanner(`${who} ${result.points}!`.toUpperCase(),
      `End ${state.end} · hammer passes to ${state.hammer === 'ruby' ? 'You' : 'Mara'}`, TEAMS[result.team].light);
    state.message = `${who} ${result.points} in end ${state.end}`;
    audio.scoreChime(result.points);
  }
  state.subMessage = `${note}Score: You ${state.scores.ruby} — ${state.scores.amber} Mara · click to continue`;
  say(state.message + '. ' + state.subMessage);
}

function advanceAfterEnd() {
  const verdict = matchVerdict(state.scores, state.endScores.length);
  if (verdict?.winner) {
    state.winner = verdict.winner;
    state.phase = 'matchEnd';
    state.banner = null;
    state.message = verdict.winner === 'ruby' ? 'Champions of the Frostline Cup' : 'Mara takes the Frostline Cup';
    state.subMessage = 'Press R or click Play Again for a rematch';
    audio.scoreChime(3);
    say(state.message);
    return;
  }
  state.end++;
  startEnd();
  if (verdict?.extraEnd) {
    state.message = 'Tied! One extra end decides the cup';
    say(state.message);
  }
}

function updateShotStone() {
  const shot = shotStone(state.stones);
  state.shotId = shot?.stone.id ?? null;
  return shot;
}

function showBanner(title, sub, colour) {
  state.banner = { title, sub, colour, at: performance.now() / 1000 };
}

function say(text) { statusEl.textContent = text; }

// ---- per-frame update -------------------------------------------------
let lastTime = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  let dt = Math.min(0.05, (nowMs - lastTime) / 1000);
  lastTime = nowMs;
  if (!state.paused && !staged) update(dt, now);
  else if (staged) updateStaged(dt);
  draw(now);
  requestAnimationFrame(frame);
}

function updateStaged(dt) {
  // Screenshot scenes stay composed; only the trail shimmers.
  for (const p of state.brushTrail) p.life = Math.max(0.3, p.life - dt * 0.01);
}

function update(dt, now) {
  for (const p of state.brushTrail) p.life -= dt * 0.16;
  state.brushTrail = state.brushTrail.filter((p) => p.life > 0);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt * 1.4; }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.banner && state.phase !== 'endSummary' && now - state.banner.at > 2.6) state.banner = null;

  if (state.phase === 'charge') {
    state.chargeSpeed += chargeDir * dt * 265;
    if (state.chargeSpeed >= MAX_SPEED) { state.chargeSpeed = MAX_SPEED; chargeDir = -1; }
    if (state.chargeSpeed <= MIN_SPEED) { state.chargeSpeed = MIN_SPEED; chargeDir = 1; }
    refreshPreview();
  }

  if (state.phase === 'aiAim') {
    aiTimer -= dt;
    if (!aiPlan && aiTimer < 0.75) {
      const last = throwIndex() === MATCH.stonesPerEnd * 2 - 1;
      aiPlan = planShot(state.stones.filter((s) => s.delivered), 'amber', {
        stoneNumber: throwIndex() + 1,
        lastStone: last,
        hammer: state.hammer,
        difficulty: state.difficulty,
        protectLead: state.end >= 7 && state.scores.amber > state.scores.ruby,
      });
      state.aimY = aiPlan.aimY;
      state.spin = aiPlan.spin;
      state.suggestedSpeed = aiPlan.speed;
      state.message = `Mara calls: ${aiPlan.call}`;
    }
    if (aiTimer <= 0 && aiPlan) deliver('amber', aiPlan.aimY, aiPlan.speed, aiPlan.spin);
  }

  if (state.phase === 'slide') {
    const stone = deliveredStone;
    state.sweeping = stone.team === 'ruby'
      ? (input.isDown(' ') || pointerHeld)
      : aiSweepDecision(stone, aiPlan || { speed: 298, aimY: SHEET.centreY });
    const events = [];
    const sub = 4;
    for (let i = 0; i < sub; i++) stepPhysics(state.stones, dt / sub, state.sweeping, events);
    for (const e of events) {
      if (e.type === 'clack') {
        audio.clack(e.power);
        spawnIceSpray(e.x, e.y, Math.min(26, 6 + e.power / 9));
        if (e.power > 190) showBanner('TAKE-OUT!', 'Granite on granite — that stone is gone', '#ff7a6b');
      }
    }
    if (state.sweeping && stone.moving) {
      state.brushTrail.push({
        x: stone.x + stone.vx * 0.09, y: stone.y + stone.vy * 0.09,
        life: 1, angle: Math.atan2(stone.vy, stone.vx),
        scrub: Math.sin(now * 26) * 4,
      });
      if (state.brushTrail.length > 220) state.brushTrail.splice(0, 40);
    }
    audio.setSlide(Math.hypot(stone.vx, stone.vy), state.sweeping);
    updateShotStone();
    if (!anyMoving(state.stones)) settleThrow();
  }

  if (state.phase === 'endSummary') {
    summaryTimer -= dt;
    if (summaryTimer <= 0) advanceAfterEnd();
  }
}

function spawnIceSpray(x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 110;
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26, r: 1.4 + Math.random() * 2.6, life: 0.7 });
  }
}

function draw(now) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const scale = Math.min(w / VIEW.w, h / VIEW.h) * dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#070d1d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  drawScene(ctx, state, now);
  if (state.paused) {
    ctx.fillStyle = 'rgba(6,10,24,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', VIEW.w / 2, VIEW.h / 2);
  }
}

// ---- input wiring -----------------------------------------------------
let pointerHeld = false;

function setCall(index) {
  const call = SHOT_CALLS[index];
  if (!call) return;
  state.callName = call.name;
  state.suggestedSpeed = call.weight;
  if (call.name === 'Take-out') {
    const shot = shotStone(state.stones);
    if (shot && shot.team === 'amber') state.aimY = shot.stone.y - state.spin * 8;
  }
  if (call.name === 'Guard') state.aimY = SHEET.centreY + (state.spin > 0 ? -64 : 64);
  if (call.name === 'Draw') state.aimY = SHEET.centreY - state.spin * 30;
  state.message = `Call: ${call.name} — ${call.hint}`;
  audio.ensureStarted(); audio.uiClick();
  refreshPreview();
}

const input = attachInput(canvas, {
  onAim(p) {
    if (state.phase === 'aim' || state.phase === 'charge') {
      state.aimY = Math.max(SHEET.centreY - 238, Math.min(SHEET.centreY + 238, p.y));
      refreshPreview();
    }
  },
  onPress(p) {
    audio.ensureStarted();
    pointerHeld = true;
    if (state.phase === 'title') {
      startMatch(p.x > VIEW.w / 2 ? 'pro' : 'club');
      return;
    }
    if (state.phase === 'matchEnd') { startMatch(state.difficulty); return; }
    if (state.phase === 'help') { state.phase = prevPhase; return; }
    if (state.phase === 'endSummary') { advanceAfterEnd(); return; }
    if (state.phase === 'aim') {
      state.phase = 'charge';
      state.chargeSpeed = MIN_SPEED;
      chargeDir = 1;
      state.message = 'Charging weight… release to deliver!';
    }
  },
  onRelease() {
    const wasHeld = pointerHeld;
    pointerHeld = false;
    if (wasHeld && state.phase === 'charge') {
      deliver('ruby', state.aimY, state.chargeSpeed, state.spin);
    }
  },
  onKey(key, isDown) {
    if (!isDown) {
      if (key === ' ' && state.phase === 'charge') {
        deliver('ruby', state.aimY, state.chargeSpeed, state.spin);
      }
      return;
    }
    audio.ensureStarted();
    if (key === 'm') { state.muted = audio.toggleMute(); state.subMessage = state.muted ? 'Sound off (M to unmute)' : 'Sound on'; return; }
    if (key === 'p') { state.paused = !state.paused; return; }
    if (key === 'h') {
      if (state.phase === 'help') state.phase = prevPhase;
      else { prevPhase = state.phase; state.phase = 'help'; }
      return;
    }
    if (key === 'r' && state.phase !== 'title') { startMatch(state.difficulty); return; }
    if (state.phase === 'title' && (key === 'enter' || key === ' ')) { startMatch('club'); return; }
    if (state.phase === 'matchEnd' && key === 'enter') { startMatch(state.difficulty); return; }
    if (state.phase !== 'aim' && state.phase !== 'charge') return;
    if (key === 'a' || key === 'q' || key === 'arrowleft') { state.spin = -1; refreshPreview(); }
    if (key === 'd' || key === 'e' || key === 'arrowright') { state.spin = 1; refreshPreview(); }
    if (key === 'arrowup' || key === 'w') { state.aimY -= 7; refreshPreview(); }
    if (key === 'arrowdown' || key === 's') { state.aimY += 7; refreshPreview(); }
    if (key === '1') setCall(0);
    if (key === '2') setCall(1);
    if (key === '3') setCall(2);
    if (key === ' ' && state.phase === 'aim') {
      state.phase = 'charge';
      state.chargeSpeed = MIN_SPEED;
      chargeDir = 1;
      state.message = 'Charging weight… release Space to deliver!';
    }
    state.aimY = Math.max(SHEET.centreY - 238, Math.min(SHEET.centreY + 238, state.aimY));
  },
});

if (staged && state.phase === 'aim') {
  deliveredStone = state.stones[state.stones.length - 1];
  refreshPreview();
}
window.__frostline = { get state() { return state; }, startMatch };
requestAnimationFrame(frame);
