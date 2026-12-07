# Slow Smoke

A window seat over Night City on a clear night. A cigarette burns in an ashtray just out of sight, below the edge of the view, and its smoke climbs past the window: a thin straight thread at first, then a slow wave, then folds and curls that open into sheets and thin away. Beyond the glass are the roofs and towers of the city, a moon and a sky full of stars, with no clouds. Nothing is scripted, so the smoke never rises the same way twice.

The look is a soft painted film: flat tones, warm lamp light against a blue night, and no outlines. The scene is original, with nothing taken from a particular film, game or picture.

## Run it

From the project root, run `npm install` once, then `just serve`, and open http://localhost:8765/slow-smoke/. The scene on its own, as embeds use it, is at http://localhost:8765/slow-smoke/embed/.

## Controls

- **Log**, the page icon (bottom-right), or `L`: open the live event list with counters. The X closes it.
- **Share** (top-right, beside fullscreen): a dialog with the link and a copy button, then X, Bluesky, LinkedIn and Reddit as pixel logos, plus your device's own share sheet where there is one. A separate **Embed** button gives copy-paste snippets for putting the scene behind another site or app.
- **Fullscreen** (top-right) or `F`.
- **Back** (bottom-left): return to the Night City landing page.
- Click the scene or press `H`: hide or show the overlay.

The title and clock sit in the top-left corner.

## Files

| File | What it holds |
|---|---|
| `slow-smoke.11tydata.json` | Author, title, share tags, share text, log counters and landing card text |
| `index.njk` | The scene page, built from the shared scene layout with the overlay |
| `embed.njk` | The scene on its own, for embeds |
| `assets/css/style.css` | Overlay styles, the stack of canvases and the vignette |
| `assets/js/main.js` | The whole scene: the world, the air, the smoke, the sky, the city, the room, events and drawing |
| `assets/images/logo.svg` | 16x16 pixel logo for the favicon |
| `assets/images/og.jpg` | 1200x630 share preview |
| `assets/images/card.gif`, `card-wide.gif` | Short clips for the landing page card, with a still of each as `.webp` |

There are no libraries. Everything is drawn with plain Canvas 2D: the room and the city at the device's resolution, up to about 2.4 megapixels a canvas, and the smoke in a small picture of its own that is worked out pixel by pixel. The only outside request is the Pixelspace font for the overlay. The seed, frame loop and embed mode come from `assets/js/nightcity.js` in the project root, and the overlay and its controls from the shared scene layout, `scene-ui.js` and `scene-ui.css`.

## How it works

### One seed, from the clock

When the page opens, it hashes the current date and time down to the millisecond (`cyrb128`) into the state of one small random generator (`sfc32`), the same pair the other scenes use. The seed picks which side the ashtray is on, the moon's place, phase and lean, the colour of the night, the whole city building by building, the window's bars, the colours of the room, what stands on the sill, which lights the room has, and whether the window is open. The seed is shown at the bottom of the log.

Painting has generators of its own, started from the seed. Keeping them apart means the size of the window changes how much is painted, but never what happens in the room.

### The air

The smoke is carried by a small simulation of the air in front of the window, on a grid of about 26,000 cells that reaches past every edge of the picture. Each cell knows how warm the air is and how fast it is turning. Above the ember the air is warm, and warm air rises. Wherever the warmth changes from side to side the air starts to turn, one way on the left of the column and the other way on the right, and that turning is the whole flow: the grid works out the speed of the air everywhere from it, sixty times a second, and then the flow carries the warmth and the turning along with it.

That is enough for the air to behave like air. Close above the ember the column is smooth and fast. Higher up, the smallest wobble at its foot grows into a wave, the wave rolls over into a curl, and the curls drift, pair up and push each other about.

