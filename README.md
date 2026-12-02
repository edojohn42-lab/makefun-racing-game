# COASTDOWN — No Engine. No Mercy.

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/edojohn42-lab/makefun-racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/edojohn42-lab/makefun-racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A gravity racer for the make.fun best racing game bounty. Your rig has no
engine and no throttle: the slope under you is the only motor, and brake
heat is the only resource. Brake late to carry speed, brake early to
survive the hairpin, and vent the heat before the discs fade.

- **4 descents** — SUMMIT DROP ("BRAKE OR BEACH"), THE COMB, GOAT'S ELBOW,
  LAST LIGHT — each with a named signature corner that punishes late braking.
- **6 gravity rigs** with real trade-offs: heavier rigs fall faster and stop
  slower. **8 named rivals** with printed traits and rubber-band AI.
- **7-round championship** across the four descents, ending in the SHADOW
  FINAL, where the sunset terminator sweeps the mountain behind the field.
- **12 refits** (brakes, cooling, mass), **9 telegraphed events** with their
  counters printed, **15 feats**, brake-heat VENT vs HOLD choice slips,
  slipstream, drift smoke, scrape sparks, and a WebAudio synth soundtrack.
- 3-lap races, POS tower with gaps, lap clock, best/last laps, a valley-gate
  finish with photo-finish standings, points and grades.

## Play

Open `game/index.html` in desktop Chrome (or serve the `game/` folder with
any static server). Keyboard: arrows steer, Down/Space brakes, Q vents the
brakes, C fires the drag parachute, P pauses, M mutes, Enter advances.

Screenshots are taken by the game's own `?shot=` director
(`?shot=cover|start|shadow|finish&seed=1`): one canonical seeded run, real
simulation, one frozen frame each.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored make.fun library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
