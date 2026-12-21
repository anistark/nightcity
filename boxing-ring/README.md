# Ringside

A boxing ring in an open lot between two brick buildings, at night, in isometric view. Two boxers of one weight class come out with their corners, get into the ring, touch gloves and fight one-minute rounds while the crowd watches from folding chairs. Then they walk off and the next two come on, all night. Nothing is choreographed: every punch is aimed at a moving head or body and either arrives or doesn't, and every fall is worked out by physics.

Nothing appears or vanishes in view, and nobody passes through anybody or anything. People come and go by the two doors or from beyond the edge of the screen, and whatever is carried is always in somebody's hands or where it was put down.

## Run it

From the project root, run `npm install` once, then `just serve`, and open http://localhost:8765/boxing-ring/. The scene on its own, as embeds use it, is at http://localhost:8765/boxing-ring/embed/.

Press `L` for the log, `H` or a click to hide or show the overlay and `F` for fullscreen. The two names, the round and the clock are at the top. Reduced motion shows a still from the first round.

## A bout

The seed picks one of the seventeen professional weight classes, from minimumweight at 105 lb to heavyweight, and the bout's length, from 3 to 8 rounds. Rounds last a minute. The break is 15 seconds on most bouts, with a stool, a cornerman and a cutman, and 5 seconds on others, which is only time for a drink standing up.

Weight changes the fight. Lighter boxers are smaller, quicker and busier. Heavier ones are thicker, throw less and hit harder, and a blow's power grows faster with weight than the ability to take it, so knockdowns are more common further up.

### Coming out

Each corner comes out of its own door in file: the boxer, a second with the water bottle, and a second carrying the stool. The referee comes out once, ahead of the first blue corner, and stays in the ring all night.

How a boxer gets through the ropes is drawn for each one. They duck between the middle ropes, pushing one down and pulling the next up, or a second goes up first and holds the ropes apart, or they put both hands on the top rope and vault it. The ropes give and spring back.

The robe comes off one of three ways, or the boxer comes out without one. A second lifts it off the shoulders at the foot of the steps, or follows the boxer into the ring and takes it there, or the boxer shrugs it off and hands it out over the top rope. It stays over the second's arm until they all leave.

In a full break the stool is carried up the steps and through the ropes, the boxer sits, one second works in the ring and the other leans over the ropes with the bottle. At seconds out the boxer stands, and the stool goes back down the steps. A short break is water from the apron. When a boxer stays down, the doctor leaves the table and goes in with a second from the corner.

### Styles

| Style | What they do |
|---|---|
| Out-boxer | Stays at the end of a long jab, bounces, circles, steps back and pulls away from punches |
| In-fighter | Crouches, keeps the head moving, cuts off the ring and throws hooks, uppercuts and body punches up close |
| Slugger | Plants the feet, blocks more than dodges and throws fewer, heavier punches, with overhands and the odd haymaker |
| Boxer-puncher | Works in the middle with straight combinations and power in both hands |
| Counterpuncher | Waits just out of range, makes the other one miss and answers |

Each boxer also gets a guard (high, peek-a-boo, Philly shell, cross-armed, long or a low lead hand), an orthodox or southpaw stance, and their own power, hand speed, footwork, chin, stamina, accuracy, reactions and heart.

### Punches and defence

There are nineteen punches: jab, up jab, stiff jab, cross, short straight, lead and rear hooks, check hook, leaping hook, shovel hook, lead and rear uppercuts, overhand, bolo, haymaker, and jabs, crosses and hooks to the body. Each has its own path, hip and shoulder turn, range, speed and cost, with times to contact based on motion-capture studies of boxers, roughly a quarter to half a second. Boxers string them into combinations that suit their style, and feint.

