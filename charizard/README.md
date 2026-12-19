# Charizard

Charizard sleeps beside a mountain lake, chin on its paws. A dragonfly hovers over the grass. Charmander watches, sometimes creeping closer, sometimes backing away. When the logs burn low, either one may come to the rescue.

Run `just serve` at the project root. Open http://localhost:8765/charizard/ or http://localhost:8765/charizard/embed/ for the canvas alone. Press `H` for the controls, `L` for the log or `F` for fullscreen. Reduced motion holds the opening pose.

## How it works

Each breath moves the chest, folded wings and head together. A moth might circle the snout or settle on it. A landing in the grass can make Charizard open one eye and follow Charmander.

Charmander might jump and miss the dragonfly, shy away behind its paws or let it settle on its head. The dragonfly flies in and out of the clearing on a path that follows the tilt of that head while it rests. Quiet stretches leave time for a yawn and a nap. When Charmander tends the embers, Charizard watches.

A passing breeze bends both tail flames, carries the smoke and makes the logs burn faster. The campfire starts partway through a burn. The next time it catches, the seed picks a fresh burn rate. The heat sets the height of the flames and the light across Charizard's face. On narrow screens the fire sits in the foreground and the puff travels farther to reach the logs.

The opening time seeds the sky, the length and depth of each breath, the wakeful stretches and the moth visits. The simulation advances in fixed steps. The landscape uses its own streams from the page seed, so resizing the window leaves the next wake unchanged.

## Files

The page and embed extend the shared layouts through `index.njk` and `embed.njk`. The text and counters live in `charizard.11tydata.json`, the simulation and drawing in `assets/js/main.js` and the overlay styles in `assets/css/style.css`. Only the icon, landing card and share preview use image files.

With `?debug`, `CZ.state()` reports the fuel, breeze, breath, pose, visits, Charmander’s activity in `kid` and counters. Use `nightcity.step(seconds)` on the embed page to advance and draw one frame.
