# Earthlight

Two people sit on the Moon with their helmets off and watch the Earth turn, in pixel art. The globe fills the black sky in front of them, dark along the top where it is night and bright below, with cream clouds winding into storms, a glint of sun and a thin blue edge of air. The two stay where they sat down. They breathe, glance at each other now and then, and once in a while a hand moves slowly somewhere more comfortable. Nothing is scripted, so no two visits are the same.

It was built after a still from an anime, for its composition, its light and its colours. Nothing of that picture is stored, and the two people are nobody from it: the seed makes up a new pair every time.

## Run it

From the project root, run `npm install` once, then `just serve`, and open http://localhost:8765/earthlight/. The scene on its own, as embeds use it, is at http://localhost:8765/earthlight/embed/.

## Controls

- **Log**, the page icon (bottom-right), or `L`: open the live event list with counters. The ✕ closes it.
- **Share** (top-right, beside fullscreen): a dialog with the link and a copy button, social buttons, and a separate **Embed** button with copy-paste snippets.
- **Fullscreen** (top-right) or `F`.
- **Back** (bottom-left): return to the Night City landing page.
- Click the scene or press `H`: hide or show the overlay.

## Files

| File | What it holds |
|---|---|
| `earthlight.11tydata.json` | Title, share tags, share text, log counters and landing card text |
| `index.njk` | The scene page, built from the shared scene layout with the overlay |
| `embed.njk` | The scene on its own, for embeds |
| `assets/css/style.css` | Overlay styles |
| `assets/js/main.js` | The whole scene: the sky, the globe and its weather, the ground, the two people, events and drawing |
| `assets/images/logo.svg` | 16×16 pixel logo for the favicon |
| `assets/images/og.jpg` | 1200x630 share preview |
| `assets/images/card.gif`, `card-wide.gif` | Short clips for the landing page card, with a still of each as `.webp` |

There are no libraries. The picture is worked out pixel by pixel into a small canvas that the browser scales up with `image-rendering: pixelated`. A scene pixel is always a whole number of device pixels, and the scene aims for about 800 by 450 of them. The only outside request is the Pixelspace font for the overlay.

## How it works

### One seed, from the clock

When the page opens, it hashes the current date and time down to the millisecond (`cyrb128`) into the state of one small random generator (`sfc32`), the same pair the other scenes use. The seed picks which side of the Earth faces us and how it leans, where the sun glints, which side the ground is lit from, every storm, every stone, and the two people: hair, coat, colours, a badge made up on the spot, how they like to sit, and what lies in the dust beside them. Fixed detail comes from a hash of its position, and layout from private streams, so the same seed gives the same world in any window.

### The Earth

The coastlines are rough outlines of the real continents, a little over four hundred points in all, and noise gives them their coasts. Deserts, forests, ice and crowded places are a short list of where each lies and how far it reaches. From these the scene unrolls one map of the ground.

The weather is a second map, made again every seven seconds, a few rows a frame, while the picture blends from the last one to the next. Cloud is noise in three dimensions, denser along the equator and in the stormy latitudes and thinner over the deserts. Eleven or more storms wind that noise round themselves, broad shapes all the way and fine ones only part of the way, so cloud breaks into flecks instead of being drawn out into threads. A cyclone has an eye. Every storm is born, drifts with the wind of its latitude and falls apart, so the globe never shows the same sky twice, even after a full turn, which takes fifteen minutes.

Every pixel of the disc has a zone of light and a zone of air. A table gives the colour of each kind of ground or cloud in each zone, which is what turns cloud from cream to amber to brown at the edge of night, and what lights the towns once the sun has gone. One coast has a city whose lights are pink. The sun wanders slowly, and the glint and the edge of night wander with it.

### The stars

The seed picks how full the sky is and where a river of small stars, the rest of the galaxy seen edge on, winds across it. Most stars are faint, a few are bright, and each has one of five colours. They slide very slowly behind the Earth as the Moon goes round it, and since each star comes from a hash of its place, new sky keeps coming in at the edge and none of it comes round again.

### The ground

The dust is a field of heights fanned out from an eye thirteen centimetres above it. It has slow swells, craters, a far ridge, two lines of boot prints that end where the two sat down, and stones of every size cut from flat faces, so each catches the light on one side like broken rock. For every pixel the scene walks toward the sun to see whether anything stands in the way, the two people included. The sun creeps round, so all of this is worked out again a few rows at a time, for ever. Shade is lit only by the Earth, which makes it blue-green.

### The two people

Neither is a stored sprite. Each is a small relief: limbs, body, head, hair and coat are laid into a buffer of depths that melt together where they meet, folds of cloth are pushed into the depths, and the result is lit by the same sun in six flat tones, with ink where one part passes behind another and light from the Earth along every edge. So they are never the same two sprites. Every number of a pose follows its goal like a weight on a damped spring, elbows are worked out from the shoulder and the hand, and hair swings slowly behind the head. There are six cuts of coat and nine kinds of hair.

They sit in peace on purpose: neither ever moves from their spot, and there are no gestures. With no air, the stars don't twinkle, and dust thrown up by a falling stone flies in clean arcs at the Moon's 1.62 metres per second squared.

### Events

Each kind of event has its own timer, with exponentially distributed gaps, so there are bursts and lulls instead of a beat.

| Event | Average gap |
|---|---|
| Lightning in a storm on the night side | ~5 s |
| One glances at the other, who may look back | ~48 s |
| A meteor burns up over the Earth, in one of four colours | ~42 s |
| A satellite passes, steady, tumbling or blinking, in front of the Earth or behind it | ~42 s |
| A new storm is born | ~80 s |
| One slowly changes how their hands or knees rest | ~170 s |
| A ship crosses the dark, far off | ~300 s |
| A station crosses the Earth | ~330 s |
| The aurora comes up on the night side | ~420 s |
| A string of satellites goes by | ~460 s |
| A stone from space hits the plain and dust fans out | ~480 s |
| A lander comes down or lifts off beyond the ridge | ~520 s |
| A shower of meteors, all from one direction | ~640 s |
| A comet hangs in the sky for a few minutes | ~900 s |
| The Moon's own shadow crosses the Earth | ~1300 s |

You can tune these in `assets/js/main.js`: the `SCHED` table holds the average gap (`m`) and the first appearance (`f`) for each event. Before the first frame the scene runs thirty seconds out of sight. With reduced motion on, it shows one still frame.

## Testing

- `?speed=8` runs the scene eight times faster.
- `?debug` exposes the live state as `window.EL`. `EL.run(60)` plays a minute at once, `EL.skip(3600)` jumps an hour without drawing, `EL.fire('look')` starts any event from `SCHED` now, `EL.state()` reports what is going on, `EL.profile()` times each stage of a frame, and `EL.pause()` and `EL.resume()` stop and start the clock.
- `?debug&lon=20&roll=0` sets the longitude that faces us and how far the globe is rolled, in degrees, and `&side=left` or `right` where the sun lights the ground from.
- `?debug&a=messy,bomber,prop&b=long,coat,back` dresses the one on the left and the one on the right. Coats are `bomber`, `puffer`, `hoodie`, `parka`, `suit` and `coat`, hair is `crop`, `messy`, `pony`, `bun`, `long`, `curls`, `braids`, `beanie` and `bob`, and ways to sit are `prop`, `one`, `lap`, `back` and `knees`.
- `?debug&px=1` sets the size of a scene pixel in CSS pixels.
