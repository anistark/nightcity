# DBZ Saiyan Clash

Goku and Vegeta meet in a rocky wasteland at dusk. Goku calls on Kaioken, kicking dust and stones into the air before he rushes Vegeta. Vegeta raises a Power Ball into the sky and grows into a Great Ape. Goku can block, leap clear of a sweeping fist or a blast, and counter in midair. When the light fades, Vegeta returns to his usual size and the duel continues.

Run `just serve` from the project root. Open http://localhost:8765/dbz-saiyan-clash/ or http://localhost:8765/dbz-saiyan-clash/embed/ for the scene alone.

## How it works

The opening time seeds the battlefield and the exchanges. Each move has a reach, a windup, a contact time and a recovery. A punch can meet a guard, catch an opening or pass through empty air. The next attack starts from where the fighters ended up. A rush links three to seven strikes. A clean hit gives the attacker another opening, while a parry or dodge can turn the exchange around. The fighters can circle, vanish and trade sides or come down to the ground.

Kaioken lasts for five to nine moves. Goku attacks faster, but Vegeta can turn a block into a counter. A beam clash can swing back and forth before one fighter gains ground. Vegeta can launch volleys, and a guard can send a blast off into the sky.

The split view can show both fighters charging or just one. Vegeta can dive clear of a Kamehameha, and Goku can slip past a Galick Gun. A solo beam holds its course as the defender moves. Hard landings throw up chips of sandstone. Clean hits weaken a fighter’s guard and leave marks on his clothes. When Goku is hurt, Krillin runs in to throw him a Senzu bean. Sometimes Vegeta steals it in midair and Krillin throws another. A bean heals the fighter. Once an outfit is badly damaged, a heavy hit can tear Goku’s shirt away or shatter Vegeta’s chest armor. All clothing damage lasts for the rest of the fight.

The Power Ball has its own timer. Each transformation gives Vegeta a new sequence of two to four attacks. The simulation advances in fixed steps. The canyon draws from a separate stream of the same seed, so resizing the window leaves the fight alone.

## Files

`dbz-saiyan-clash.11tydata.json` holds the text and log counters. The page and embed extend the shared layouts through `index.njk` and `embed.njk`. The simulation and Canvas 2D painting live in `assets/js/main.js`, the controls in `assets/css/style.css` and the logo and previews in `assets/images/`.

With `?debug`, `ND.state()` reports the move, flight, injuries, outfit damage, counters and particles. On the embed page `nightcity.step(seconds)` advances the fight and draws a frame.
