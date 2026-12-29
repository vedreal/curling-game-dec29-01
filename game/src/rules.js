// The laws of the end: who throws, what counts, who holds the hammer.
// Kept apart from physics so the scoreboard, the AI and the tests all
// read the same rulebook.
import { SHEET, MATCH, otherTeam } from './config.js';

export const distToButton = (s) => Math.hypot(s.x - SHEET.teeX, s.y - SHEET.centreY);
export const inHouse = (s) => s.live && distToButton(s) <= SHEET.houseR + SHEET.stoneR;
export const inFreeGuardZone = (s) =>
  s.live && !inHouse(s) && s.x > SHEET.hogX && s.x < SHEET.teeX &&
  Math.abs(s.y - SHEET.centreY) < SHEET.houseR;

// Only one team scores an end: the team with the stone closest to the
// button counts every one of its stones closer than the opponent's best.
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse)
    .map((s) => ({ team: s.team, d: distToButton(s), stone: s }))
    .sort((a, b) => a.d - b.d);
  if (counting.length === 0) return { team: null, points: 0, counting: [] };
  const winner = counting[0].team;
  const bestOther = counting.find((c) => c.team !== winner);
  const limit = bestOther ? bestOther.d : Infinity;
  const scored = counting.filter((c) => c.team === winner && c.d < limit);
  return { team: winner, points: scored.length, counting: scored };
}

// Who is lying shot right now, and by how much — the live "shot stone"
// readout that makes every delivery tense.
export function shotStone(stones) {
  const inPlay = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (inPlay.length === 0) return null;
  const best = inPlay[0];
  const rival = inPlay.find((s) => s.team !== best.team);
  return { stone: best, team: best.team, margin: rival ? distToButton(rival) - distToButton(best) : null };
}

// Hammer (last stone) passes to the team that did not score; a blanked
// end keeps the hammer where it is. That single rule is why teams blank
// ends on purpose, and the game says so when it happens.
export function nextHammer(hammer, scoredTeam) {
  if (!scoredTeam) return hammer;
  return otherTeam(scoredTeam);
}

// Throwing order for an end: the non-hammer team leads, then alternate,
// so the hammer team's eighth stone is the last of the end.
export function throwingOrder(hammer) {
  const lead = otherTeam(hammer);
  const order = [];
  for (let i = 0; i < MATCH.stonesPerEnd; i++) order.push(lead, hammer);
  return order;
}

// Free-guard rule, simplified and announced in game: among the first
// five stones of an end, an opponent guard in the free-guard zone may
// not be removed; if it is, it is replaced and the delivered stone is
// removed. Returns a verdict the caller applies.
export function freeGuardViolation(before, after, delivered, stoneNumber) {
  if (stoneNumber > MATCH.freeGuardStones) return null;
  for (const was of before) {
    if (was.team === delivered.team || !inFreeGuardZone(was)) continue;
    const now = after.find((s) => s.id === was.id);
    if (!now || !now.live) return { guard: was };
  }
  return null;
}

// Match verdict after the last end; a tie plays one extra end with the
// hammer where the blank/score rules left it.
export function matchVerdict(scores, endsPlayed) {
  if (endsPlayed < MATCH.ends) return null;
  if (scores.ruby === scores.amber) return { extraEnd: true };
  return { winner: scores.ruby > scores.amber ? 'ruby' : 'amber' };
}
