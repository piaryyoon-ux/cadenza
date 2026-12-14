# Cadenza — a duel at midnight

A first-person parry duel for the browser. You never attack. Five masked duelists
keep the night's time, and every blow you catch returns to its owner.

Made for **OpenGame Game Jam #1** (November–December 2026).

## Play

OpenGame hosts the release: *Cadenza: Duel at Midnight*.

Locally, any static file server over this folder works — `index.html` is at the root.

## The duel

| Input | Action |
| --- | --- |
| Click / Space | Parry — tap the moment a blow lands |
| Hold click / Hold F | Guard — absorbs a hit, never answers it |
| Shift | Step back — the only answer to a crimson blow |
| Esc | Pause |

- A **ring closes** on the opponent's edge as their blow approaches. Answer it inside
  that ring: tight timing is a *perfect* answer, which breaks composure and grows the chain.
- The **chain** multiplies everything. Guard, a missed swing, or being struck resets it.
- A missed swing leaves you open for a third of a second, so mashing is punished.
- Crimson strikes ignore a guard. Feints have no blow behind them at all.
- Each duelist's tempo, pattern and scoring are their own; below half composure their
  mask slips and a second, harder figure arrives in the same tempo.

## How it is made

- **Engine:** three.js (vendored, MIT) — no build step, no bundler, no assets.
- **Audio:** the entire score and every effect are synthesised in WebAudio at runtime:
  a lookahead scheduler drives kick, rim, hat, taiko, bass, pad and FM bells from
  sixteenth-note patterns defined in `src/data.js`. Judgment is measured against the
  same audio clock, so the parry window is the music's own grid.
- **Art:** every mesh is generated in `src/scene.js` — the pavilion, the pines, the
  mask, the blade, the sparks and the moon. No textures are downloaded; the few that
  exist are drawn to canvases at load.
- **Platform:** the OpenGame SDK supplies the leaderboard, achievements, and the
  page's pause and mute controls. Outside OpenGame the game still runs, without them.

## Files

```
index.html        shell, HUD, screens, styles
src/main.js       bootstrap, input, frame loop
src/audio.js      WebAudio synthesis, the score, the step scheduler
src/scene.js      the pavilion, the duelists, particles, camera
src/game.js       judgment, chain, composure, run flow
src/data.js       the five duelists and their bars
src/sdk.js        OpenGame SDK bridge
vendor/           three.js, OpenGame SDK
```

## Licence

MIT — see `LICENSE`. three.js is MIT licensed; the OpenGame SDK is Apache-2.0.
