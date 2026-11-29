# EMBER FIST — a two-player fighting game

[![make.fun bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Monlsy/fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Monlsy/fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

Two original fighters on one rooftop at dusk, best of three rounds, played
on one keyboard. Built for make.fun's
[best two-player fighting game bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

## The fighters

- **KIRA — the ember striker.** Fast hands, low health. Quick jabs, a
  mid-range cross, and a lunging ember punch that hits hard if it lands.
- **BOULDER — the stone grappler.** Slow hands, huge damage, 140 health.
  His haymaker is telegraphed a mile off — and flattens anything it catches.

## Controls

| | Move | Jump | Block | Light | Medium | Heavy |
|---|---|---|---|---|---|---|
| **P1 — Kira** | A / D | W | S | F | G | H |
| **P2 — Boulder** | ← / → | ↑ | ↓ | K | L | ; |

Enter starts the match (or skips to the next round); P pauses. Click also
starts. Every sound is synthesised with WebAudio — no audio files.

## The fight

- **Distinct moves:** light is fast and short (~70 px), medium reaches
  further (~110 px), heavy lunges in from ~160 px with a slow windup, big
  damage and knockback. Each move has its own startup, active and recovery
  frames, so the match-up is learnable.
- **Hit-stop:** the whole fight freezes ~60–130 ms on every landed blow
  (longer for heavy), so hits land with weight.
- **Block:** holding block cuts damage to 10% chip, shows a bright blue
  shield and a block spark, pushes the blocker back and leaves blockstun —
  you cannot block forever and counter for free.
- **Rounds:** 99-second timer, best of three, round-win pips under the
  health bars, K.O. and TIME UP cards, and a match-win screen with a
  rematch.

## Play it

Static files, no build step, no network:

```sh
node serve.ts --port 8126
# open http://localhost:8126
```

## Layout

- `game/index.html` — the page, one canvas
- `game/src/config.js` — every tuning number, colour and move
- `game/src/random.js` — seeded RNG for deterministic sparks and shots
- `game/src/fighter.js` — fighter state machine and moves
- `game/src/physics.js` — movement, collision and hit detection
- `game/src/input.js` — both players' keys
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/render.js` — stage, fighters, sparks, HUD and screens
- `game/src/shots.js` — the four scripted screenshot scenes
- `game/src/main.js` — the loop, rounds and combat
- `main.ts` — the make.fun hand-in program (copies game/ + screenshots/,
  writes dossier.json)
