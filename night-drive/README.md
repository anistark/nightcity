# Night Drive

The view through a windscreen on a slow drive to Night City, in pixel art. The headlamps light a two-lane road, the city's towers stand on the horizon and never come nearer, and the stars turn overhead faster than ours do, as if this earth spun a little quicker. The country beside the road keeps changing, the road goes under hills and through caves, other vehicles come and go, people walk the verge, and now and then an animal's eyes shine in the lamps. The road is never stored and never comes round again.

The car is unhurried, about 45 km/h. Its wheel is on the right, so it keeps to the left of the road.

Some drives are at night, some at dusk and some at first light.

## Run it

From the project root, run `npm install` once, then `just serve`, and open http://localhost:8765/night-drive/. The scene on its own, as embeds use it, is at http://localhost:8765/night-drive/embed/.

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
| `night-drive.11tydata.json` | Title, share tags, share text, log counters and landing card text |
| `index.njk` | The scene page, built from the shared scene layout with the overlay |
| `embed.njk` | The scene on its own, for embeds |
| `assets/css/style.css` | Overlay styles |
| `assets/js/main.js` | The whole scene: the world, the road, the sky and city, the ground, what stands beside the road, traffic, people and animals, the inside of the car, events and drawing |
| `assets/images/logo.svg` | 16×16 pixel logo for the favicon |
| `assets/images/og.jpg` | 1200x630 share preview |
| `assets/images/card.gif`, `card-wide.gif` | Short clips for the landing page card, with a still of each as `.webp` |

There are no libraries. Every pixel is worked out in code into a small canvas that the browser scales up with `image-rendering: pixelated`. A scene pixel is always a whole number of device pixels, and the scene aims for about 720 by 405 of them, drawn afresh sixty times a second. The only outside request is the Pixelspace font for the overlay. The seed, frame loop and embed mode come from `assets/js/nightcity.js` in the project root, and the overlay and its controls from the shared scene layout, `scene-ui.js` and `scene-ui.css`.

## How it works

### One seed, from the clock

When the page opens, it hashes the current date and time down to the millisecond (`cyrb128`) into the state of one small random generator (`sfc32`), the same pair the other scenes use. The seed picks the drive first: night, dusk or dawn, where the pole of the sky stands and how fast the sky turns, whether there is a moon and how much of it is lit, what kind of far country lines the horizon, every tower of the city, where along the endless road we start, and the car itself: the colour of its dials, its trim, what hangs from its mirror, what sits in the middle of its dashboard and what has been left on top of it. The seed is shown at the bottom of the log.

### A road that is a function

The road is two functions of the distance travelled: which way it points and how high it lies. Both are sums of smooth noise, so the road bends and climbs without ever following a stored path, and its direction always wanders back toward the city. Each frame the road ahead is sampled at 140 distances that grow by a constant ratio, out to a few kilometres, and laid out in real perspective from the driver's eye. Every row of the screen is then given the piece of ground it shows, nearest first, so a crest hides whatever lies behind it and the road drops out of sight over a hill.

The ground is drawn pixel by pixel. Each pixel knows how far along the road and how far to the side it lies, in metres, so the lane markings, the grain of the asphalt, the gravel verge, furrows in a field and paving slabs in a town are all fixed to the ground and slide toward us at the right speed. The headlamps are a pool of light that is brightest a few metres out and widens as it fades. Light arrives in a few steps with dithered edges, and paint and reflectors throw more of it back than asphalt does. Studs set in the centre line and along both edges show only when the lamps reach them, as points of amber, red and white.

### Country that never comes round

The land changes every kilometre or so between open grassland, forest, jungle, desert, coast, a causeway with water on both sides, farmland, hill country, a roadside town and an industrial edge. Each has its own ground and its own rows of things: pines in three ranks, jungle trees that lean over the road trailing creepers, ferns, palms and a guardrail along the water, cactus and rocks, barns, hay bales and fences, houses with lit windows, shops with neon, street lamps, bus shelters, parked cars, sheds, tanks, chimneys, pylons and hoardings. In hill country the road winds and climbs more, with a cut bank of rock on one side and a guardrail on the other. Whether a thing stands at a place is a hash of the place mixed with the seed. Nothing about the road is kept in memory, the same stretch is there if looked at twice, and no stretch is ever met again.

Some stretches run under a hill. A tunnel has tiled walls and lamps that slide overhead and light the road in bands. A cave is rough rock that narrows and widens, with stone hanging from its roof and, in some, small lights living on the walls. Both are drawn as rings of wall and roof, one every five metres, and the hillside is drawn round the mouth, so the sky goes as the car drives in and comes back at the far end.

Things are drawn far to near as flat shapes on whole pixels, lit by the headlamps, by street lamps and shop fronts, and by other people's lights, and thinned toward the colour of the horizon with distance. Water mirrors the sky above it, stars and city included, and shakes the mirror sideways with its ripples.

### The sky

The city stands at one point on the horizon and the sky is a single wide picture behind it that slides as the road turns: the colour of the hour, the glow the city throws into the air, two lines of far hills, peaks or mesas, and the towers with their windows. Windows go on and off, masts blink, signs stutter and sometimes searchlights sweep.

The stars are 9,000 fixed points on a sphere, nearly half of them along one band, the galaxy. The sphere turns round a pole whose height and direction the seed picks, a full turn in roughly fifteen to twenty minutes, so stars rise, wheel and set while the car drives. A star's light is shared between the pixels it lies across, which is what lets it glide instead of hopping. Stars dim toward the horizon and wherever the sky is bright. The moon rides the same sphere, and only its lit part is drawn.

