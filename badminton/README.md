# Badminton

Doubles under the lights, high above a railway. The four players take turns covering the net and the back line. A shuttle left short can set up a net kill. A high lift buys time to split the defence. The first pair to 21 wins by two, with a deciding point at 29 all.

Run `just serve` from the project root, then visit http://localhost:8765/badminton/ or http://localhost:8765/badminton/embed/ for just the court. Press `H` to hide the controls, `L` for the rally log or `F` for fullscreen. Reduced motion holds a still frame.

## How it works

The clock seeds the players, their kit, the hall and the match. The simulation steps at 120 Hz. Shots have a target, contact height and flight time. Air resistance slows the shuttle, and the receiver has to cover the distance before it gets there. Each player has a preference for cross-court replies, net play and attacking shots. Overhead choices depend on how far back the defence is standing. The two pairs move between attacking front and back and defending side by side. Players fetch a fallen shuttle before the next serve.

The landscape view keeps the sidelines level and separates the posts so you can see the net. In portrait the camera looks down the court. A resize repaints the hall from separate streams of the page seed. The players and shuttle stay in court coordinates.

## Files

The page and embed extend the shared layouts in `index.njk` and `embed.njk`. The scene text and counters live in `badminton.11tydata.json`. The simulation and Canvas 2D drawing live in `assets/js/main.js`, the overlay theme in `assets/css/style.css` and the logo and previews in `assets/images/`.

With `?debug`, `BD.state()` reports the court positions, shuttle, current shot and scores. `BD.step(seconds)` advances and paints one frame. Add `?speed=8` for a faster match.
