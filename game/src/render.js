// Rendering the Frostline rink: aurora-lit boards, pebbled ice, granite
// stones, scrubbing sweepers with a fading brush trail, and a scoreboard
// that always shows the end, the hammer and the score. Everything is
// drawn with canvas paths — no images, no fonts, no network.
import { VIEW, SHEET, TEAMS, WEIGHTS, MIN_SPEED, MAX_SPEED, MATCH } from './config.js';
import { distToButton } from './rules.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

// Deterministic pebble/scratch texture so the ice looks the same every load.
const PEBBLES = [];
const SCRATCHES = [];
{
  let seed = 20261229;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 2600; i++) PEBBLES.push({ x: SHEET.left + rnd() * (SHEET.right - SHEET.left), y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top), r: 0.6 + rnd() * 1.5, a: 0.05 + rnd() * 0.13 });
  for (let i = 0; i < 90; i++) SCRATCHES.push({ x: SHEET.left + rnd() * 1000, y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top), len: 30 + rnd() * 130, a: 0.04 + rnd() * 0.07 });
}

export function drawScene(ctx, state, time) {
  drawArena(ctx, time);
  drawSheet(ctx);
  drawBrushTrail(ctx, state);
  if (state.phase === 'aim' || state.phase === 'charge') drawAimPreview(ctx, state, time);
  drawStones(ctx, state, time);
  drawSweepers(ctx, state, time);
  drawParticles(ctx, state);
  drawHouseCam(ctx, state);
  drawScoreboard(ctx, state);
  drawBottomBar(ctx, state, time);
  if (state.banner) drawBanner(ctx, state, time);
  if (state.phase === 'title') drawTitle(ctx, state, time);
  if (state.phase === 'matchEnd') drawMatchEnd(ctx, state, time);
  if (state.phase === 'help') drawHelp(ctx, state);
}

// Deep-navy hall, aurora ribbons over the far boards, timber surround
// and pennant bunting in both teams' colours: a rink with character.
export function drawArena(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#0a1226'); g.addColorStop(0.55, '#101d3a'); g.addColorStop(1, '#0a1020');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.w; x += 16) {
      const y = 26 + band * 17 + Math.sin(x / 190 + time * 0.35 + band * 1.7) * 13;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,224,190,0.20)', 'rgba(120,140,255,0.16)', 'rgba(200,110,255,0.10)'][band];
    ctx.lineWidth = 15 - band * 3; ctx.lineCap = 'round'; ctx.stroke();
  }
  // Timber boards around the sheet.
  ctx.fillStyle = '#5a3d24';
  roundRect(ctx, SHEET.left - 26, SHEET.top - 26, (SHEET.right - SHEET.left) + 52, (SHEET.bottom - SHEET.top) + 52, 18); ctx.fill();
  ctx.fillStyle = '#6d4b2c';
  roundRect(ctx, SHEET.left - 18, SHEET.top - 18, (SHEET.right - SHEET.left) + 36, (SHEET.bottom - SHEET.top) + 36, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
  for (let x = SHEET.left - 10; x < SHEET.right + 14; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.top - 18); ctx.lineTo(x, SHEET.top - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, SHEET.bottom + 2); ctx.lineTo(x, SHEET.bottom + 18); ctx.stroke();
  }
  // Pennant bunting along the top board.
  const cols = ['#c62f3b', '#e8a812', '#1f8a8c', '#e8eef7'];
  for (let i = 0; i < 28; i++) {
    const x = SHEET.left + 8 + i * 41;
    ctx.fillStyle = cols[i % 4];
    ctx.beginPath(); ctx.moveTo(x, SHEET.top - 24); ctx.lineTo(x + 20, SHEET.top - 24); ctx.lineTo(x + 10, SHEET.top - 8); ctx.closePath(); ctx.fill();
  }
}

