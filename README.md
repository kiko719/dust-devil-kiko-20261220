# Dust Devil Survey

![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)
![rank](https://make.fun/badge/best-flight-game-20261220-1200/kiko719/dust-devil-kiko-20261220/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261220-1200/kiko719/dust-devil-kiko-20261220/reward.svg)

Entry for [Make the best flight game](https://make.fun/c/best-flight-game-20261220-1200)
on make.fun.

Your engine is too weak to climb. The desert climbs for you. Fly a survey
biplane over a dusk salt flat, enter each of five named dust devils sideways,
ride its tangential wall, hold SPACE in the glowing sampling band to log it —
then bank out before sustained G tears the airframe loose. Log all five and
put her down on the salt strip before dusk.

## Controls

- Mouse or arrow keys / A,D — bank and pitch
- W/S — throttle (weak on purpose)
- SPACE — sample while inside a devil's band
- P — pause, R — fly again

## Run

Open `game/index.html` in a desktop browser, or serve the folder with any
static HTTP server. No build step, no network requests, no assets: every
pixel is drawn from game state on a 2D canvas.

`node main.ts` hands the entry in: it copies `game/` and `screenshots/` to
`/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.
