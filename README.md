# ✉ POSTAL PANIC GP 📦

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/lalangweb3/postal-panic-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/lalangweb3/postal-panic-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Sunset-harbor courier kart racing.** You are the last courier on shift: race
**3 laps** against **7 rival couriers** around a golden-hour harbour loop —
cranes, rainbow container stacks, a lighthouse, a cargo ship — and deliver
**3 parcels** on the way. Carrying a parcel makes your kart heavy and slow,
but tossing it into the **glowing mailbox** as you fly past pays **+300–450 points
and a boost** (later laps pay more). Drift through corners to charge a two-stage boost, smash **? crates**
for items, and cross the finish line first.

Built for the [make.fun best kart racer game bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
Fully offline static files — no build step, no network requests.

![Grid start](screenshots/01-grid-start.jpg)
![Race](screenshots/02-race-lap2.jpg)
![Item pickup](screenshots/03-item-pickup.jpg)
![Finish](screenshots/04-finish.jpg)

## How to play

Open `game/index.html` in a desktop browser, or run the bundled server:

```sh
node main.ts        # then visit http://localhost:4173/
```

| Input | Action |
|---|---|
| `W A S D` / arrow keys | Accelerate, brake/reverse, steer |
| `SHIFT` / `SPACE` (hold + steer) | Drift — release to fire the charged boost |
| `E` / `F` or click the item slot | Use item |
| `P` / `Esc` | Pause |
| `M` | Mute |
| Mouse | Menu buttons, item slot, language / sound / fullscreen |
| Touch buttons | Shown automatically on touch devices |

## Features

- **Postal delivery loop** (`postalDelivery`) — a parcel spawns every lap;
  carrying it costs top speed and acceleration, delivering it to the glowing,
  arrow-marked mailbox (which moves each lap) pays points + boost. Score =
  position + deliveries + drift style.
- **Drift boost** (`driftBoost`) — hold drift through a corner: blue sparks →
  orange (stage 1) → teal (stage 2 mega boost), with FOV kick and boost trail.
- **Item system** (`itemSystem`) — ? crate rows respawn; trailing racers draw
  stronger items. Stamp Boost 🚀, Bubble Shield 🫧, Oil Slick 🛢,
  Parcel Magnet 🧲 (drags the parcel to you), Envelope Rain ✉ (slows rivals).
- **Lap escalation + replay** — Lap 2 is *Rush Hour* (rivals speed up,
  parcels pay 375), Lap 3 the *Final Sortie* (twilight deepens, parcels pay
  450). Three difficulties (Cruise / Grand Prix / Turbo GP), near-miss
  bonuses, and a persistent **Championship** points total across races.
  Two routes: **Sunset Harbour** and **Twilight Route** (start/finish on the
  opposite harbour, twilight palette, parcel/mailbox sides swapped).
  Optional **Assist** (default on): touch auto-gas, gentle racing-line
  steering help and smoothed digital steering.
- **Rival AI** (`rivalAI`) — 7 named couriers follow the track spline with
  individual skill, racing-line wander, gentle rubber-banding, item use and
  drift boosts of their own. Positions come from spline progress with
  checkpoint lap counting (no infield shortcuts).
- **Harbour world** (`harborWorld`) — Three.js scene with procedural canvas
  textures (asphalt, concrete quay, sunset water), instanced containers /
  crates / tyre stacks / lamps, festoon string lights, rotating lighthouse
  beam, golden-hour fog and soft shadows. Merged vertex-coloured geometry
  keeps draw calls low.
- **Procedural audio** (`audioEngine`) — WebAudio engine pitch following RPM,
  drift screech, pickup/delivery chimes, boost whoosh, finish fanfare, a
  dynamic plucked BGM (tempo + harmony layers rise each lap, soft in the
  menu), shaker ticks, harbour-wave ambience and gull cries through a
  compressor. Starts on first input, `M` to mute, volume slider in the menu.
- **HUD** (`hudUI`) — lap counter, race clock, live position, score, parcel
  tracker, minimap with mailbox/parcel markers, speedometer, item slot and
  drift-charge bar. **EN / ID language toggle**, pause, fullscreen + landscape lock, adaptive
  resolution for weak phones, best time / difficulty / volume / championship
  saved in `localStorage`.

## Project layout

```
main.ts                  Node 22 static server (no dependencies)
vendor/makefun-game.ts   make.fun harness (from the bounty kit)
game/index.html          HUD, menus, styles
game/game.js             the whole game (trackSpline, harborWorld, kartFactory,
                         driftBoost, rivalAI, itemSystem, postalDelivery,
                         audioEngine, hudUI)
game/vendor/three.min.js Three.js r128 (MIT), vendored for offline play
screenshots/             grid, race, item pickup, finish
```

## License

MIT — see [LICENSE](LICENSE). Three.js is MIT-licensed by its authors.
