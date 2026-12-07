# Room

A loft high over Night City on a wet night, and nobody home. Rain falls past tall windows with the city lit behind them, blue to the left and violet to the right, with the glow of the streets along the bottom of the glass. Two yellow tubes burn on the ceiling, small amber lights stand along the floor under the windows, plants hang by the glass, and blue light from outside lies across the bed with the shadows of the window bars in it. Nothing is scripted, so no night is ever the same.

It was built after a short video of a room like this, and keeps its mood, its colours and its layout. Nothing of that video is stored: the room, the city and the rain are all generated.

## Run it

From the project root, run `npm install` once, then `just serve`, and open http://localhost:8765/room/. The scene on its own, as embeds use it, is at http://localhost:8765/room/embed/.

## Controls

- **Log**, the page icon (bottom-right), or `L`: open the live event list with counters. The ✕ closes it.
- **Share** (top-right, beside fullscreen): a dialog with the link and a copy button, then X, Bluesky, LinkedIn and Reddit as pixel logos, plus your device's own share sheet where there is one. A separate **Embed** button gives copy-paste snippets for putting the scene behind another site or app.
- **Fullscreen** (top-right) or `F`.
- **Back** (bottom-left): return to the Night City landing page.
- Click the scene or press `H`: hide or show the overlay.

The title and clock sit in the top-left corner.

## Files

| File | What it holds |
|---|---|
| `room.11tydata.json` | Title, share tags, share text, log counters and landing card text |
| `index.njk` | The scene page, built from the shared scene layout with the overlay |
| `embed.njk` | The scene on its own, for embeds |
| `assets/css/style.css` | Overlay styles, and how the room's layers are stacked and added together |
| `assets/js/main.js` | The world, the model of the room, the layers, the city, the rain, the events and the drawing |
| `assets/js/bake.js` | Works out what the camera sees of the room, once for every light. It runs in workers |
| `assets/images/logo.svg` | 16×16 pixel logo for the favicon |
| `assets/images/og.jpg` | 1200x630 share preview |
| `assets/images/card.gif`, `card-wide.gif` | Short clips for the landing page card, with a still of each as `.webp` |

There are no libraries, and no WebGL. The only outside request is the Pixelspace font for the overlay. The seed, frame loop and embed mode come from `assets/js/nightcity.js` in the project root, and the overlay and its controls from the shared scene layout, `scene-ui.js` and `scene-ui.css`.

## How it works

### One seed, from the clock

When the page opens, it hashes the current date and time down to the millisecond (`cyrb128`) into the state of one small random generator (`sfc32`), the same pair the other scenes use. The seed picks the world first, and every element of it. The night has a colour of its own, from cold blue to warm rose, and its own thickness of glow from the streets, and the light in the room follows it. The tubes have their own lengths and shade of yellow. The bed has its own duvet and throw, two to four pillows set down a little differently, its own rumples and its own line where the blanket is folded back, with or without a footstool. The carpet has one of five colourings, its own size and place. Every plant is grown afresh, and some nights a second one hangs from a beam. The seed also picks how many lights stand along the floor, where, how bright each is and which few are dead, the pictures on the walls, what stands on the ledge under the far window, whether there is a television, a stereo, a clock and a phone left on the bed, what sits out of focus close to the camera, the tone of the floorboards, the sign on the tower outside, how hard it rains, the lanes the traffic flies along, and every tower in the city with its adverts. Fine detail comes from a hash of its position mixed with the seed, and everything painted from a private stream of its own, so resizing the window builds the same room over the same city. The seed is shown at the bottom of the log.

### A model of the room

The room is a real model, in metres: about seven and a half metres wide and eleven long, with a wall of windows on the right, one wide window in the far wall and the camera a little over a metre off the floor. Walls, beams, window bars, the ledge, the bed's frame and the furniture are plain boxes. Everything soft or round is a small voxel model: the bedclothes are one, with a pillow, a folded blanket, a knitted throw and a duvet that hangs over the sides, and every plant is grown by rule into one, as fronds, leaves on stalks, hanging strands or blades.

Surfaces are painted in small squares that are fixed to the room and not to the screen, so they shrink with distance: floorboards with their own tones and joints, a carpet that mirrors about both of its middles, book spines, picture frames, the cones of the speakers.

### One layer for every light

Lighting a model like this from scratch every frame would be far too slow without a graphics card, so it is done once. For every pixel a ray finds the surface the camera sees. Then each light's share of the light on that surface, with its shadows, is written to a layer that belongs to that light alone: one for the night outside, one for each ceiling tube, one for each light on the floor, and one each for the television, the phone, the sign outside, a passing freighter, lightning and the hallway beyond the door. A voxel model is lit as if it were round, by leaning each voxel's face away from its neighbours. The polished floor also mirrors the windows and whatever glows.

