[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/vedreal/curling-game-dec29-01/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/vedreal/curling-game-dec29-01/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

# Frostline Curling Club

A complete curling game in the browser: eight ends against Skip Mara,
under the aurora, on pebbled ice. Guards, draws, freezes and take-outs;
sweeping that visibly holds the line; the hammer, the free-guard rule,
blank ends and an extra end if you finish tied. Original art, names and
synthesized sound — no assets, no network, no build step.

Entry for the make.fun bounty
[Make the best curling game](https://make.fun/c/best-curling-game-20261228-2125).

## Play

Serve the folder and open the game:

    node serve.ts
    # then open http://localhost:8080

Or open `game/index.html` through any static file server. Desktop
Chrome, keyboard and mouse.

## Controls

- **Mouse** aims the skip's broom; the dotted line is the real simulated
  path, and it curls late as the stone slows.
- **Hold mouse / Space** to charge weight, **release** to deliver. The
  meter is labelled with the named weights: Guard, Draw, Hack, Take-out,
  Peel — the weight you set is the shot you play.
- **A / D** chooses in-turn or out-turn; **arrow keys** fine-aim.
- **1 / 2 / 3** calls Guard, Draw or Take-out and sets the suggested
  weight (and aim, for a take-out on Mara's shot stone).
- **Hold mouse / Space while your stone slides** to sweep: the stone
  runs farther and holds its line, brush trail shining behind it. Lay
  off to let it curl.
- **H** help, **M** mute, **P** pause, **R** restart.

## The rules, as played

Eight ends, eight stones each, alternating, hammer (last stone) to the
team that did not score; a blanked end keeps the hammer. Only the team
with the stone closest to the button scores, one point per stone inside
the opponent's best. Among the first five stones a guard in front of
the house is protected (free-guard rule). A stone stopping short of the
hog line, or sliding out, is removed. Tied after eight? One extra end.

Skip Mara plans honestly: every candidate delivery is run through the
same physics on cloned stones and the resulting house is scored, so her
guards, draws and take-outs emerge from evaluation, not a script. Club
and Pro differ only in how steady her hand is.

## Layout

- `game/index.html` — the page; everything it loads is under `game/`.
- `game/src/config.js` — sheet geometry, named weights, match shape.
- `game/src/physics.js` — slide, late curl, sweeping, granite collisions.
- `game/src/rules.js` — scoring, hammer, free-guard rule, verdicts.
- `game/src/ai.js` — Mara's shot search by simulation.
- `game/src/render.js` — aurora rink, stones, sweepers, scoreboard.
- `game/src/audio.js` — WebAudio synth: rumble, clack, swish, chime.
- `game/src/input.js` — keyboard and mouse in logical coordinates.
- `game/src/shots.js` — staged screenshot scenes (`?shot=cover` etc.).
- `game/src/main.js` — the match state machine.
- `main.ts` — hands the game in (copies `game/` + `screenshots/` to
  `/output`, writes `dossier.json` via `vendor/makefun-game.ts`).
- `screenshots/` — real renders of the game's own code.

## License

MIT — see `LICENSE`.