### Traffic, people and animals

Vehicles are boxes seen in perspective: cars, vans, lorries, buses, three-wheelers, motorbikes and bicycles. One coming the other way starts as a single point of light a kilometre off, becomes two, lights the road in front of it and washes over the dashboard as it passes, and we dip our lamps for it. Faster traffic comes up from behind, shows in the mirror and overtakes. When something slow is ahead in our lane, the car slows behind it, waits until the other lane is clear a long way down, pulls out, passes and moves back.

The road is nearly empty of people. Once in a long while someone walks the verge or stands with a phone, mostly in a town, and a cyclist is rarer still. Dogs trot along the edge, cats sit and watch with shining eyes, and in forest and farmland a deer may stand at the roadside. Any of them may decide to cross while we are still far off, and the car eases off until the road is clear.

### The car

The dashboard, pillars, roof and the mirror's frame are painted once, in eight shades of the car's trim. The dashboard has a padded top that catches the colour of the sky, a shadow under its lip, a thin strip of coloured light along its face, round air vents and a glovebox. Drawn over it each frame are two dials with lit ticks and the speed in numerals between them, the steering wheel, which turns with the road and carries the maker's badge on its hub, an A in a ring, and whatever hangs from the mirror, which swings with the bends and the bumps. Passing lamps and oncoming lights wash over the padded top, and the screen in the middle lights the panel round it and shows faintly in the glass above. The car rides its springs a little all the time.

The mirror shows what is behind, worked out from the same road as the view ahead: the lane lines running away, the road reddened just behind by our own tail lamps, the trees, poles and buildings we have passed as dark shapes against the sky, street lamps receding with their pools of light, the lamps of whoever follows us, the red lamps of whoever has just gone by, and a tunnel's lamps or the hill it came out of. It is seen through the back window, past two headrests.

The middle of the dashboard is different in every car. It may hold a screen that draws the road ahead as a line with the city as a dot, a radio with a dial, a needle and bars that move with the music, a screen of app tiles with a song playing, a tape deck with turning reels, or nothing at all. Under it are up to three knobs, a row of switches and sometimes a hazard button, and some cars have a small clock that shows the real time. Up to three things are left on top of the dashboard: a rubber duck, a plant, a paper cup that still steams, a dog whose head nods with the road, a lucky cat with a waving paw, a stack of tapes, sunglasses, a box of tissues, a toy car or a snow globe.

### Events

Each kind of event has its own timer, with exponentially distributed gaps, so the drive has bursts and lulls instead of a beat.

| Event | Average gap |
|---|---|
| A window in the city goes on or off | ~2.5 s |
| A vehicle comes the other way | ~16 s |
| A jolt in the road | ~70 s |
| A shooting star | ~80 s |
| Someone overtakes us | ~120 s |
| A gust blows leaves or grit across the road | ~130 s |
| Something slow ahead, which we pass | ~150 s |
| A dog | ~150 s |
| Moths in the headlamps | ~160 s |
| An aircraft crosses | ~170 s |
| Fireflies beside the road | ~200 s |
| A cat | ~210 s |
| A satellite | ~240 s |
| The radio changes station, or the next song comes on | ~260 s |
| A deer | ~260 s |
| Someone on foot at the roadside, mostly in a town | ~300 s |
| Searchlights over the city | ~330 s |
| A cyclist | ~520 s |

You can tune these in `assets/js/main.js`: the `SCHED` table holds the average gap (`m`) and the first appearance (`f`) for each event, and `STRIPS` holds what stands beside the road in each kind of country.

Before the first frame, the scene runs eighty seconds out of sight, so it opens with traffic already on the road. With reduced motion on, it shows that frame and stays still.

## Testing

A few URL parameters help when changing the scene:

- `?speed=8` runs the scene eight times faster.
- `?debug` exposes the live state as `window.ND`. `ND.run(600)` simulates ten minutes at once, `ND.fire('cat')` starts any event from `SCHED` now, `ND.state()` reports what is going on, `ND.profile()` times each stage of a frame, and `ND.pause()` and `ND.resume()` stop and start the frame loop.
- `ND.goto('coast')` jumps to the next stretch of one kind of country, `ND.jump(500)` moves that many metres down the road, and `ND.put('veh', 40, 1.8, -12, {type: 'bus'})` stands something on the road: a kind, how far ahead, how far to the side, and its speed. `ND.things()` lists what stood beside the road in the last frame.
- `?debug&hour=night`, `dusk` or `dawn` forces the hour, `?debug&land=forest` makes all of the road one kind of country (`plain`, `forest`, `desert`, `coast`, `fields`, `town`, `works`, `jungle`, `hills`, `causeway`, `tunnel` or `cave`), and `?debug&moon=0.5` sets how much of the moon is lit, or 0 for none.
- `?debug&unit=radio` sets the middle of the dashboard to `map`, `radio`, `apps`, `tape` or `none`, and `?debug&items=duck,cup` puts things on top of it: `duck`, `plant`, `cup`, `bobble`, `cat`, `tapes`, `shades`, `tissues`, `toycar` or `globe`.
- `?debug&px=1` sets the size of a scene pixel in CSS pixels, to look at the picture at one size on any window.