// Pebbled ice, painted lines and the house: blue 12-foot, white 8-foot,
// red 4-foot, white button. Ring numbers sit on the rings themselves.
export function drawSheet(ctx) {
  const g = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  g.addColorStop(0, '#dcecf5'); g.addColorStop(0.5, '#eef6fa'); g.addColorStop(1, '#d7e9f2');
  ctx.fillStyle = g;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10); ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10); ctx.clip();
  for (const p of PEBBLES) { ctx.fillStyle = `rgba(120,160,190,${p.a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  ctx.strokeStyle = 'rgba(140,175,200,0.5)'; ctx.lineWidth = 1;
  for (const s of SCRATCHES) { ctx.globalAlpha = s.a * 3; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.len, s.y + 2); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // The far house at the hack end, painted fainter: a real sheet has a
  // house at both ends, and the delivery starts on its button.
  ctx.globalAlpha = 0.33;
  for (const [r, col] of [[SHEET.houseR, '#2b5ea7'], [SHEET.ring8, '#f4f8fb'], [SHEET.ring4, '#c62f3b'], [SHEET.buttonR + 13, '#f4f8fb']]) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(SHEET.releaseX, SHEET.centreY, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Aurora reflected in the ice, and the club name frozen into the sheet.
  for (let band = 0; band < 2; band++) {
    ctx.beginPath();
    for (let x = SHEET.left; x <= SHEET.right; x += 24) {
      const y = 168 + band * 26 + Math.sin(x / 230 + band * 2) * 12;
      if (x === SHEET.left) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band ? 'rgba(120,140,255,0.10)' : 'rgba(64,224,190,0.13)';
    ctx.lineWidth = 13; ctx.lineCap = 'round'; ctx.stroke();
  }
  label(ctx, 'F R O S T L I N E', 428, SHEET.bottom - 34, 21, 'rgba(43,94,167,0.20)', 'center', 900);
  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(198,47,59,0.35)'; ctx.lineWidth = 2;
  line(ctx, SHEET.left + 6, SHEET.centreY, SHEET.right - 6, SHEET.centreY);
  line(ctx, SHEET.teeX, SHEET.top + 8, SHEET.teeX, SHEET.bottom - 8);
  // Hog line (thick red) and back line.
  ctx.fillStyle = 'rgba(198,47,59,0.85)';
  ctx.fillRect(SHEET.hogX - 5, SHEET.top + 6, 10, SHEET.bottom - SHEET.top - 12);
  ctx.fillStyle = 'rgba(30,60,110,0.7)';
  ctx.fillRect(SHEET.backX - 2, SHEET.top + 6, 4, SHEET.bottom - SHEET.top - 12);
  label(ctx, 'HOG LINE', SHEET.hogX, SHEET.top + 24, 11, 'rgba(140,30,40,0.85)', 'center', 800);
  label(ctx, 'BACK LINE', SHEET.backX, SHEET.bottom - 14, 11, 'rgba(30,60,110,0.8)', 'center', 800);
  // The house.
  ring(ctx, SHEET.houseR, '#2b5ea7');
  ring(ctx, SHEET.ring8, '#f4f8fb');
  ring(ctx, SHEET.ring4, '#c62f3b');
  ring(ctx, SHEET.buttonR + 13, '#f4f8fb');
  ring(ctx, 7, '#c62f3b');
  label(ctx, '12', SHEET.teeX, SHEET.centreY - SHEET.houseR + 24, 17, '#ffffff', 'center', 900);
  label(ctx, '8', SHEET.teeX, SHEET.centreY - SHEET.ring8 + 22, 15, '#2b5ea7', 'center', 900);
  label(ctx, '4', SHEET.teeX, SHEET.centreY - SHEET.ring4 + 20, 14, '#ffffff', 'center', 900);
  label(ctx, 'BUTTON', SHEET.teeX, SHEET.centreY + SHEET.houseR - 12, 11, 'rgba(255,255,255,0.92)', 'center', 800);
  // Hacks (footholds) and the delivery stone's starting circle.
  ctx.fillStyle = '#22344f';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 34, 34, 13, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY + 21, 34, 13, 5); ctx.fill();
  label(ctx, 'HACK', SHEET.hackX - 8, SHEET.centreY - 48, 11, 'rgba(34,52,79,0.75)', 'center', 800);
  ctx.strokeStyle = 'rgba(34,52,79,0.4)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
  ctx.beginPath(); ctx.arc(SHEET.releaseX, SHEET.centreY, SHEET.stoneR + 7, 0, 7); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function ring(ctx, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.centreY, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,70,0.18)'; ctx.lineWidth = 1.5; ctx.stroke();
}

// The swept path: a bright sheen ribbon with brush streaks where the
// brooms have polished the pebble flat. It fades over a few seconds.
export function drawBrushTrail(ctx, state) {
  const trail = state.brushTrail || [];
  for (const p of trail) {
    ctx.fillStyle = `rgba(255,255,255,${0.52 * p.life})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 40, 20, p.angle || 0, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(160,225,245,${0.30 * p.life})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 40, 11, p.angle || 0, 0, 7); ctx.fill();
    ctx.strokeStyle = `rgba(50,120,175,${0.55 * p.life})`;
    ctx.lineWidth = 2.4;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(p.x - 30, p.y + i * 7);
      ctx.lineTo(p.x + 30, p.y + i * 7 + (p.scrub || 0));
      ctx.stroke();
    }
  }
}

