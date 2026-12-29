// Stone physics: slide, late curl, sweeping, granite collisions.
// Pure functions over plain stone objects, so the AI can run the exact
// same physics on clones when it plans a shot, and node can unit-test it.
import { SHEET, ICE } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false,
           live: true, delivered: false, trail: [] };
}

export function deliverStone(stone, aimY, speed, spin) {
  // Aim is a target line at the tee; the stone starts on the centre line
  // and is thrown a touch wide so its curl brings it back to the line,
  // exactly how a skip holds the broom wide of the target.
  const dx = SHEET.teeX - SHEET.releaseX;
  const dy = aimY - SHEET.centreY;
  const len = Math.hypot(dx, dy);
  stone.x = SHEET.releaseX; stone.y = SHEET.centreY;
  stone.vx = (dx / len) * speed;
  stone.vy = (dy / len) * speed;
  stone.spin = spin;               // -1 out-turn, +1 in-turn (curls down/up)
  stone.moving = true;
  stone.delivered = true;
  stone.trail = [];
  return stone;
}

// Advance every live stone by dt seconds. `sweeping` is true while the
// delivering team brushes in front of its own moving stone: friction and
// curl both drop, so the stone runs farther and holds its line.
export function stepPhysics(stones, dt, sweeping, events = []) {
  for (const s of stones) {
    if (!s.live || !s.moving) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const swept = sweeping && s.delivered && s.justThrown;
    const friction = ICE.friction * (swept ? ICE.sweepFriction : 1);
    // Curl: lateral acceleration perpendicular to travel, growing as the
    // stone slows. This is the whole soul of the sport, so it is tuned
    // to bend a draw about two stone-widths in its last third.
    const curl = s.spin * ICE.curlK / (speed + 90) * (swept ? ICE.sweepCurl : 1);
    const px = -s.vy / speed, py = s.vx / speed;
    s.vx += px * curl * dt;
    s.vy += py * curl * dt;
    const slow = Math.max(0, speed - friction * dt) / speed;
    s.vx *= slow; s.vy *= slow;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 0.9;
    if (swept) s.trail.push({ x: s.x, y: s.y, life: 1 });
  }
  resolveCollisions(stones, events);
  removeOutOfPlay(stones, events);
  return events;
}

// Equal-mass elastic collisions with a whisper of tangential spin
// transfer: a take-out stone rolls sideways off the hit, a draw that
// grazes a guard deflects and dies. Events carry impact speed for audio.
export function resolveCollisions(stones, events = []) {
  const live = stones.filter((s) => s.live);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + ICE.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // Spin kicks the struck stone sideways and wakes both stones up.
      const kick = a.spin * Math.min(26, rel * 0.09);
      b.vx += -ny * kick; b.vy += nx * kick;
      b.spin = a.spin * 0.55;
      a.spin *= 0.45;
      a.moving = Math.hypot(a.vx, a.vy) >= ICE.stopSpeed;
      b.moving = true;
      b.justThrown = false;
      events.push({ type: 'clack', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: rel });
    }
  }
  return events;
}

// A stone is out when it crosses a side line, the back line, or (for the
// delivered stone, once everything rests) stops short of the hog line.
export function removeOutOfPlay(stones, events = []) {
  for (const s of stones) {
    if (!s.live) continue;
    const out = s.y < SHEET.top + 4 || s.y > SHEET.bottom - 4 ||
                s.x > SHEET.backX + SHEET.stoneR || s.x < SHEET.left - 30;
    if (out) {
      s.live = false; s.moving = false;
      events.push({ type: 'out', stone: s });
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => s.live && s.moving);
}

// Run a cloned position to rest: the AI's imagination and the aim preview
// both use this, so what the player is shown is what physics will do.
export function simulateToRest(stones, sweeping = false, maxSeconds = 14) {
  const clones = stones.map((s) => ({ ...s, trail: [] }));
  const dt = 1 / 120;
  for (let t = 0; t < maxSeconds; t += dt) {
    stepPhysics(clones, dt, sweeping);
    if (!anyMoving(clones)) break;
  }
  return clones;
}

// The curling path a delivery will take, sampled for the aim preview:
// a dotted line that visibly bends late, the way the real stone will.
export function previewPath(stones, aimY, speed, spin) {
  const probe = makeStone('ruby', SHEET.releaseX, SHEET.centreY);
  probe.justThrown = true;
  deliverStone(probe, aimY, speed, spin);
  const clones = stones.filter((s) => s.live).map((s) => ({ ...s, trail: [], moving: false, vx: 0, vy: 0 }));
  clones.push(probe);
  const points = [{ x: probe.x, y: probe.y }];
  const dt = 1 / 60;
  for (let t = 0; t < 12; t += dt) {
    stepPhysics(clones, dt, false);
    if (points.length === 0 || Math.hypot(probe.x - points[points.length - 1].x, probe.y - points[points.length - 1].y) > 26) {
      points.push({ x: probe.x, y: probe.y });
    }
    if (!anyMoving(clones)) break;
  }
  return { points, rest: { x: probe.x, y: probe.y, live: probe.live } };
}
