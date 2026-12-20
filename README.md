# Emberline — Wildfire Water Bomber

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/harvey500/makefun-emberline/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/harvey500/makefun-emberline/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Bounty: https://make.fun/bounty/best-flight-game-20261220-1200

Eight fires are burning down a pine valley at dusk and you are the only
water bomber on the strip. From a chase camera behind your orange-and-white
floatplane, skim each lake low and slow to scoop a full tank, climb to the
smoke column, and drop inside the target ring — the load falls ahead of you
and the crosswind walks it sideways, so lead the fire and aim upwind.
Dead-centre drops pay best and build a combo; a splash on the edge leaves
the fire burning; loitering low over the flames cooks the hull, the valley
ridges scrape it, and fuel is finite. Each later fire is tighter, hotter
and windier than the last. Put them all out, then bring her home slow,
level and lined up on Emberline Strip. Altitude, airspeed and heading are
always on the lit instrument panel, beside the artificial horizon, the
compass tape and the water, fuel, hull and throttle bars.

## Play

Serve the `game/` folder with any static HTTP server and open `index.html`
in desktop Chrome:

```
cd game && python3 -m http.server 8080
```

W/S throttle, A/D or ←/→ bank, ↑/↓ pitch, mouse steers, Space drops the
tank, Shift boost, P pause, R restart, Enter or click to take off.
`?seed=N` reflys a different fire season. No network requests; all art is
canvas-drawn and every sound — radial engine, canopy wind, the drop rush,
the fire-out bell — is synthesised with WebAudio.

## Hand in

`main.ts` at the root copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the kit's `buildDossier`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game (`?shot=drop|scoop|landing|title`
states in `game/src/shots.js`), taken in headless Chrome at 1280×720.

## Layout

- `game/index.html`, `game/style.css` — the page frame around the canvas
- `game/src/config.js` — flight, tank, mission, score and wind tuning
- `game/src/world.js` — seeded valley: lakes, eight fires, the strip
- `game/src/engine.js` — flight model, scooping, drop judging, landing
- `game/src/render.js` — chase view, bomber, terrain, instruments, HUD
- `game/src/main.js` — keyboard/mouse input and the fixed-step loop
- `game/src/audio.js` — synthesised engine, wind, drop and bells
- `game/src/shots.js` — deterministic screenshot states
- `vendor/makefun-game.ts` — the kit's dossier builder, unchanged

MIT licensed; see `LICENSE`.