// Granite stones with speckled bodies and team handles; counting stones
// wear a pulsing gold halo, the shot stone a small crown marker.
export function drawStones(ctx, state, time) {
  const sorted = [...state.stones].filter((s) => s.live).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, s, state, time);
}

export function drawStone(ctx, s, state, time) {
  const team = TEAMS[s.team];
  ctx.fillStyle = 'rgba(25,50,80,0.28)';
  ctx.beginPath(); ctx.ellipse(s.x + 4, s.y + 7, SHEET.stoneR, SHEET.stoneR * 0.82, 0, 0, 7); ctx.fill();
  if (state.countingIds && state.countingIds.has(s.id)) {
    ctx.strokeStyle = `rgba(255,190,40,${0.65 + Math.sin(time * 5) * 0.3})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR + 6, 0, 7); ctx.stroke();
  }
  const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, SHEET.stoneR);
  g.addColorStop(0, '#f2f4f6'); g.addColorStop(0.55, '#b9c2ca'); g.addColorStop(1, '#77828d');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(40,55,70,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Granite speckle, fixed per stone.
  ctx.fillStyle = 'rgba(70,85,100,0.5)';
  const seed = (s.id || 1) * 37;
  for (let i = 0; i < 9; i++) {
    const a = ((seed * (i + 3)) % 628) / 100, r = 4 + ((seed * (i + 7)) % 10);
    ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 1.3, 0, 7); ctx.fill();
  }
  // Handle: team-coloured top plate and grip, rotated by the stone's turn.
  ctx.fillStyle = team.main;
  ctx.beginPath(); ctx.arc(s.x, s.y, 10.5, 0, 7); ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.save();
  ctx.translate(s.x, s.y); ctx.rotate(s.angle || 0);
  const hg = ctx.createLinearGradient(0, -5, 0, 5);
  hg.addColorStop(0, team.light); hg.addColorStop(0.5, team.main); hg.addColorStop(1, team.dark);
  ctx.fillStyle = hg;
  roundRect(ctx, -10, -5, 20, 10, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  roundRect(ctx, -7.5, -3.8, 15, 3, 1.5); ctx.fill();
  ctx.restore();
  if (state.shotId === s.id && state.phase !== 'title') {
    ctx.fillStyle = '#ffbe28';
    ctx.beginPath();
    ctx.moveTo(s.x - 9, s.y - SHEET.stoneR - 13); ctx.lineTo(s.x - 4, s.y - SHEET.stoneR - 20);
    ctx.lineTo(s.x, s.y - SHEET.stoneR - 14); ctx.lineTo(s.x + 4, s.y - SHEET.stoneR - 20);
    ctx.lineTo(s.x + 9, s.y - SHEET.stoneR - 13); ctx.closePath(); ctx.fill();
  }
}

// Two sweepers scrubbing ahead of the sliding stone, brooms angled into
// the ice; when the call is "SWEEP!" they lean in and the trail blooms.
export function drawSweepers(ctx, state, time) {
  const stone = state.stones.find((s) => s.live && s.moving && s.justThrown);
  if (!stone) return;
  // At take-out weight the sweepers have laid off — nobody outruns 438.
  if (Math.hypot(stone.vx, stone.vy) > 365 && !state.sweeping) return;
  const team = TEAMS[stone.team];
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  for (const side of [-1, 1]) {
    const scrub = Math.sin(time * 26 + side * 2) * (state.sweeping ? 9 : 3);
    const bx = stone.x + ux * 52 - uy * side * 40;
    const by = stone.y + uy * 52 + ux * side * 40;
    const brushX = stone.x + ux * 30 + scrub * ux;
    const brushY = stone.y + uy * 30 + scrub * uy + side * 4;
    // Broom shaft and brush head on the ice.
    ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    line(ctx, bx, by, brushX, brushY);
    ctx.save(); ctx.translate(brushX, brushY); ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = state.sweeping ? '#ffd94d' : '#c9a24d';
    roundRect(ctx, -5, -13, 10, 26, 3); ctx.fill();
    ctx.fillStyle = 'rgba(90,60,20,0.8)';
    for (let i = -10; i <= 10; i += 4) ctx.fillRect(-5, i, 10, 1.6);
    ctx.restore();
    // Curler from above: navy jacket with a team chest stripe, head and
    // cap toward the broom, legs trailing in a running stride.
    ctx.fillStyle = 'rgba(25,50,80,0.25)';
    ctx.beginPath(); ctx.ellipse(bx + 3, by + 6, 17, 13, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1c2733'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    const stride = Math.sin(time * 13 + side * 3) * 7;
    line(ctx, bx - ux * 8, by - uy * 8, bx - ux * 22 - uy * stride, by - uy * 22 + ux * stride);
    line(ctx, bx - ux * 8, by - uy * 8, bx - ux * 22 + uy * stride, by - uy * 22 - ux * stride);
    ctx.fillStyle = '#22344f';
    ctx.beginPath(); ctx.ellipse(bx, by, 15, 12, Math.atan2(uy, ux), 0, 7); ctx.fill();
    ctx.strokeStyle = '#101c2c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = team.main; ctx.lineWidth = 5;
    line(ctx, bx - uy * 10 + ux * 3, by + ux * 10 + uy * 3, bx + uy * 10 + ux * 3, by - ux * 10 + uy * 3);
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath(); ctx.arc(bx + ux * 9, by + uy * 9, 7.5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,80,50,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = team.main;
    ctx.beginPath(); ctx.arc(bx + ux * 9, by + uy * 9, 7.5, Math.atan2(uy, ux) - 1.2, Math.atan2(uy, ux) + 1.2); ctx.fill();
  }
  if (state.sweeping) {
    label(ctx, 'SWEEP!', stone.x + ux * 70, stone.y + uy * 70 - 56, 22, '#0d4d66', 'center', 900);
  }
}

export function drawParticles(ctx, state) {
  for (const p of state.particles || []) {
    ctx.fillStyle = `rgba(190,230,250,${Math.max(0, p.life)})`;
    ctx.strokeStyle = `rgba(50,110,160,${Math.max(0, p.life) * 0.8})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); ctx.stroke();
  }
}

