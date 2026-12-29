# Beach Volleyball

Three against three on the sand at night. Six players keep a rally going with passes, sets, spikes, blocks and diving saves. Teams change ends every seven points and walk round the net posts.

## Run it

From the project root, run `npm install` once, then `just serve`. Open http://localhost:8765/beach-volleyball/ or http://localhost:8765/beach-volleyball/embed/ for the scene alone.

Press `L` for the log, `H` to hide or show the controls and `F` for fullscreen. Reduced motion holds a still frame of the court.

## How it works

The page clock seeds the players, their shirts and skin tones, the height of the moon and the colour of the night. The court, the sea and the far city are painted once, and the turning lighthouse, the bulbs and the waves move over them.

Each shot has a target and a flight time. Gravity sets the arc, with enough clearance to cross the net. The log counts points, touches, spikes and the touches in the longest rally. After each point somebody walks over, rolls the ball under the net and the next server carries it to the baseline.

Teams change ends every seven points. The players walk round the net posts to the other side, then the serve goes up again.

A couple strolls by along the water and stops now and then to look at the moon or the game. People with dogs pass, a rare jogger goes by and two friends watch from a blanket.

Scenery uses private streams from the same seed, so resizing the window leaves the game alone. A boat crosses the reflection of the full moon while waves roll in behind the court.

## Files

| File | What it holds |
|---|---|
| `beach-volleyball.11tydata.json` | Page, card, share and log text |
| `index.njk` and `embed.njk` | Shared scene and embed layouts |
| `assets/js/main.js` | Court, players, ball physics, events and drawing |
| `assets/css/style.css` | Pixel canvas and overlay styles |
| `assets/images/logo.svg` and `assets/images/og.jpg` | Pixel icon and share preview |
| `assets/images/card.gif` and `card-wide.gif` | Landing card clips with a still of each as `.webp` |

## Checking the scene

Add `?speed=8` to speed up the game. With `?debug`, `window.BV` exposes `pause()`, `resume()`, `step(seconds)`, `draw()` and `state()`. The debug build checks that players reach the ball in time.