The other boxer sees a punch after a short delay, or misses it, and slips, ducks, rolls under, parries, blocks, pulls back, rolls it off the shoulder or steps away. The dodge moves the head, and the punch lands only if the glove reaches it. A glove that is out punching isn't guarding. A dodge loads a counter: a slip outside sets up the cross, a roll sets up the hook.

### Moves of their own

Some boxers have a move or two that the rest don't, drawn with everything else about them and named when they are introduced. All of them are real boxing.

| Move | What it is | Who tends to have it |
|---|---|---|
| The Dempsey roll | Weaving from side to side in a figure of eight, lower through the middle, then a hook off each swing with the weight of the swing behind it | In-fighters |
| A cross-counter | Slipping outside a jab and sending the rear hand over the top of it at the same moment | Counterpunchers, boxer-punchers |
| A pull counter | Leaning back just out of reach of a straight punch, then coming back with one as the hand goes home | Counterpunchers, out-boxers |
| A shuffle | The feet scissoring on the spot with the hands low, then a fast one-two-three | Out-boxers |
| A shift | Stepping through behind a right hand into the other stance and digging the new rear hand into the body | Sluggers, boxer-punchers |

None of them is sure to work. The roll's weaving moves the head for real, so it is hard to hit but can be timed. The counters depend on seeing the punch coming, and the punch they throw can still be blocked. Each comes up about once every few rounds.

### Impact

A punch that lands shows: a burst at the point of contact, sweat off the head, the head knocked back off a straight, round off a hook and up off an uppercut, a body folding over a shot to the ribs, and the boxer driven back a step. A punch on the guard gets a smaller, duller mark and drives the gloves back. How much of all this there is goes by the force of the punch, which rises with weight faster than the damage does, so a flyweight's jab is a flick and a heavyweight's overhand throws the head across, holds the two of them still for a few frames and jars the whole picture.

### Damage

A clean punch to the head can buckle the legs or put a boxer down, depending on the punch, the weight, the chin, what has landed already, how tired they are and whether they were walking into it. Body punches drain stamina, and a left hook to the liver can take a moment to arrive before the boxer sinks to a knee. Boxers pick up cuts, swollen eyes, bloody noses, split lips, sore ribs and hurt hands, which change how they fight. The cutman works on them in the break, and the doctor or the corner can end it there.

### Going down

A falling boxer becomes a set of joints under gravity. They can topple like a plank with the arms held stiff, fold on the spot, pitch forward, spin off a hook, sit down, slump into the ropes, take a knee, or stagger across the ring first. The referee sends the other boxer to the far neutral corner and counts. Getting up goes by way of all fours or sitting, then one knee. A boxer who beats the count still gets the mandatory eight and a look at the legs. The bell doesn't save anyone. A slip on a wet patch is waved off.

Three judges score each round ten to the winner. If one is away from the table for too much of the bout, that card isn't counted, and if nobody is there the referee decides.

## Around the ring

| Event | Average gap |
|---|---|
| A phone flashes in the crowd | ~9 s |
| A window lights up or goes dark | ~16 s |
| A vent steams | ~26 s |
| A neon sign flickers, or goes dark for a while | ~34 s |
| Someone comes in and finds a seat | ~45 s |
| Somebody leaves | ~80 s |
| A breeze carries leaves or litter over the lot | ~85 s |
| The crowd claps in time | ~110 s |
| A plane crosses the sky | ~120 s |
| A judge leaves the table, or comes back, sometimes with a coffee | ~150 s |
| Someone comes down an aisle with a tray of drinks | ~150 s |
| A cat walks along the foot of the ring | ~170 s |
| A floodlight flickers or cuts out | ~170 s |
| Bats fly through the lights | ~210 s |

The chairs are in pairs, two rows to a side, with a gap between pairs and an aisle between the rows, so nobody has to climb over anybody to reach a seat, and a few people stand. Everyone in the crowd has a favourite, or none, and reacts for themselves. Some hold a cup or a phone all night. A timekeeper at the table rings the bell, claps the ten-second warning and holds up the number of the next round. Between bouts somebody mops the canvas.

