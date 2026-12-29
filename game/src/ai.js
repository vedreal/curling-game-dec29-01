// Skip Mara, the amber AI: she plans by imagination, not by script.
// Every candidate delivery is run through the real physics on cloned
// stones and the resulting house is scored, so guards, draws, freezes
// and take-outs all emerge from one honest evaluation function.
import { SHEET, otherTeam } from './config.js';
import { makeStone, deliverStone, stepPhysics, anyMoving } from './physics.js';
import { scoreEnd, distToButton, inHouse, inFreeGuardZone, freeGuardViolation } from './rules.js';

// How good is this house for `team`? Points that would score now count
// most, then shot stone, then stones buried in the house, then guards
// standing in front of counting stones. Context bends the values: with
// hammer and last stone she hunts points; without it, she steals or
// blanks; late in the match, protecting a lead beats chasing.
export function evaluatePosition(stones, team, context = {}) {
  const foe = otherTeam(team);
  const scored = scoreEnd(stones);
  // A point lying shot on stone 2 is worth little — it will be taken
  // out. Score-now value matures as the end runs out of stones.
  const maturity = context.stoneNumber ? Math.min(1, context.stoneNumber / 14) : 1;
  const scoreWeight = 0.2 + 0.8 * maturity;
  let value = 0;
  if (scored.team === team) value += (100 + scored.points * 46) * scoreWeight;
  if (scored.team === foe) value -= (100 + scored.points * 46) * scoreWeight;
  for (const s of stones) {
    if (!s.live) continue;
    const d = distToButton(s);
    const mine = s.team === team;
    if (inHouse(s)) {
      const closeness = Math.max(0, 1 - d / (SHEET.houseR + SHEET.stoneR));
      value += (mine ? 1 : -1) * (10 + closeness * closeness * 34) * (0.35 + 0.65 * maturity);
      if (d < SHEET.ring4) value += (mine ? 16 : -16) * (0.35 + 0.65 * maturity); // buried in the 4-foot
    } else if (inFreeGuardZone(s)) {
      // A guard is worth most when it stands in front of a counting stone.
      const shields = stones.some((o) => o.live && o.team === s.team && inHouse(o) &&
        Math.abs(o.y - s.y) < SHEET.stoneR * 2.4 && o.x > s.x);
      value += (mine ? 1 : -1) * (shields ? 21 : 8);
    }
  }
  if (context.lastStone && context.hammer === team && scored.team === team) {
    value += scored.points * 22;                          // hammer must convert
  }
  if (context.lastStone && context.hammer !== team && !scored.team) {
    value += 30;                                          // blank keeps hammer away
  }
  if (context.protectLead && scored.team === foe) value -= 26;
  return value;
}

function simulateCandidate(stones, team, aimY, speed, spin) {
  const clones = stones.filter((s) => s.live)
    .map((s) => ({ ...s, trail: [], vx: 0, vy: 0, moving: false }));
  const thrown = makeStone(team, SHEET.releaseX, SHEET.centreY);
  thrown.id = 'candidate';
  thrown.justThrown = true;
  deliverStone(thrown, aimY, speed, spin);
  clones.push(thrown);
  const dt = 1 / 60;
  for (let t = 0; t < 13; t += dt) {
    stepPhysics(clones, dt, false);
    if (!anyMoving(clones)) break;
  }
  return { clones, thrown };
}

// Search aim x weight x turn. Candidate weights cluster on the named
// shots (guard, draw, hack, take-out, peel) because that is where good
// curling shots live; aim sweeps across the house and the guards.
export function planShot(stones, team, context = {}, rng = Math.random) {
  const speeds = [246, 262, 284, 298, 312, 330, 372, 416, 448, 492];
  let best = null;
  for (const spin of [1, -1]) {
    for (let aimOff = -176; aimOff <= 176; aimOff += 16) {
      for (const speed of speeds) {
        const aimY = SHEET.centreY + aimOff;
        const { clones, thrown } = simulateCandidate(stones, team, aimY, speed, spin);
        let value = evaluatePosition(clones, team, context);
        // Never plan an illegal free-guard removal; never waste a stone
        // short of the hog line or straight through the house.
        const before = stones.filter((s) => s.live);
        if (freeGuardViolation(before, clones, thrown, context.stoneNumber ?? 99)) value -= 400;
        // Early in the end a centre guard is a plan, not a point: it
        // shapes every later shot, so Mara values it before the house fills.
        if ((context.stoneNumber ?? 99) <= 5 && thrown.live && inFreeGuardZone(thrown)) {
          value += 72 - Math.abs(thrown.y - SHEET.centreY) * 0.16;
        }
        // Hit and stay beats peel-and-roll-out when both remove the stone.
        if (!thrown.live) value -= speed > 400 ? 18 : 34;
        if (thrown.live && thrown.x < SHEET.hogX) value -= 60;
        if (!best || value > best.value) best = { aimY, speed, spin, value };
      }
    }
  }
  // Difficulty is execution noise, not worse judgement: Club Mara's hand
  // shakes a little, Pro Mara's barely at all.
  const noise = context.difficulty === 'pro' ? 2.2 : 7.5;
  best.aimY += (rng() * 2 - 1) * noise;
  best.speed += (rng() * 2 - 1) * noise * 0.55;
  best.call = nameTheShot(best, stones, team);
  return best;
}

// A skip calls the shot out loud; Mara does too, so the player learns
// the vocabulary by playing against her.
export function nameTheShot(plan, stones, team) {
  if (plan.speed >= 400) return 'Take-out';
  if (plan.speed <= 268) return 'Guard';
  const foeBest = stones.filter((s) => s.live && s.team !== team && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b))[0];
  if (foeBest && Math.abs(plan.aimY - foeBest.y) < 40 && plan.speed > 300) return 'Hit and roll';
  if (Math.abs(plan.aimY - SHEET.centreY) < 46) return 'Draw to the button';
  return 'Draw around the guard';
}

// Mara sweeps her own stone when it is dying short of the house or
// curling off the called line, and lays off when it is heavy.
export function aiSweepDecision(stone, plan) {
  if (!stone.moving) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  const reach = stone.x + (speed * speed) / (2 * 55);
  const wantsHouse = plan.speed < 340;
  if (wantsHouse && reach < SHEET.teeX - 30 && stone.x > SHEET.hogX - 160) return true;
  if (plan.speed >= 400 && Math.abs(stone.y - plan.aimY) > 34 && stone.x < SHEET.teeX - 260) return true;
  return false;
}
