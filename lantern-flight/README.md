# Lantern Flight

Paper lanterns rise from a valley of mountain temples. A dragon keeps pace with one of them, opens its jaws and sends a thread of fire to the wick. The lantern fills with light and climbs faster.

## Run it

From the project root, run `npm install` once, then `just serve`. Open http://localhost:8765/lantern-flight/ or http://localhost:8765/lantern-flight/embed/ for the scene alone.

Press `L` for the log, `H` to hide or show the controls and `F` for fullscreen. Reduced motion holds the first frame with the wings raised.

## How it works

The page clock seeds the colours of the sky and scales, the position of the moon and the timing of the flight. A wave travels down the spine into the tail feathers. Each wing bends at the elbow and wrist, with the longest feathers trailing the stroke. Between lanterns the dragon can fold its wings and climb in a circle. It grows smaller on the far side of the turn and dives back towards the viewer, leaving a short trail of sparks. The seed sets the height, width, depth and timing of each turn.

Lanterns arrive alone or in loose groups, some already glowing. The dragon follows one wick within reach. Loose sparks can drift to a neighbouring wick. A wingbeat can slow a lantern’s rise, but the current keeps it aloft.

The wind tilts the lanterns and tugs their tassels. Rising air lifts the lanterns and changes the dragon’s wingbeat. Blinks, glides and shooting stars have their own timers.

Distant dragons cross the valley alone or in loose groups. They bank around the valley at different distances, spreading their wings as they turn towards the viewer. Small lanterns rise from behind the ridges.

The sky is painted once. Cloud banks and mountain ridges pass at different speeds. Each new peak gets its own stream from the same seed so changing the window size leaves the flight alone. Peaks are released once they pass out of sight.

## Files

| File | What it holds |
|---|---|
| `lantern-flight.11tydata.json` | Page, card, share and log text |
| `index.njk` and `embed.njk` | Shared scene and embed layouts |
| `assets/js/main.js` | Flight, lanterns and landscape in Canvas 2D |
| `assets/css/style.css` | Pixel canvas and overlay styles |
| `assets/images/logo.svg` and `assets/images/og.jpg` | Pixel icon and share preview |
| `assets/images/card.gif` and `card-wide.gif` | Landing card clips with a still of each as `.webp` |

Add `?speed=8` for a faster flight. With `?debug`, `LF.state()` reports the wing stroke, wind, pose, current turn, target, passing lanterns, distant dragons, counters and number of cached peaks. On the embed page, `nightcity.step(seconds)` advances the flight and draws one frame.