The browser adds the layers together, and the page only changes how strong each one is. So a tube can flicker, a floor light can gutter and lightning can fill the room, each with the right shadows, and nothing is worked out again. Whatever glows also spreads a soft halo into its own layer.

The work runs in workers, off the page's own thread. A coarse picture comes first, usually within a second, and the full one replaces it a moment later. Where workers are not allowed, the same code runs on the page a few milliseconds at a time.

### The door

The wall behind the camera has a door in it, and a lit hallway runs straight back from the door. Neither is ever seen directly. When the door opens, the hallway's light falls through the doorway across the floor and the bed and up the far corner, and the far window mirrors the bright doorway over the city.

That light is one more layer, but it is the only one that changes shape. Along with its light, every pixel of it keeps the place where that light crossed the doorway. As the door swings, and as people move about in the hallway, the page works out for each pixel whether the door or a figure stood in the way, and shows more or less of it. A figure is a head, shoulders narrowing to hips, and two legs that keep step with how far it has walked. Its shadow is as much larger as it stands nearer the hallway lamp than the door, so someone far down the hallway darkens the whole room for a moment, and someone in the doorway throws a long shadow across the bed. The mirrored doorway in the window shows the same figures as dark shapes against the light.

Who is out there is different every time: someone who walks up, stands in the doorway and looks in, people walking past, both, or nobody at all. The door may swing wide or open a crack, and it closes gently or shuts hard.

### The city and the rain

Behind the glass is a city painted once at half the room's resolution: a sky that is blue to the left and violet to the right, three rows of towers set out by the direction they stand in, and the orange glow of the streets rising from below. Windows in the towers go on and off through the night, and the share of them that is lit drifts over hours, so the city slowly fills with light or empties of it. Red lights blink on the masts, adverts on some towers change every few seconds, and traffic flies along a few lanes between them, white lights one way and red the other, thicker at some hours than others. One tower carries a tall sign of made-up characters, whose colour also falls into the room.

Rain is drawn in front of the city as short strokes, the near ones long and bright, and only where there is glass. It falls slowly, about half the height of the window in a second, because the scene is meant to be peaceful. Drops also gather on the glass and run down it in fits and starts, each leaving a wet trail that fades. How hard it falls and how far the wind leans it both drift. The harder it rains, the more often lightning comes, so storms build and pass, and in a downpour a veil hides the far towers.

The camera drifts a little as well. The room slides over the city behind it, and what stands close to the camera, out of focus, slides further.

### Events

Each kind of event has its own timer, with exponentially distributed gaps, so the night has bursts and lulls instead of a beat.

| Event | Average gap |
|---|---|
| A window in the city goes on or off | ~0.5 s |
| The lights of an aircraft cross the sky | ~50 s |
| A gust leans the rain | ~70 s |
| A tube on the ceiling buzzes and flickers | ~75 s |
| A light along the floor flickers, or goes out for a while | ~95 s |
| The sign outside stutters, goes dark or comes back | ~110 s |
| A train slides between the towers, far below | ~190 s |
| A phone lights up on the bed, sometimes twice | ~210 s |
| A moth finds one of the tubes and circles it | ~270 s |
| A tube clicks off for a few minutes, then stutters back on | ~560 s |
| Lightning, over the city or behind the towers | ~170 s, more often in heavy rain |
| The door to the hallway opens for a while, then closes | ~230 s |
| The television changes: static, a channel, a test card, or off | ~130 s |
| A drone passes close to the windows | ~140 s |
| A freighter passes low outside and its floodlights swing warm light through the room | ~150 s |
| The rain comes down harder, or eases | ~160 s |
| The stereo starts or ends a record | ~170 s |
| Searchlights sweep the clouds | ~260 s |
| The power dips and every light sags | ~430 s |
| An airship drifts across with an advert along its side | ~520 s |

You can tune these in `assets/js/main.js`: the `SCHED` table holds the average gap (`m`) and the first appearance (`f`) for each event. The rain falls and runs down the glass, the traffic flies, the adverts change, every light shimmers on its own, the television plays, the clock on the ledge shows the real time and the camera drifts all the time.

Before the first frame, the scene runs thirty seconds out of sight, so it opens with the night already going. With reduced motion on, it shows one frame and stays still.

## Testing

A few URL parameters help when changing the scene:

- `?speed=8` runs the scene eight times faster.
- `?debug` exposes the live state as `window.RM`. `RM.run(600)` simulates ten minutes at once, `RM.fire('bolt')` starts any event from `SCHED` now, `RM.state()` reports what is going on, what the seed picked for the night and how long the room took to work out, `RM.rebuild()` works it out again, and `RM.pause()` and `RM.resume()` stop and start the frame loop. `RM.SCENE` is the model as the workers get it, `RM.LEV` the strength of every layer and `RM.LAMPS` the lights along the floor.
- `?debug&px=2` sets the size of a scene pixel in CSS pixels.
- `?debug&workers=0` works the room out on the page instead of in workers, and `workers=2` uses that many.
