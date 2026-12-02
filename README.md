# COASTDOWN — No Engine. No Mercy.

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/edojohn42-lab/makefun-racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/edojohn42-lab/makefun-racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

**COASTDOWN** is a gravity racer for the [make.fun Best Racing Game bounty](https://make.fun/c/best-racing-game-20261202-2000): the racing game with **NO ENGINE**. Gravity is your motor — slope feeds your speed, and brakes are your weapon. Brake late to carry speed, brake early to survive the hairpin, and manage **brake heat**: cool brakes stop shortest, red brakes fade, and at the moment of scarcity the HUD prints the choice — VENT or HOLD.

## The game

- **4 mountain descents** — SUMMIT DROP ("BRAKE OR BEACH"), THE COMB, GOAT'S ELBOW, LAST LIGHT — each with a named signature corner that punishes late braking in words.
- **6 gravity rigs** — distinct silhouettes and liveries, with real trade-offs: heavier rigs fall faster and stop slower.
- **8 named rivals** with printed traits (a late braker, a heat hoarder, a hairpin coward) and rubber-band AI that keeps the field close for a whole race. Seven race each round; one sits out, rotating.
- **3-lap races, 8-car field** — POS tower with gaps, LAP counter, race clock with best/last lap, countdown lights, chequered valley-gate finish with standings, points and grades.
- **7-round championship** with a points table, a planning ledger, and the **SHADOW CHASE** in round 7: a sunset terminator wall sweeping the mountain behind the field. Stay in the light.
- **12 refits** — all brake/mass/cooling themed, each with a printed stat delta.
- **9 telegraphed race events**, each printed with its counter in plain words: tailwind, crosswind, gravel spill, goat crossing, brake-fade warning, fog bank, rockfall, low-sun glare, and the SHADOW CHASE.
- **15 feats** on a printed checklist, from FULL SEND (no brake on The Comb) to CHAMPION.
- **Driving feel** — drift smoke, scrape sparks, off-road slowdown, slipstream "WAKE +8 KM/H" floaters, speed streaks, and a WebAudio synth soundtrack (wind by speed, brake squeal by heat, no audio files).

## Controls

| Key | Action |
| --- | --- |
| ← / → (or A / D) | Steer |
| ↓ / Space (or S) | Brake |
| Q | Vent brakes (scrub speed, dump heat) |
| E | Drag parachute (once per race, if fitted) |
| Enter | Confirm / next screen |
| P | Pause · M mute |

## Play it

Open `game/index.html` in a desktop browser — static files only, no build step, no network requests. Or serve the folder: `node serve.ts` (serves `game/` on http://localhost:8080).

Screenshots are real renders of the game's own code, staged by its `?shot=` director (`?shot=cover|start|shadow|finish`).

## Hand-in

`main.ts` at the repo root copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`, kit copy, unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