Walkers give way to each other. They slow behind whoever is ahead, go round whoever is standing in the way, and wait their turn on the steps and the apron, where there is only room for one. One party at a time moves on each side of the lot.

## Files

| File | What it holds |
|---|---|
| `boxing-ring.11tydata.json` | Title, share tags, share text, log counters and landing card text |
| `index.njk`, `embed.njk` | The scene page and the scene on its own |
| `assets/css/style.css` | Overlay styles |
| `assets/js/main.js` | The whole simulation: people, getting about, falls, boxing, referee, corners, bouts, crowd, events and drawing |
| `assets/images/logo.svg` | 16x16 pixel logo |
| `assets/images/og.jpg` | 1200x630 share preview |
| `assets/images/card.gif`, `card-wide.gif` | Clips for the landing page card, with a still of each as `.webp` |

There are no libraries. It is plain JavaScript and Canvas 2D at the screen's full resolution.

## Testing

`?speed=8` runs the scene faster. `?debug` exposes `window.BX`:

- `run(seconds)`, `step(seconds)`, `pause()`, `resume()`, `draw()` and `state()`. `skip()` goes to the first bell.
- `throwIt('hook', 0)` throws a punch for the red corner, 1 for the blue, and `landIt('hook', 0)` throws one that is sure to land clean, for looking at what a hit does. `special('dempsey', 0)` has a boxer do one of the moves now: `dempsey`, `xc`, `pull`, `shuffle` or `shift`. `down('timber', 1)` puts a boxer down: `timber`, `crumple`, `face`, `spin`, `seat`, `ropes`, `knee` or `stumble`.
- `fire(event)` starts one of the events in `SCHED`.
- `zoom(x, z, height, times)` enlarges the scene around a point, and `zoom()` goes back.

To check that nobody passes through anybody and nothing pops in or out, step the scene for twenty minutes with `BX.stepOnce()` at a phone size and a wide one. Each frame, count pairs of people on their feet closer than 0.3 m (`BX.movers`, and `BX.crowd` for those sitting), and anybody who is new or gone since the frame before while on the screen (`BX.offScreen(x, z)`). `BX.stats.resets` and `BX.stats.ghosts` count the times a rule had to be broken to keep things moving. All of these should be nought.

In the address, `?debug&red=swarm&blue=out` picks the styles (`out`, `swarm`, `slug`, `punch`, `counter`), `&guard=philly` the guards, `&class=0` to `16` the weight class, `&rounds=3` and `&break=5` the bout, `&ring=16` the size of the ring in feet and `&southpaw` makes both southpaws. `&moves=dempsey,xc` gives both boxers those moves, `&enter=duck`, `held` or `vault` sets how the boxers get into the ring, and `&robe=none`, `floor`, `second` or `over` where the robe comes off.

## Sources

The rules, styles and injuries follow the [Association of Boxing Commissions referee manual](https://www.abcboxing.com/wp-content/uploads/2025/09/ABC-BOXING-REFEREE-MANUAL.pdf), Wikipedia on [styles and technique](https://en.wikipedia.org/wiki/Boxing_styles_and_technique), [weight classes](https://en.wikipedia.org/wiki/Weight_class_(boxing)), the [fencing response](https://en.wikipedia.org/wiki/Fencing_response), [liver shots](https://en.wikipedia.org/wiki/Liver_shot) and [cutmen](https://en.wikipedia.org/wiki/Cutman), Evolve on [guards](https://evolve-mma.com/blog/boxing-guards-101/), a [motion-capture study of punches](https://chesterrep.openrepository.com/bitstream/handle/10034/621889/IJPAS%20(2018).pdf?sequence=1&isAllowed=y) and a [review of boxing injuries](https://pmc.ncbi.nlm.nih.gov/articles/PMC10071201). The boxers and their names are made up.