What makes simulated smoke look dead is losing those curls: every time a grid carries a curl along it smears it a little, and a smeared curl stops rolling the smoke. So three things are done to keep them, after the paper that named the problem, [Visual Simulation of Smoke](http://graphics.ucsd.edu/~henrik/papers/smoke/smoke.pdf) by Fedkiw, Stam and Jensen. The flow is carried forward and then back, and half of what was lost on the way is put back. The air is no stickier than real air, except where it is warm and just above the sill, where the real column is far thinner than a cell and so stays smooth. And the turning is drawn back toward where it is strongest, each cell handing some to the neighbour further up the slope, with none made or lost. Together they leave a curl three cells across with about nine tenths of its spin after ten seconds, where plain carrying leaves a tenth.

The sill drags on the air just above it, so the foot of the column stands in calm air. The room is a little warmer toward the ceiling, as a still room is, so air that climbs finds itself among warmer air and loses its lift. That brings some of the smoke to a stand near the top of the window, where it spreads out and hangs. How much warmer drifts over minutes, so in some the smoke climbs out of sight and in others it lingers.

On top of that, the whole room has a slow lift and a slow sideways wander that drift over minutes, and the ember shifts by a hair all the time. How restless the air is drifts too, so the column breaks low in some minutes and stands tall in others.

### The smoke

The smoke itself is not on the grid. Smoke hardly spreads through air at all, so it keeps to the path the air carries it along, and a grid would only blur it. It is twelve threads that leave the ember close together, like the rim of a thin tube seen from the side, and the air carries every point of every thread. Each thread reads the air a little to one side of where it is, by an amount that grows as it ages. In smooth air the threads stay together as one thin line. Where the air is turning they part, cross and fold over each other, the way a sheet of real smoke does. The threads are not evenly spaced and do not carry equal smoke, or the sheet would show as so many even wires.

Where a thread is pulled long, new points are put in so it stays a smooth curve, and where it bunches up they are taken out. Smoke fades after about twenty seconds, or sooner at the top of the air, and old smoke leaves a haze in the grid, which drifts with the air and thins away.

### The light on the smoke

Nothing of the smoke is drawn with lines or fills. It has a small picture of its own, about two screen pixels to one of its pixels, which the browser scales up, and every piece of smoke is laid into it as so much smoke over so many pixels: the sheet between each pair of neighbouring threads as a spread of small drops, and each thread as a line of them. The same smoke over less of the picture is thicker, so an edge where a sheet turns back on itself comes out bright and a sheet seen flat is a faint veil, with no rule saying so.

Then each pixel is lit. How solid the smoke looks follows from how much of it the eye looks through, so thick smoke dims the city behind it and thin smoke barely shows. Smoke sends most of the light that strikes it onward the way it was going, so it glows where the moon stands behind it, more under a full moon than a crescent. The lamp lights it from the side, and what reaches each pixel has come through the smoke between it and the lamp, so the side of a curl that faces the lamp is the bright one. A lighter warms it orange from below for a moment.

### The cigarette

A cigarette lasts a few minutes. Its ember burns unevenly, so the smoke thickens and thins, and now and then it flares. When it burns down the smoke stops, the last of it climbs away, and a few seconds later a lighter flares just out of view and a fresh one is lit. The new smoke comes up under a round cap, as a column does when it starts in still air.

### The sky

The sky is clear. About a thousand stars are placed as fractions of the sky, so any window shows the same ones: a field, and a fainter band that slants across it. They fade toward the glow over the city and near a bright moon, and the brightest twinkle. The moon is worked out pixel by pixel as a lit sphere, with a soft edge between day and night, faint seas, and no pixels at all on its dark side. The seed picks how much of it is lit, from a thin crescent to full, which limb, its lean and where it stands, and it moves clear of any bar of the window it would sit behind. A fuller moon makes the whole night brighter, and its light lies across the sill in the shapes of the panes.

### The city

Night City is laid out once along a strip, measured from the middle of downtown, so a wider window shows more of the same city. Three rows of towers stand on the horizon behind mist, with setbacks, spires, beacons and neon. Below the horizon are two rows of roofs close under the window, flat, gabled and sloped, with water tanks, aerials, trees, poles and wires, and an elevated line runs between them. About a thousand windows are kept out of the painted city and drawn each frame, so they can go on and off.

### The room

The room is painted once for each light in it, on a canvas of its own: the night coming in at the window, the lamp, and on some nights a television behind the viewer. The browser adds the layers together, so a light changes by changing an opacity and nothing is painted again. The lamp is out of view to one side and breathes a little.

We sit at the window, so the sill is the floor of its recess: a shallow ledge that runs from the foot of the glass to the bottom of the picture, with the sides of the recess at the edges. A few things stand on it at different distances, larger when nearer: a laptop, open with its screen turned low or shut, a diary with a pen left on it, a stack of books, a mug, a cup of pens, a radio. Each casts one shadow in the moonlight, which also cuts the light into the shapes of the panes, and another in the lamp's. Some nights there are string lights across the top of the window, a curtain tied back on the side away from the ashtray, and a cat asleep by the glass.

Some nights the window is open. The sash on the ashtray's side has been slid across in front of the one beside it, and where it stood there is no glass: no tint, no sheen, and the moon falls through it onto the sill uncut. On those nights a light breeze comes in at the gap every so often. It swells over a few seconds, wavers, and dies away, and while it lasts it carries the smoke away from the gap and across the view. It is weaker close above the sill, so the column leans more the higher it climbs. The string lights and their wire sway with it.

### Events

Each kind of event has its own timer, with exponentially distributed gaps, so the scene has bursts and lulls instead of a beat.

| Event | Average gap |
|---|---|
| A window in the city lights up or goes dark | ~0.8 s |
| The television cuts to another shot, on nights with one | ~5 s |
| A light breeze comes in and dies away again, on nights with the window open | ~24 s |
| A draft comes in and bends the smoke across a band of heights | ~34 s |
| A neon sign stutters | ~38 s |
| A flying car threads between the towers | ~40 s |
| The air in the room turns over, as a pair of slow eddies near the column | ~44 s |
| The ember flares and the smoke thickens | ~48 s |
| The string lights change their rhythm, on nights with them | ~70 s |
| A train crosses on the elevated line | ~80 s |
| The lamp flickers, or burns low for a while | ~95 s |
| A plane blinks across the sky | ~120 s |
| The air goes still and the smoke stands straight | ~130 s |
| A shooting star | ~150 s |

You can tune these in `assets/js/main.js`: the `SCHED` table holds the average gap (`m`) and the average wait for the first one (`f`) for each event. The cigarette burning down and the next one being lit run on their own clock.

With reduced motion on, the scene shows one still frame, with the smoke already up.

## Testing

These URL parameters help when changing the scene:

- `?speed=8` runs the scene eight times faster.
- `?debug&moon=0.5` sets how much of the moon is lit, from 0.04 to 1.
- `?debug&side=left` or `right` puts the ashtray on that side.
- `?debug&tv`, `?debug&fairy` and `?debug&cat` put in the television, the string lights and the cat.
- `?debug&open` opens the window and `?debug&shut` shuts it. `SS.fire('breeze')` starts a breeze on a night with it open.
- `?debug` exposes the live state as `window.SS`. `SS.run(300)` simulates five minutes at once, `SS.fire('draft')` starts any event from `SCHED` now, `SS.state()` reports the cigarette, the air, the smoke and the room, `SS.profile()` gives the time one frame takes to work out, `SS.rebuild()` repaints everything at the current size, and `SS.pause()` and `SS.resume()` stop and start the world. `SS.SM` is the cigarette, so `SS.SM.left=0` burns it out, and `SS.air` and `SS.rings` are the grid and the smoke's points. `SS.dbg.nosmoke = true` and `SS.dbg.nofar = true` leave out the smoke and what moves outside, for finding what a frame costs.
