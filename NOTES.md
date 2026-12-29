# Frostline Curling Club — build notes

Bounty: best-curling-game-20261228-2125 ($100, deadline 2027-01-04T21:25Z).
Kit checked 2026-12-29: competition.yaml has NO entry_fee field (free),
opens_at 2026-12-28T21:25Z (passed). No readme_template / badges in kit.
Deliverables: main.ts (Node 22, copies game/+screenshots/ to /output,
writes dossier.json via vendor/makefun-game.ts unchanged), game/ static
files (no network), 3-4 screenshots (<=256 KiB each, first = cover),
LICENSE (OSI), transcripts via bundle later. thinking_turns >= 5,
thinking_revised: a counted file from 2+ write/edit messages.

## Judge scoring map (pairwise, screenshots + source outline, 1536 tok)
Cover fitted in 768x480, other shots small beneath; outline = each file's
path/size + first declarations. So: cover must read at thumbnail size and
file/function names must tell the story by themselves.

1. Complete game shown: top-down sheet + house + both teams' stones +
   brush trail + end/hammer/score ON SCREEN in EVERY screenshot.
   -> Scoreboard bar always visible: END n/8, per-end grid, total,
      HAMMER: YOU/AI with hammer glyph, stones remaining pips.
      Cover = live mid-end: 7 stones placed, 8th sliding with two
      sweepers and a long fading brush trail into the house.
2. Fun/depth: believable slide+curl, take-outs AND draws worth playing,
   hammer advantage, end rewards a plan.
   -> Real rules: 8 ends, 8 stones each, alternating, hammer = last
      stone, blank end keeps hammer, extra end on tie, free-guard zone
      (first 5 stones), hog-line and out-of-play removal, scoring by
      closest stone. Shot calls (1 Guard / 2 Draw / 3 Take-out) set a
      suggested weight; AI plans by simulating candidate shots.
3. Feel/polish: weight matches shot, sweeping visibly bends/holds line,
   stones rest where physics says.
   -> Charge meter calibrated in named weights (Guard/Draw/Hack/Take-out
      bands), trajectory preview with curl, spin (in/out turn) bends the
      path late as speed drops, sweeping cuts friction+cubic curl so the
      line visibly holds and extends, elastic stone collisions with
      spin transfer, ice spray, slide rumble + clack synth audio.
4. Look/originality: clear ice/rings/stones from above, scoreboard in
      the sport's spirit, rink with character, no copied IP.
   -> "Frostline Curling Club": aurora-lit northern rink, deep-navy
      boards, warm timber surround, pebbled ice with scratches, ruby vs
      amber granite stones with handles, house rings blue/white/red,
      pennant bunting, HOUSE CAM inset magnifying the button.
5. Structure: source split into files, one clear job each, named so.
   -> config.js (sheet geometry/weights), physics.js (slide/curl/
      collide), rules.js (scoring/hammer/FGZ), ai.js (shot search by
      simulation), render.js (sheet/stones/sweepers/scoreboard),
      audio.js (synth), input.js (mouse+keyboard), shots.js (staged
      screenshot scenes), main.js (match state machine).

## Design decisions
- Horizontal sheet (hack left, house right) so the whole end fits one
  1280x720 frame and reads at 768x480 cover size. Longitudinal scale
  compressed, lateral scale true-ish (house R = 6 ft).
- Controls: mouse aims, hold/release mouse or Space charges weight,
  A/D or Q/E set turn, arrows fine-aim, 1/2/3 shot call, hold Space /
  mouse while sliding to sweep, M mute, P pause, H help, R restart.
- AI ("Skip Mara", amber) evaluates guard/draw/take-out candidates by
  running the real physics on clones and scoring the resulting house;
  difficulty (Club/Pro) adds aim noise. She sweeps her own stones.
- Deterministic ?shot=cover|aim|takeout|final scenes (seeded) so the
  screenshots are real renders of the game's own code.
- Audio is 100% WebAudio synth (no assets, no network): slide rumble
  tied to stone speed, collision clack, sweep swish, score chime.

## Iteration log
- Physics calibration (node): Draw 298 dies x=1021 (button 1012), curl
  bends ~29 px late; Guard 252 dies x=791 in front of the house;
  Take-out 438 aimed near centre removes the button stone and stays in
  the house; Hack retuned 330->318 (was sliding out the back); sweep
  friction 0.52->0.84 (full sweep was doubling the run).
- Rules tests (node): scoring 2 with second stone inside rival best,
  blank end, hammer pass/stay, throwing order, tie -> extra end. PASS.
- AI: first version drew to the button on stone 1 and played take-out
  heavy. Added score-maturity discount + early centre-guard value:
  now Guard, Draw, Guard, Draw around, Hit and roll, Take-outs late,
  hammer draw converts. planShot 33-168 ms per call.
- Full simulated match (both sides Pro planning, seeded): ends
  0-1, 1-1, 1-2, 2-2, 2-4, 4-4, 4-6, 5-6 — hammer converts every
  end, three deuces, final 5-6, a plausible curling scoreline.
- Screenshot round 1: MARA score overlapped name, DRAW/HACK labels
  collided, brush trail too faint, handles pill-like, left ice empty,
  HOUSE CAM label clipped, take-out sweepers cluttered the target,
  final overlay dimmed the house. Fixed all: short names, label
  shifts, wider sheen trail, top-plate handles, far house + aurora
  reflection on ice, label pill, incoming stone pulled back, panel
  final left of centre.
- Round 2: aim preview hit the guard and died — re-aimed as an
  out-turn draw under the guard curling up to the button (rest
  982,369 verified by previewPath). GUARD/DRAW labels still touching,
  sweepers read as stones, far house too strong. Fixed shifts,
  navy jackets + heads + stride legs, alpha 0.33, sweepers lay off
  above 365 px/s.
- Round 3: cover/aim/takeout/final + title viewed at 1280x720 and as
  a judge contact sheet (cover 768x480, others small): end, hammer,
  score, house, both teams, brush trail and sweepers all read at
  thumbnail size. Screenshots saved as JPEG q84, ~123 KiB each
  (cap 256 KiB).
- main.ts run twice with MAKEFUN_OUTPUT_DIR: byte-identical output,
  dossier.json 749,203 bytes (cap 1.5 MiB). All modules node --check OK.
- Self-score vs rubric: 1 complete/shown 5/5, 2 depth 4.5/5 (real
  rules + planning AI; no 2-player), 3 feel 4.5/5 (named weights,
  preview = physics, sweep holds line), 4 look 4.5/5, 5 structure
  5/5 (9 single-job modules, descriptive declarations).
