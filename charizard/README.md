# Charizard

Charizard sleeps beside a mountain lake, chin on its paws. Charmander kicks a striped ball through the grass, stops to smell a flower or takes off after a dragonfly. When the logs burn low, either one may come to the rescue.

Run `just serve` at the project root. Open http://localhost:8765/charizard/ or http://localhost:8765/charizard/embed/ for the canvas alone. Press `H` for the controls, `L` for the log or `F` for fullscreen. Reduced motion holds the opening pose.

## How it works

Each breath moves the chest, folded wings and head together. A moth might circle the snout or settle on it. A landing in the grass can make Charizard open one eye and follow Charmander.

Each kick sends the ball bouncing across the clearing. It rolls to a stop and stays there until Charmander comes back. A wildflower bends as Charmander leans in to sniff it. A dragonfly can perch on Charmander’s head and follow its tilt before flying out of the clearing.

Occasionally Charmander walks over to Charizard, curls up on a front paw and sleeps for three seconds. After a stretch, it heads back to the flower or the ball.

A passing breeze bends both tail flames, carries the smoke and makes the logs burn faster. When the embers fade, Charizard may breathe fire onto the logs or watch Charmander help. Charmander can blow a little flame or sit with its back to the fire and dip its tail into the kindling. The next time it catches, the seed picks a fresh burn rate. The heat sets the height of the flames and the light across Charizard's face. On narrow screens the fire sits in the foreground and the puff travels farther to reach the logs.

The opening time seeds the sky, the length and depth of each breath, the wakeful stretches and the moth visits. The simulation advances in fixed steps. The landscape uses its own streams from the page seed, so resizing the window leaves the next wake unchanged.

## Files

The page and embed extend the shared layouts through `index.njk` and `embed.njk`. The text and counters live in `charizard.11tydata.json`, the simulation and drawing in `assets/js/main.js` and the overlay styles in `assets/css/style.css`. Only the icon, landing card and share preview use image files.

With `?debug`, `CZ.state()` reports the fuel, breeze, breath, pose, visits, Charmander’s activity in `kid`, the ball, the flower and counters. Use `nightcity.step(seconds)` on the embed page to advance and draw one frame.
