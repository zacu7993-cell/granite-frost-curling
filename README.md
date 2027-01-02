# Granite & Frost — Curling

A complete, original curling game that plays offline in a desktop browser
from its own static files. Entry for the make.fun bounty
"Make the best curling game":
https://make.fun/bounty/best-curling-game-20261228-2125

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/zacu7993-cell/granite-frost-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/zacu7993-cell/granite-frost-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

## Play

Open `game/index.html` in Chrome, or serve it:

```
node serve.ts   # then open http://localhost:8080
```

- **Mouse** aims the broom; the dashed line predicts the stone's curl.
- **Hold SPACE or click** to charge the weight (guard → draw → hack →
  takeout → peel), release to throw.
- **Q / E** flips in-turn / out-turn curl.
- While your stone slides, **hold again to sweep**: sweeping melts a film
  of water so the stone runs farther and straighter, leaving a brush trail.
- **1 / 2 / 3** picks Club / Provincial / Worlds CPU. **P** pauses, **R** restarts.
- **H** opens the 30-second tutorial (Aim → Throw → Sweep → Score).
- **T** enters the **tournament**: a three-round bracket against named skips
  with real personalities — Marta the Metronome (guard-heavy), Kenji 'The
  Surgeon' (freeze and hit-and-roll finesse), Ingrid Iceheart (relentless
  takeouts). Win to advance, lose and you go home; each round is played in
  a different arena.
- **L** opens the **Shot Lab**: five one-stone challenges on preset houses
  — Button Draw, The Takeout, Guard Duty, The Freeze, Score Two — each
  graded up to three stars, so every shot in the game can be practised.
- **K** opens the **clubhouse**: a six-fixture **Season league** against
  named clubs (Pondside CC to Ingrid Iceheart) with a live table — three
  points a win, simulated club fixtures, points difference breaks ties —
  plus ten **unlockable achievements** (Button Hunter, Takeout Artist,
  Lab Graduate, League Champion…) toasted the moment you earn them, and a
  **local leaderboard** of your best match results on this device.
- **G** plays the **Daily Challenge**: one stone on a house seeded by
  today's date, three attempts, best stars kept, with a day streak.
- **D** starts a **two-player duel**: Ruby vs Sapphire hotseat on one
  mouse and keyboard, full match rules, winner takes the sheet.
- **I** cycles **ice conditions**: Standard, Keen (runs long), Heavy (dies
  early) and Swingy (big late curl) — friction and curl really change.
- **V** replays your last throw in slow motion, exactly as it happened.
- **S** shows your career statistics (win rate, draw accuracy, takeouts,
  closest stone to the button…), saved on the device.
- **C** cycles arena themes: Classic Club, Aurora Night (northern lights
  over the sheet), Sunset Rink.
- **M** mutes the synthesised rink sound: granite rumble that follows the
  fastest stone, delivery whoosh, granite clacks with arena reverb, brush
  swish while sweeping, and score chimes — all WebAudio, no audio files.

## The match

Four ends, six stones per team per end, hammer to the team scored against
(blank ends keep it), extra end if tied. Only the team with the closest
stone to the button scores, one point per counting stone. The CPU skip
reads the house: it guards when lying shot late, draws around cover, and
calls the takeout on your shot stone — and with a personality in tournament
play: corner guards, peels, freezes, hit-and-rolls, and last-stone gambles
when behind on the board. A synthesised crowd swells when your stone counts.

## Structure

- `game/src/config.js` — sheet geometry, teams, weights, difficulty
- `game/src/physics.js` — ice friction, curl, sweeping, collisions, scoring
- `game/src/match.js` — ends, hammer, turn flow, CPU shot planning
- `game/src/render.js` — living ice sheen, glossy house, speckled granite
  stones with motion ghosts, animated aim line, ice-chip particles,
  twin sweepers, scoreboard, title / tutorial / result banners
- `game/src/audio.js` — synthesised rumble, whoosh, clacks, brush, chimes, mute
- `game/src/stats.js` — career statistics, persisted locally, offline-safe
- `game/src/replay.js` — 30fps throw recorder for slow-motion replays
- `game/src/lab.js` — Shot Lab challenges, preset houses, star grading
- `game/src/career.js` — Season league table, unlocks, Daily Challenge,
  local leaderboard, persisted locally, offline-safe
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=play|lab|bracket|career|daily`)
- `game/src/main.js` — loop, input, particles, screen shake, tutorial
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
