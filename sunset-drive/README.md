# Sunset Drive

A car on an empty desert road, seen from behind, driving into a sunset that never ends. It was made after a short clip of exactly that, and keeps the clip's look: a frame of an anime film, in flat dark shapes with light along their edges, under a sky that goes from plum at the top to pure red round a huge yellow sun. Nothing of the clip is stored. The road, the desert and the sky are worked out as the car drives, and no stretch comes round again.

The car keeps to the middle of the road, as it does in the clip, and moves over to the left when something comes the other way. Its wheel is on the right.

## Run it

From the project root, run `npm install` once, then `just serve`, and open http://localhost:8765/sunset-drive/. The scene on its own, as embeds use it, is at http://localhost:8765/sunset-drive/embed/.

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
| `sunset-drive.11tydata.json` | Title, share tags, share text, log counters and landing card text |
| `index.njk` | The scene page, built from the shared scene layout with the overlay |
| `embed.njk` | The scene on its own, for embeds |
| `assets/css/style.css` | Overlay styles, and the darkening toward the corners |
| `assets/js/main.js` | The whole scene: the evening's colours, the road, the sky and its clouds, the ground, what stands beside the road, what moves on it, the car, events and drawing |
| `assets/images/logo.svg` | 16×16 pixel logo for the favicon |
| `assets/images/og.jpg` | 1200x630 share preview |
| `assets/images/card.gif`, `card-wide.gif` | Short clips for the landing page card, with a still of each as `.webp` |

There are no libraries and no image files in the scene. Everything is drawn as shapes on one Canvas 2D canvas at the full resolution of the screen, up to 2.6 megapixels. The only outside request is the Pixelspace font for the overlay. The seed, frame loop and embed mode come from `assets/js/nightcity.js` in the project root, and the overlay and its controls from the shared scene layout, `scene-ui.js` and `scene-ui.css`.

## How it works

### One seed, from the clock

When the page opens, it hashes the current date and time down to the millisecond (`cyrb128`) into the state of one small random generator (`sfc32`), the same pair the other scenes use. The seed picks where on the endless road the drive starts, the colour of the evening, how high the sun stands, how cloudy it is, which way the wind carries the clouds, where Night City stands on the horizon, and the car: its colour, its tail lamps, and whether it has a spoiler, stripes, slats over the back window, an aerial or luggage on the roof. The seed is shown at the bottom of the log.

### A road that is a function

The road is two functions of the distance travelled: which way it points, measured from the sun, and how high it lies. Both are sums of smooth noise, scaled by two slower ones, so there are long stretches that are dead straight and flat, as in the clip, and others that bend and roll. The road never turns far from the sun, so the sun stays over the end of it.

Each frame the road ahead is sampled at distances that grow by a constant ratio, out to four kilometres, and laid out in real perspective from an eye two metres up and a little behind the car. The ground and the road are painted as strips, far to near, so a rise hides what lies beyond it. The asphalt is nearly black where we are and turns to a streak of the sun's own light far off, brightest where the road points straight at the sun. The line down the middle changes from stretch to stretch: two solid lines, a broken one, or one of each. Cracks are a hash of the place, like everything else on the ground.

### A desert that never comes round

The country changes every kilometre or so between scrub, stands of saguaro, Joshua trees, rocky ground, bare flats and dunes, and the change from one to the next is gradual. Beside the road the ground is divided into rows of places, narrow and close together near the road, wide and far apart toward the horizon. Whether something stands at a place, what it is and how big, is a hash of the place mixed with the seed. So nothing about the desert is kept in memory, the same stretch is there if looked at twice, and no stretch is ever met again.

Some stretches have telegraph poles with sagging wires, and some a wire fence. Now and then there is a road sign, an old hoarding, an oil pump nodding, a wind pump turning beside its tank, or a mast with a blinking red light. Further out stand mesas, buttes, spires and low hills, from a few hundred metres to forty kilometres away, placed the same way. They rise out of the haze on the horizon, grow, and slide off to the side as the car passes them.

Everything is a dark shape against the light. Where a shape is large enough it is drawn twice: once in the colour of the light, then in its own dark colour a little lower and a little away from the sun, so the light shows along its top and its sunward edge. Things take on the colour of the haze with distance. Shadows fall toward us, because the sun is ahead, and swing as the road turns. Small far things of one colour are gathered into one path and filled together, which keeps a frame cheap.

### The sky

The sky is a vertical run of colour with a wide glow round the sun laid over it, and a band of haze along the horizon. The sun is a disc that is yellow at the top and orange at the bottom. Stars show in the dark part of the sky. They are a hash of where they are in a sky that drifts slowly sideways, so new ones keep arriving.

