# Sunset Apex GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Wahyupurnomoaji21/racing-game-01/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Wahyupurnomoaji21/racing-game-01/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A pseudo-3D arcade racing game: three laps against seven rivals on three original tracks — Sunset Coast, Pine Ridge and Neon Night — rendered on a single canvas with no libraries and no network requests. Steer with the arrow keys or WASD, hold Shift for nitro, brake late into the corners, and watch the lap counter, speedometer, position and best lap on the HUD.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

## How to play

- **↑ / W** accelerate, **↓ / S** brake, **← → / A D** steer
- **Shift** nitro (limited tank, refills slowly)
- **P** pause, **R** restart, **T** change track, **M** mute
- Click a track card or press **Enter** to start; the title screen lets you pick between the three tracks, each with its own curves, hills and palette
- Finish 3 laps before the seven rivals — position, lap times and best lap are shown live, and the results table ranks all eight cars at the end

## What is inside

- `game/index.html` — the page and the canvas
- `game/src/config.js` — tuning numbers, palettes and the three track layouts
- `game/src/track.js` — track building: sections become road segments with curves and hills
- `game/src/race.js` — the simulation: player physics, rival drivers, laps, timing and positions
- `game/src/render.js` — the pseudo-3D renderer: road, sky, mountains, cars and roadside objects
- `game/src/hud.js` — the HUD, start lights, title screen, pause card and results table
- `game/src/audio.js` — synthesized engine, skid and beeps (WebAudio, no files)
- `game/src/input.js` — keyboard driving and mouse clicks
- `game/src/shots.js` — the staged screenshot scenes behind `?shot=start|play|end`
- `game/src/main.js` — the game loop, screens and boot
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

Screenshots in `screenshots/` are real renders of the game's own code, staged with `?shot=` and taken in headless Chrome at 1280×720.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ajx&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
