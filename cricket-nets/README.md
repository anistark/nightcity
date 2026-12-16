# Cricket Nets

Under the lights, a bowler runs in and a batter takes guard. A yellow ball hits the net and shakes two more loose. Behind the nets, the last few windows are still lit.

## Run it

From the project root, run `npm install` once, then `just serve`. Open http://localhost:8765/cricket-nets/ for the scene or http://localhost:8765/cricket-nets/embed/ for the canvas on its own.

Press `L` for the log, `H` to hide or show the controls and `F` for fullscreen. Reduced motion holds the bowler just before release.

## How it works

The camera looks down the lane from behind the bowler. The mat, wickets and players are measured in metres from the batter. A wider window shows up to three more pairs practising at their own pace. The seed picks the shirt colours, helmets, jersey numbers, skin tones and hairstyles for the session. Only occupied lanes have wickets. The sky, skyline, court and mesh are drawn once on separate layers. A hit pulls a few rows of mesh out of line, then the strands spring back.

The bowler gathers into a short bound, braces on the front foot and swings a straight arm over the shoulder. The back leg comes through as the ball leaves the hand. The bowler jogs back between deliveries, with 6 to 8 seconds between releases.

Each ball has its own pace and landing spot on the mat. Gravity and the distance to that spot give the ball its launch angle. Its speed after the bounce sets the height of the swing. The batter steps onto the front foot to drive a full ball, flicks one off the pads to leg or rocks back to pull a bouncer through square leg. A soft block can leave the ball on the mat. The batter in the net on the right plays left-handed.

Some deliveries are yorkers aimed at the base of the stumps. If the ball beats the bat and hits the wicket, the struck stump bends back and the bails light up and spin away. The batter replaces them before the next run-up. The log counts wickets in the main lane.

Each delivery starts with a clear mat. After a soft block, the batter walks up and taps the ball into the grass beside the net or sends it back to the bowler's end. Loose balls stay along the sides, where a hard shot can scatter them or shake them out of the folds of the net. Between deliveries the bowler can pick up a spare and the batter can knock another back along the same side.

Clouds drift across the moon and a train passes behind the water tanks. Two floodlights cast shadows across the pitch. A spare bat leans against a kit bag. On wider screens a basket of balls sits across the strip.

The shared Night City clock seeds the session. The run-up, line, length and shot change with each delivery. The apartment lights and the loose tie on the net have their own timers. The scenery uses private streams from the same seed so resizing the window leaves the next delivery alone. The metro and the occasional meteor draw from a separate stream for the same reason.

## Files

| File | What it holds |
|---|---|
| `cricket-nets.11tydata.json` | Page, card, log and share text |
| `index.njk` and `embed.njk` | The shared scene and embed layouts |
| `assets/js/main.js` | Court, players, ball flight, events and drawing |
| `assets/css/style.css` | Pixel canvas and overlay styles |
| `assets/images/logo.svg` and `assets/images/og.jpg` | Pixel icon and share preview |
| `assets/images/card.gif` and `card-wide.gif` | Landing card clips with a still of each as `.webp` |

## Checking the scene

Add `?speed=8` to speed up practice. With `?debug`, `window.CN` exposes `pause()`, `resume()`, `run(seconds)`, `step(seconds)`, `draw()`, `rebuild()`, `state()` and `fire(event)`. Use `CN.state().main.balls` to track individual balls across deliveries. Events are `delivery`, `practice`, `breeze`, `window`, `train` and `meteor`.

Use `?debug&shot=bowled` to open with a yorker that bowls the batter, then let practice carry on normally. Use `?debug&shot=drive`, `?debug&shot=flick`, `?debug&shot=pull` or `?debug&shot=block` to hold the choice of stroke and its matching delivery. The batter can still miss.
