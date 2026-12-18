# Charizard

Charizard sleeps beside a mountain lake, chin on its paws. Charmander runs through the grass, bounds after fireflies and sometimes sits down to watch the flames. When the logs burn low, either one may come to the rescue.

Run `just serve` at the project root. Open http://localhost:8765/charizard/ or http://localhost:8765/charizard/embed/ for the canvas alone. Press `H` for the controls, `L` for the log or `F` for fullscreen. Reduced motion holds the opening pose.

## How it works

Each breath moves the chest, folded wings and head together. A moth might circle the snout or settle on it. A landing in the grass can make Charizard open one eye and follow Charmander.

Charmander chooses where to run and how far to jump. Distance travelled drives the stride. A firefly can dart away or perch on Charmander’s head. When Charmander reaches the embers first, Charizard watches instead of breathing fire.

A passing breeze bends both tail flames, carries the smoke and makes the logs burn faster. The campfire starts partway through a burn. The next time it catches, the seed picks a fresh burn rate. The heat sets the height of the flames and the light across Charizard's face. On narrow screens the fire sits in the foreground and the puff travels farther to reach the logs.

The opening time seeds the sky, the length and depth of each breath, the wakeful stretches and the moth visits. The simulation advances in fixed steps. The landscape uses its own streams from the page seed, so resizing the window leaves the next wake unchanged.

## Files

The page and embed extend the shared layouts through `index.njk` and `embed.njk`. The text and counters live in `charizard.11tydata.json`, the simulation and drawing in `assets/js/main.js` and the overlay styles in `assets/css/style.css`. Only the icon, landing card and share preview use image files.

With `?debug`, `CZ.state()` reports the fuel, breeze, breath, pose, visits, Charmander’s activity in `kid` and counters. Use `nightcity.step(seconds)` on the embed page to advance and draw one frame.
