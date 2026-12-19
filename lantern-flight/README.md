# Lantern Flight

A dragon flies above a valley of mountain temples. Farther off, other dragons cross the moon. When an unlit paper lantern drifts down, the dragon follows it with its eyes, opens its jaws and sends a thread of fire to the wick. The lantern fills with light and rises away.

## Run it

From the project root, run `npm install` once, then `just serve`. Open http://localhost:8765/lantern-flight/ or http://localhost:8765/lantern-flight/embed/ for the scene alone.

Press `L` for the log, `H` to hide or show the controls and `F` for fullscreen. Reduced motion holds the first frame with the wings raised.

## How it works

The page clock seeds the colours of the sky and scales, the position of the moon and the timing of the flight. A wave travels down the spine into the tail feathers. Each wing bends at the elbow and wrist, with the longest feathers trailing the stroke. On a warm current the dragon banks and glides. The sparks drift away from the spot where they left the tail.

Lanterns arrive alone or in loose groups, some already glowing. The dragon follows one wick within reach. As the paper warms, the lantern rises and loose sparks can drift to a neighbouring wick. Others slip past in the air pushed down by the wings.

The wind tilts the lanterns and tugs their tassels. Rising air lifts the lanterns and changes the dragon’s wingbeat. Blinks, glides and shooting stars have their own timers.

Distant dragons cross the valley alone or in loose groups. Each one flaps and glides at its own pace. Small lanterns rise from behind the ridges.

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

Add `?speed=8` for a faster flight. With `?debug`, `LF.state()` reports the wing stroke, wind, current target, passing lanterns, distant dragons, counters and number of cached peaks. On the embed page, `nightcity.step(seconds)` advances the flight and draws one frame.