Clouds live on a plane a few kilometres above the ground and are carried toward us, with a slow wind across. A cloud appears small in the haze on the horizon, climbs, grows and passes overhead, which takes around twenty minutes, so the sky is always changing and never the same twice. Each one is a heap of round puffs with a flat underside and thin tails, built from its own stream of random numbers. A puff is three discs, the light, a half tone and the dark, each moved a little further from the light, which leaves a bright edge of a different width on every puff. A cloud is painted once into its own small picture and drawn from that, and painted again when it has grown, when it has moved round the sun, or when the colour of the evening has moved on. Clouds start out to the sides, which keeps the sun clear, and the wind may carry one across it later.

There are two kinds of thin cloud as well: high streaks that lie along our direction of travel, so they fan out from the point the road runs to, and low slivers that lie across the sun.

Two far ranges stand on the horizon and change slowly as the car drives. Night City is off to one side of the sun, small, with a few lit windows. It slides along the horizon when the road turns and never comes nearer.

### The evening

Every colour in the scene is one of about two dozen, and there are three sets of them: the crimson of the clip, a gold evening and a rose one. The scene mixes between them by one number, which drifts, so the evening turns slowly from one colour toward another. The height of the sun drifts too. The car is chasing the sunset, so the sun sinks a little, the land darkens and the shadows lengthen, and then the car gains on it again. The amount of cloud coming over the horizon rises and falls.

### The car

The car is drawn in metres on the plane of its back, and the parts further forward, the boot lid, the back window, the roof and the bonnet, are put there in the same perspective as the road. The roof and the edges of the body catch the sun. Through the back window the windscreen shows as a band of the sky's colour, with the seats, the driver's head, the wheel and the mirror in front of it. The tail lamps glow, and brighten when the car slows. The car rides its springs, leans a little in a bend, and its cabin shifts against its back as it turns. Its shadow runs back along the road to where we are.

### What moves

Vehicles come the other way now and then, first as a point of light far down the road: cars, pickups, vans, lorries and motorbikes. The car signals, moves to the left, and moves back when they have gone. A coyote may trot across far ahead or a hare dart across close by, and the car slows for them. Tumbleweeds roll over the road, gusts carry sand across it, a dust devil stands up on the plain, and a goods train runs along far out. In the air there are birds, a hawk circling, an aircraft drawing a lit line, shooting stars, and sometimes balloons over the far hills.

### Events

Each kind of event has its own timer, with exponentially distributed gaps, so the drive has bursts and lulls instead of a beat.

| Event | Average gap |
|---|---|
| A window in Night City goes on or off | ~9 s |
| A cloud comes over the horizon | ~10 s |
| A streak of thin cloud comes over the horizon | ~11 s |
| A vehicle comes the other way | ~80 s |
| Birds cross the sky | ~95 s |
| A shooting star | ~120 s |
| A tumbleweed | ~150 s |
| The car picks up speed or eases off | ~170 s |
| A gust carries sand across the road | ~210 s |
| The colour of the evening turns | ~230 s |
| The sun sinks or climbs a little | ~260 s |
| A hawk | ~280 s |
| An aircraft | ~300 s |
| A hare | ~330 s |
| A dust devil | ~380 s |
| A coyote | ~430 s |
| More cloud, or less | ~520 s |
| A goods train | ~800 s |
| Balloons | ~1000 s |

You can tune these in `assets/js/main.js`: the `SCHED` table holds the average gap (`m`) and the first appearance (`f`) for each event, `BIO` holds what grows in each kind of country, and `KEYS` holds the colours of the three evenings.

Before the first frame, the scene runs a minute and a half out of sight, so it opens with the road and the sky already going. With reduced motion on, it shows that frame and stays still.

## Testing

A few URL parameters help when changing the scene:

- `?speed=8` runs the scene eight times faster.
- `?debug` exposes the live state as `window.SD`. `SD.run(600)` simulates ten minutes at once, `SD.step(2)` advances two seconds and draws, `SD.fire('coyote')` starts any event from `SCHED` now, `SD.state()` reports what is going on, `SD.profile()` times each stage of a frame, and `SD.pause()` and `SD.resume()` stop and start the frame loop.
- `SD.jump(500)` moves that many metres down the road, `SD.goto('joshua')` jumps to the next stretch of one kind of country, and `SD.set({warm: -1, sun: 0.05})` fixes the colour of the evening and the height of the sun. `SD.theta(s)` and `SD.elev(s)` give the road's direction and height at a distance along it.
- `?debug&warm=0` sets the colour of the evening from -1, rose, through 0, the crimson of the clip, to 1, gold. `?debug&sun=0.1` sets how high the sun stands, from 0 to 0.24. `?debug&land=saguaro` makes all of the road one kind of country: `scrub`, `saguaro`, `joshua`, `rocky`, `flats` or `dunes`.
- `SD.dbg.nosky = true` leaves out the clouds and `SD.dbg.noitems = true` whatever stands beside the road, to see what a frame costs without them.
