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

## The match

Four ends, six stones per team per end, hammer to the team scored against
(blank ends keep it), extra end if tied. Only the team with the closest
stone to the button scores, one point per counting stone. The CPU skip
reads the house: it guards when lying shot late, draws around cover, and
calls the takeout on your shot stone.

## Structure

- `game/src/config.js` — sheet geometry, teams, weights, difficulty
- `game/src/physics.js` — ice friction, curl, sweeping, collisions, scoring
- `game/src/match.js` — ends, hammer, turn flow, CPU shot planning
- `game/src/render.js` — sheet, house, stones, brush trails, scoreboard
- `game/src/audio.js` — synthesised granite rumble, clacks, brush, chimes
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=play`)
- `game/src/main.js` — loop and input
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
