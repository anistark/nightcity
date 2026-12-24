# Snorlax

Snorlax naps in the shade of a fruit tree. The shadow of the branches sways across its belly. Most breezes pass through the grass without loosening a leaf.

Run `just serve` from the project root. Open http://localhost:8765/snorlax/ or http://localhost:8765/snorlax/embed/ for the canvas alone. Press `H` for the controls, `L` for the log or `F` for fullscreen. Reduced motion holds a still frame.

## How it works

Each breath has its own depth and duration. The belly changes shape while the lower edge stays on the grass. The paw follows the rise of the chest. Ears and toes twitch on separate timers and when a leaf lands on them.

A leaf usually falls alone. A stronger gust can shake loose two or three. Each rocks in the wind, slipping faster when it turns edge on. Its shadow turns with it and sharpens as it falls. Once a leaf settles it moves with the grass or the rise of the belly until a gust or a snort lifts it again. A butterfly sometimes crosses the meadow to rest on a fallen leaf. If the leaf moves, the butterfly takes off and flies on past the edge of the meadow.

The page clock seeds the grass, flowers, branches and shadows. The meadow is painted once, with the canopy on a separate layer so its shadow can move over Snorlax. On a phone the view turns to keep the face and feet in the frame.

## Files

The page and embed use the shared layouts through `index.njk` and `embed.njk`. The text and counters live in `snorlax.11tydata.json`. Canvas 2D paints the scene in `assets/js/main.js` and the controls use `assets/css/style.css`. Only the icon, landing card and share preview use image files.

With `?debug`, `SL.state()` reports the breath, wind, leaves, butterfly and counters. Use `nightcity.step(seconds)` on the embed page to advance and draw one frame.
