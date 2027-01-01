# Turf Football

Two teams of five outfield players and a goalkeeper play through the night on a floodlit artificial pitch. Trains run past the supporters behind the fence.

Run `just serve` and open [/turf-football/](/turf-football/) or [/turf-football/embed/](/turf-football/embed/). Press L for match events, H to hide the controls or F for fullscreen. Reduced motion holds the opening frame.

The shared Night City seed picks kits, players and decisions. Players check passing lanes, make overlapping runs and send crosses into the box. Keepers can hold a shot or push it away for a rebound. Passes slow on the turf and runners aim for the point where the ball will arrive. Lofted balls drop and bounce.

The ball rebounds off the side boards. Over the goal line, the last touch decides between a goal kick and a corner. The corner taker can play short, cut back or cross to either post for a first-time shot. After a goal, teammates join the scorer for a leap, a knee slide or a run with arms outstretched before the keeper retrieves the ball. The first side to seven wins, then the scoreboard resets. The score stays with the shirt colours when the pitch turns lengthwise on tall screens.

The simulation runs at 60 steps per second. The city and pitch use a separate copy of the generator derived from the same seed so a resize keeps the match intact. Open with `?debug` for `TF.state()`, `TF.step(seconds)` and `TF.draw()`.