// Dotted preview of the real simulated path: it bends late, the ghost
// stone shows where it dies, and the skip's broom marks the aim line.
export function drawAimPreview(ctx, state, time) {
  const pts = state.preview?.points || [];
  for (let i = 1; i < pts.length; i++) {
    const t = i / pts.length;
    ctx.fillStyle = `rgba(13,77,102,${0.25 + t * 0.55})`;
    ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, 3.4, 0, 7); ctx.fill();
  }
  if (state.preview?.rest?.live) {
    ctx.strokeStyle = 'rgba(13,77,102,0.75)'; ctx.lineWidth = 2.4; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(state.preview.rest.x, state.preview.rest.y, SHEET.stoneR, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Skip's broom on the aim line at the tee.
  const bx = SHEET.teeX + 34, by = state.aimY;
  ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  line(ctx, bx + 16, by - 30, bx, by);
  ctx.fillStyle = '#ffd94d';
  roundRect(ctx, bx - 5, by - 13, 10, 26, 3); ctx.fill();
  label(ctx, 'AIM', bx + 4, by + 34, 11, 'rgba(13,77,102,0.9)', 'center', 900);
  const pulse = 1 + Math.sin(time * 4) * 0.06;
  ctx.strokeStyle = 'rgba(198,47,59,0.8)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(SHEET.releaseX, SHEET.centreY, (SHEET.stoneR + 10) * pulse, 0, 7); ctx.stroke();
}

// Magnified house inset, broadcast style, so buried stones read clearly.
export function drawHouseCam(ctx, state) {
  const cx = 158, cy = 498, r = 84;
  ctx.fillStyle = 'rgba(10,18,38,0.88)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.fillStyle = '#e8f2f8'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const scale = r / (SHEET.houseR + 26);
  const map = (s) => ({ x: cx + (s.x - SHEET.teeX) * scale, y: cy + (s.y - SHEET.centreY) * scale });
  for (const [rad, col] of [[SHEET.houseR, '#2b5ea7'], [SHEET.ring8, '#f4f8fb'], [SHEET.ring4, '#c62f3b'], [SHEET.buttonR + 13, '#f4f8fb']]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, rad * scale, 0, 7); ctx.fill();
  }
  for (const s of state.stones.filter((x) => x.live && distToButton(x) < SHEET.houseR + 40)) {
    const p = map(s);
    ctx.fillStyle = '#aeb9c2'; ctx.beginPath(); ctx.arc(p.x, p.y, SHEET.stoneR * scale, 0, 7); ctx.fill();
    ctx.fillStyle = TEAMS[s.team].main;
    roundRect(ctx, p.x - 6, p.y - 3, 12, 6, 3); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(10,18,38,0.92)';
  roundRect(ctx, cx - 46, cy + r - 6, 92, 20, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  label(ctx, 'HOUSE CAM', cx, cy + r + 8, 12, '#ffd94d', 'center', 900);
}

// The scoreboard: end, hammer, per-end grid, totals, stones remaining.
// This bar never leaves the screen, in any phase, in any screenshot.
export function drawScoreboard(ctx, state) {
  ctx.fillStyle = 'rgba(8,14,30,0.92)';
  roundRect(ctx, 36, 12, VIEW.w - 72, 76, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(120,170,220,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  label(ctx, 'FROSTLINE', 58, 40, 19, '#e8f2fb', 'left', 900);
  label(ctx, 'CURLING CLUB', 58, 60, 11, '#8fb6d9', 'left', 800);
  // End + hammer.
  label(ctx, state.end > MATCH.ends ? 'EXTRA END' : `END ${state.end} / ${MATCH.ends}`, 238, 44, 25, '#ffffff', 'left', 900);
  const hammerTeam = TEAMS[state.hammer];
  drawHammerIcon(ctx, 242, 64, hammerTeam.main);
  label(ctx, `HAMMER: ${state.hammer === 'ruby' ? 'YOU' : 'MARA'}`, 262, 70, 14, hammerTeam.light, 'left', 900);
  // Team totals.
  teamScore(ctx, 452, TEAMS.ruby, state.scores.ruby, state.turnTeam === 'ruby');
  label(ctx, '—', 606, 58, 24, '#8fb6d9', 'center', 900);
  teamScore(ctx, 632, TEAMS.amber, state.scores.amber, state.turnTeam === 'amber');
  // Per-end grid.
  const gx = 822, gy = 24, cell = 37;
  label(ctx, 'END', gx - 8, gy + 12, 10, '#8fb6d9', 'right', 800);
  for (let e = 0; e < MATCH.ends; e++) {
    const x = gx + e * cell;
    ctx.fillStyle = e === state.end - 1 ? 'rgba(255,217,77,0.22)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x, gy, cell - 4, 52, 6); ctx.fill();
    label(ctx, String(e + 1), x + (cell - 4) / 2, gy + 14, 11, '#8fb6d9', 'center', 800);
    const rec = state.endScores[e];
    if (rec) {
      label(ctx, rec.ruby ? String(rec.ruby) : '·', x + (cell - 4) / 2, gy + 31, 15, TEAMS.ruby.light, 'center', 900);
      label(ctx, rec.amber ? String(rec.amber) : '·', x + (cell - 4) / 2, gy + 48, 15, TEAMS.amber.light, 'center', 900);
    }
  }
  label(ctx, 'TOTAL', gx + MATCH.ends * cell + 26, gy + 14, 10, '#8fb6d9', 'center', 800);
  label(ctx, String(state.scores.ruby), gx + MATCH.ends * cell + 26, gy + 33, 19, TEAMS.ruby.light, 'center', 900);
  label(ctx, String(state.scores.amber), gx + MATCH.ends * cell + 26, gy + 52, 19, TEAMS.amber.light, 'center', 900);
}

function teamScore(ctx, x, team, score, active) {
  if (active) {
    ctx.fillStyle = 'rgba(255,217,77,0.16)';
    roundRect(ctx, x - 10, 20, 138, 60, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,77,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = team.main;
  ctx.beginPath(); ctx.arc(x + 12, 42, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#cfd8df'; ctx.beginPath(); ctx.arc(x + 12, 42, 6, 0, 7); ctx.fill();
  label(ctx, team.id === 'ruby' ? 'YOU' : 'MARA', x + 30, 48, 16, '#e8f2fb', 'left', 900);
  label(ctx, team.id === 'ruby' ? 'RUBY' : 'AMBER', x + 30, 66, 10.5, '#8fb6d9', 'left', 800);
  label(ctx, String(score), x + 112, 66, 36, '#ffffff', 'center', 900);
}

export function drawHammerIcon(ctx, x, y, colour) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#a9743c'; roundRect(ctx, -2.4, -3, 4.8, 17, 2); ctx.fill();
  ctx.fillStyle = colour; roundRect(ctx, -10, -10, 20, 8, 2.5); ctx.fill();
  ctx.restore();
}

// Bottom bar: the call, the message, stones remaining, turn, and the
// named weight meter whose bands are the shots themselves.
export function drawBottomBar(ctx, state, time) {
  ctx.fillStyle = 'rgba(8,14,30,0.92)';
  roundRect(ctx, 36, 630, VIEW.w - 72, 76, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(120,170,220,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  label(ctx, state.message || '', 58, 662, 20, '#ffffff', 'left', 900);
  label(ctx, state.subMessage || '', 58, 688, 13.5, '#a9c6de', 'left', 600);
  // Stones remaining this end, as pips.
  for (const [teamId, y] of [['ruby', 650], ['amber', 678]]) {
    const left = MATCH.stonesPerEnd - (state.thrown[teamId] || 0);
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      ctx.fillStyle = i < left ? TEAMS[teamId].main : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(612 + i * 19, y, 7, 0, 7); ctx.fill();
      if (i < left) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(612 + i * 19, y, 3, 0, 7); ctx.fill(); }
    }
  }
  label(ctx, 'STONES LEFT', 612, 640, 10, '#8fb6d9', 'left', 800);
  drawWeightMeter(ctx, state, time);
}

export function drawWeightMeter(ctx, state, time) {
  const x = 812, y = 656, w = 392, h = 17;
  label(ctx, state.phase === 'charge' ? 'RELEASE TO DELIVER!' : 'WEIGHT', x, y - 8, 11, '#8fb6d9', 'left', 900);
  const span = MAX_SPEED - MIN_SPEED;
  const bands = ['#1f8a8c', '#2b9e57', '#7ab648', '#e8a812', '#c62f3b'];
  WEIGHTS.forEach((weight, i) => {
    const from = i === 0 ? MIN_SPEED : (WEIGHTS[i - 1].speed + weight.speed) / 2;
    const to = i === WEIGHTS.length - 1 ? MAX_SPEED : (weight.speed + WEIGHTS[i + 1].speed) / 2;
    ctx.fillStyle = bands[i];
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x + ((from - MIN_SPEED) / span) * w, y, ((to - from) / span) * w, h);
    ctx.globalAlpha = 1;
    const labelShift = [-16, -2, 24, 0, 0][i];
    label(ctx, weight.name.toUpperCase(), x + ((weight.speed - MIN_SPEED) / span) * w + labelShift, y + h + 15, 10.5, '#d7e7f4', 'center', 800);
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, h, 4); ctx.stroke();
  // Suggested weight marker (the called shot) and the live needle.
  const marker = (speed, colour, tall) => {
    const mx = x + ((Math.max(MIN_SPEED, Math.min(MAX_SPEED, speed)) - MIN_SPEED) / span) * w;
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.moveTo(mx, y - (tall ? 13 : 8)); ctx.lineTo(mx - 6, y - (tall ? 22 : 15)); ctx.lineTo(mx + 6, y - (tall ? 22 : 15)); ctx.closePath(); ctx.fill();
    ctx.fillRect(mx - 1.6, y - 2, 3.2, h + 4);
  };
  if (state.suggestedSpeed) marker(state.suggestedSpeed, '#ffd94d', false);
  if (state.phase === 'charge' || state.phase === 'slide') {
    marker(state.chargeSpeed, '#ffffff', true);
    label(ctx, `${Math.round(state.chargeSpeed)}`, x + w + 4, y + 14, 13, '#ffffff', 'left', 900);
  }
  // Turn indicator.
  const turnText = state.spin > 0 ? 'IN-TURN ↻' : 'OUT-TURN ↺';
  label(ctx, `TURN: ${turnText}  (A/D)`, x, y - 26, 12, '#ffd94d', 'left', 900);
}

export function drawBanner(ctx, state, time) {
  const b = state.banner;
  const scale = 1 + Math.max(0, 0.25 - (time - b.at)) * 0.8;
  ctx.save();
  ctx.translate(VIEW.w / 2, 300); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(8,14,30,0.88)';
  roundRect(ctx, -300, -58, 600, 116, 18); ctx.fill();
  ctx.strokeStyle = b.colour || '#ffd94d'; ctx.lineWidth = 3; ctx.stroke();
  label(ctx, b.title, 0, -8, 40, '#ffffff', 'center', 900);
  label(ctx, b.sub || '', 0, 30, 17, '#cfe3f2', 'center', 700);
  ctx.restore();
}

export function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(6,10,24,0.55)'; ctx.fillRect(0, 88, VIEW.w, 542);
  label(ctx, 'FROSTLINE', VIEW.w / 2, 212, 84, '#ffffff', 'center', 900);
  label(ctx, 'C U R L I N G   C L U B', VIEW.w / 2, 252, 26, '#7fe3c8', 'center', 900);
  label(ctx, 'Eight ends against Skip Mara. Guards, draws, take-outs — and the hammer decides.', VIEW.w / 2, 292, 18, '#d7e7f4', 'center', 600);
  const bob = Math.sin(time * 2.4) * 3;
  button(ctx, VIEW.w / 2 - 230, 330 + bob, 210, 58, '#c62f3b', 'PLAY — CLUB', 'Mara is friendly');
  button(ctx, VIEW.w / 2 + 20, 330 - bob, 210, 58, '#8a5f04', 'PLAY — PRO', 'Mara is ruthless');
  label(ctx, 'Mouse aims · hold & release sets weight · A/D turn · hold while sliding to SWEEP', VIEW.w / 2, 448, 16.5, '#ffffff', 'center', 700);
  label(ctx, '1 Guard · 2 Draw · 3 Take-out · H help · M mute · P pause', VIEW.w / 2, 476, 15, '#a9c6de', 'center', 600);
  label(ctx, 'Closest stone to the button scores. Blank an end to keep the hammer.', VIEW.w / 2, 516, 15.5, '#ffd94d', 'center', 700);
}

export function drawMatchEnd(ctx, state, time) {
  ctx.fillStyle = 'rgba(6,10,24,0.30)'; ctx.fillRect(0, 88, VIEW.w, 542);
  const winner = TEAMS[state.winner];
  // Trophy, left of centre so the final house stays fully visible.
  const cx = 462, cy = 216 + Math.sin(time * 2) * 4;
  ctx.fillStyle = 'rgba(8,14,30,0.82)';
  roundRect(ctx, 116, 138, 692, 342, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,40,0.75)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#ffbe28';
  ctx.beginPath(); ctx.moveTo(cx - 34, cy - 42); ctx.lineTo(cx + 34, cy - 42); ctx.lineTo(cx + 24, cy + 8); ctx.lineTo(cx - 24, cy + 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffbe28'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx - 40, cy - 24, 15, Math.PI * 0.5, Math.PI * 1.55); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx + 40, cy - 24, 15, Math.PI * 1.45, Math.PI * 0.5); ctx.stroke();
  ctx.fillRect(cx - 5, cy + 8, 10, 20); ctx.fillRect(cx - 24, cy + 28, 48, 9);
  label(ctx, state.winner === 'ruby' ? 'YOU WIN THE FROSTLINE CUP!' : 'SKIP MARA TAKES THE CUP', cx, 322, 37, '#ffffff', 'center', 900);
  label(ctx, `Final score  You ${state.scores.ruby} — ${state.scores.amber} Mara   ·   ${state.endScores.length} ends`, cx, 362, 21, '#ffd94d', 'center', 800);
  button(ctx, cx - 130, 398, 260, 56, '#c62f3b', 'PLAY AGAIN', 'press R or click');
}

export function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,24,0.72)'; ctx.fillRect(0, 88, VIEW.w, 542);
  ctx.fillStyle = 'rgba(10,20,42,0.97)';
  roundRect(ctx, 300, 128, 680, 452, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(127,227,200,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, 'HOW CURLING WORKS', VIEW.w / 2, 172, 30, '#ffffff', 'center', 900);
  const rows = [
    ['Aim', 'Mouse (or ↑ ↓) moves the skip\'s broom. The dotted line is the real path — it curls late.'],
    ['Weight', 'Hold mouse / Space to charge, release to deliver. Named bands: Guard, Draw, Hack, Take-out.'],
    ['Turn', 'A/D chooses in-turn or out-turn. The stone curls toward its turn as it slows.'],
    ['Sweep', 'Hold mouse / Space while your stone slides: it runs farther and holds its line.'],
    ['Scoring', 'Only the team closest to the button scores, one per stone inside the rival\'s best.'],
    ['Hammer', 'Last stone of the end. Score and you give it up; blank the end and you keep it.'],
    ['Guards', 'First five stones: a guard in front of the house cannot be removed (free-guard rule).'],
    ['Hog line', 'A stone stopping short of the hog line, or sliding out, is removed.'],
  ];
  rows.forEach(([k, v], i) => {
    label(ctx, k, 348, 216 + i * 42, 16, '#7fe3c8', 'left', 900);
    label(ctx, v, 452, 216 + i * 42, 14.5, '#e2eef8', 'left', 600);
  });
  label(ctx, 'Press H or click to return to the ice', VIEW.w / 2, 556, 15, '#ffd94d', 'center', 800);
}

function button(ctx, x, y, w, h, colour, title, sub) {
  ctx.fillStyle = colour;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, title, x + w / 2, y + 27, 20, '#ffffff', 'center', 900);
  label(ctx, sub, x + w / 2, y + 47, 12.5, 'rgba(255,255,255,0.85)', 'center', 600);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

export function label(ctx, text, x, y, size, colour, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}
